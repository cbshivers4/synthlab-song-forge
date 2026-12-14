import { getEngine } from "./audio-engine";
import { openMic, releaseMic, getInputChannel } from "./mic";
import type { Capture } from "./bounce";
import { clampTapePosition, joinTapeChunks, punchTape, tapeCurve } from "./reel-audio";
import { decodeAudioFile } from "./aiff-decode";
import { tapeNameOf } from "./tape-media-model";
import { autoLevelTake } from "./tape-level";

export type TapeMode = "stopped" | "recording" | "playing" | "paused" | "rewinding";
export interface TapeState {
  mode: TapeMode;
  busy: boolean;
  ready: boolean;
  source: "input" | "song";
  position: number;
  duration: number;
  levelL: number;
  levelR: number;
  clipped: boolean;
  inputGain: number;
  tone: number;
  drive: number;
  outputGain: number;
  speed: number;
  monitor: boolean;
  loop: boolean;
  name: string;
  error: string | null;
  hasTape: boolean;
  /** Longest the tape can record (a cassette side, the space left on a CD); null = no limit. */
  limit: number | null;
  /** True after a recording stopped because the tape/disc ran out. */
  full: boolean;
  /** Raise quiet takes to a steady level (with a peak limiter) when recording stops. */
  autoLevel: boolean;
  /** Boost auto level gave the last take, in dB; null before any take. */
  lastBoostDb: number | null;
}
/** Fields that change on every counter and meter step while a tape runs. */
const MOVING: ReadonlySet<keyof TapeState> = new Set(["position", "duration", "levelL", "levelR"]);
/** Why the tape changed: a finished recording, a loaded file, or a medium swapped in by code. */
export type TapeChange = "record" | "load" | "set";
const processorCode = `class TapeCapture extends AudioWorkletProcessor {
  constructor() { super(); this.active = false; this.left = []; this.right = []; this.frames = 0;
    this.port.onmessage = ({data}) => {
      if (data === 'start') { this.left = []; this.right = []; this.frames = 0; this.active = true; }
      if (data === 'stop') { this.active = false; this.flush(); this.port.postMessage({stopped: true}); }
    };
  }
  flush() { if (!this.frames) return;
    const left = new Float32Array(this.frames), right = new Float32Array(this.frames); let offset = 0;
    for (let i = 0; i < this.left.length; i++) { left.set(this.left[i], offset); right.set(this.right[i], offset); offset += this.left[i].length; }
    this.port.postMessage({left, right}, [left.buffer, right.buffer]); this.left = []; this.right = []; this.frames = 0;
  }
  process(inputs) { const input = inputs[0];
    if (this.active && input && input[0]) { this.left.push(input[0].slice()); this.right.push((input[1] || input[0]).slice()); this.frames += input[0].length; if (this.frames >= 2048) this.flush(); }
    return true;
  }
}
registerProcessor('synclab-tape-capture', TapeCapture);`;

/** One session recorder, shared by both layouts. Playback bypasses the song master to avoid recapture. */
class ReelRecorder {
  private state: TapeState = {
    mode: "stopped",
    busy: false,
    ready: false,
    source: "input",
    position: 0,
    duration: 0,
    levelL: 0,
    levelR: 0,
    clipped: false,
    inputGain: 0,
    tone: 0,
    drive: 0,
    outputGain: 0,
    speed: 1,
    monitor: false,
    loop: false,
    name: "Untitled tape",
    error: null,
    hasTape: false,
    limit: null,
    full: false,
    autoLevel: true,
    lastBoostDb: null,
  };
  private tapeListeners = new Set<(capture: Capture | null, why: TapeChange) => void>();
  /** Frame the current recording started at (punch-in), 0 for a fresh tape. */
  private recordFrom = 0;
  private recordBase: Capture | null = null;
  private listeners = new Set<() => void>();
  private ctx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sourceNode: AudioNode | null = null;
  private inputRouting: AudioNode[] = [];
  private input: GainNode | null = null;
  private tone: BiquadFilterNode | null = null;
  private drive: WaveShaperNode | null = null;
  private monitor: GainNode | null = null;
  private output: GainNode | null = null;
  private split: ChannelSplitterNode | null = null;
  private meters: AnalyserNode[] = [];
  private meterData = new Float32Array(1024);
  private worklet: AudioWorkletNode | null = null;
  private silent: GainNode | null = null;
  private moduleLoaded = false;
  private chunks: { left: Float32Array[]; right: Float32Array[]; frames: number } = {
    left: [],
    right: [],
    frames: 0,
  };
  private capture: Capture | null = null;
  private player: AudioBufferSourceNode | null = null;
  private reversed: AudioBuffer | null = null;
  private rewindRate = 6;
  private playbackStarted = 0;
  private playbackOffset = 0;
  private finish: (() => void) | null = null;
  private opening: Promise<void> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private masterMetering = false;
  /** Timeline mode reads the existing post-master taps, without opening a recording input. */
  setMasterMetering = (enabled: boolean) => {
    this.masterMetering = enabled;
    this.tick();
  };
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    if (!this.timer) this.timer = setInterval(() => this.tick(), 50);
    return () => {
      this.listeners.delete(fn);
      if (!this.listeners.size && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  };
  getSnapshot = () => this.state;
  /** Hear about every new tape (finished take, loaded file); used to keep cassettes and CDs in step. */
  onTapeChange = (fn: (capture: Capture | null, why: TapeChange) => void) => {
    this.tapeListeners.add(fn);
    return () => this.tapeListeners.delete(fn);
  };
  private tapeChanged(why: TapeChange) {
    for (const fn of this.tapeListeners) fn(this.capture, why);
  }
  /** Put a different tape (cassette side, CD track, stored reel) in the machine. */
  setTape = (capture: Capture | null, name: string, limit: number | null = null) => {
    if (this.state.mode === "recording") return false;
    this.stopPlayer();
    this.capture = capture;
    this.reversed = null;
    this.update({
      name,
      limit,
      full: false,
      mode: "stopped",
      position: 0,
      duration: capture ? capture.left.length / capture.sampleRate : 0,
      hasTape: !!capture,
      error: null,
    });
    this.tapeChanged("set");
    return true;
  };
  /**
   * The state as of the last change that was not just the counter or the meters moving. Whole
   * decks draw from this and leave the moving parts to small pieces of their own, so a playing
   * tape does not redraw every key and knob 20 times a second.
   */
  private steady: TapeState = this.state;
  getSteady = () => this.steady;
  private update(patch: Partial<TapeState>) {
    const before = this.state;
    this.state = { ...before, ...patch };
    for (const key of Object.keys(patch) as (keyof TapeState)[]) {
      if (!MOVING.has(key) && patch[key] !== before[key]) {
        this.steady = this.state;
        break;
      }
    }
    for (const listener of this.listeners) listener();
  }
  private context() {
    this.ctx = getEngine().init();
    if (!this.output) {
      this.output = this.ctx.createGain();
      this.output.gain.value = 10 ** (this.state.outputGain / 20);
      this.output.connect(this.ctx.destination);
      this.split = this.ctx.createChannelSplitter(2);
      this.output.connect(this.split);
      this.meters = [0, 1].map((channel) => {
        const meter = this.ctx?.createAnalyser();
        if (!meter) throw new Error("Audio unavailable");
        meter.fftSize = 1024;
        this.split?.connect(meter, channel);
        return meter;
      });
    }
    return this.ctx;
  }
  /**
   * Start the sound engine. A phone can hold it back (after a file picker, a call, another app's
   * sound) and leave resume() waiting forever; PLAY, REW and the input must never freeze on that
   * without a word, so give up after a moment and report false.
   */
  private async wake(ctx: AudioContext) {
    await Promise.race([
      ctx.resume().catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ]);
    return ctx.state === "running";
  }
  private tick() {
    let position = this.state.position;
    if (this.state.mode === "recording" && this.ctx)
      position = (this.recordFrom + this.chunks.frames) / this.ctx.sampleRate;
    if (this.state.mode === "playing" && this.ctx) {
      position =
        this.playbackOffset + (this.ctx.currentTime - this.playbackStarted) * this.state.speed;
      if (this.state.loop && this.state.duration) position %= this.state.duration;
      position = clampTapePosition(position, this.state.duration);
    }
    if (this.state.mode === "rewinding" && this.ctx) {
      position = Math.max(
        0,
        this.playbackOffset - (this.ctx.currentTime - this.playbackStarted) * this.rewindRate,
      );
    }
    const readMaster =
      this.masterMetering && this.state.mode !== "recording" && this.state.mode !== "playing";
    const levels = [0, 1].map((channel) => {
      let data: Float32Array | null = null;
      if (readMaster) data = getEngine().getMasterChannel(channel === 0 ? 0 : 1, "wave");
      else if (this.meters[channel]) {
        this.meters[channel].getFloatTimeDomainData(this.meterData);
        data = this.meterData;
      }
      let peak = 0;
      if (data) for (const sample of data) peak = Math.max(peak, Math.abs(sample));
      return peak;
    });
    const levelL = levels[0] ?? 0;
    const levelR = levels[1] ?? 0;
    const clipped = this.state.clipped || levels.some((peak) => peak >= 0.985);
    // An idle machine publishes nothing: every publish redraws the whole deck, and 20 redraws a
    // second with nothing moving is enough to make a phone ignore taps.
    const moved = (now: number, was: number) =>
      Math.abs(now - was) > 0.001 || (now === 0 && was !== 0);
    if (
      this.state.mode === "recording" ||
      position !== this.state.position ||
      clipped !== this.state.clipped ||
      moved(levelL, this.state.levelL) ||
      moved(levelR, this.state.levelR)
    )
      this.update({
        position,
        ...(this.state.mode === "recording"
          ? {
              duration: Math.max(
                position,
                (this.recordBase?.left.length ?? 0) / (this.ctx?.sampleRate ?? 1),
              ),
            }
          : {}),
        levelL,
        levelR,
        clipped,
      });
    if (
      this.state.mode === "recording" &&
      this.state.limit != null &&
      position >= this.state.limit
    ) {
      this.update({ full: true });
      void this.stop();
    }
  }
  private disconnectInput() {
    if (this.sourceNode && this.input) {
      try {
        this.sourceNode.disconnect(this.input);
      } catch {
        /* already detached */
      }
    }
    for (const node of [this.input, this.tone, this.drive, this.monitor, this.worklet, this.silent])
      node?.disconnect();
    for (const node of this.inputRouting) node.disconnect();
    this.inputRouting = [];
    if (this.worklet) this.worklet.port.onmessage = null;
    releaseMic(this.stream);
    this.stream = null;
    this.sourceNode = null;
    this.input = null;
    this.tone = null;
    this.drive = null;
    this.monitor = null;
    this.worklet = null;
    this.silent = null;
  }
  enable = async () => {
    if (this.state.ready) return;
    if (this.opening) return this.opening;
    this.opening = this.openInput();
    try {
      await this.opening;
    } finally {
      this.opening = null;
    }
  };
  private async openInput() {
    this.update({ busy: true, error: null });
    try {
      const ctx = this.context();
      if (!(await this.wake(ctx)))
        throw new Error("Your device hasn't started the sound yet. Try again.");
      if (!ctx.audioWorklet)
        throw new Error(
          "This browser does not support the recorder. Try current Chrome, Edge or Safari.",
        );
      if (!this.moduleLoaded) {
        const url = URL.createObjectURL(new Blob([processorCode], { type: "text/javascript" }));
        try {
          await ctx.audioWorklet.addModule(url);
          this.moduleLoaded = true;
        } finally {
          URL.revokeObjectURL(url);
        }
      }
      if (this.state.source === "input") {
        const result = await openMic(
          { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
          "reel-recorder",
        );
        if ("error" in result) throw new Error(result.error);
        this.stream = result.stream;
        const source = ctx.createMediaStreamSource(result.stream);
        const channel = getInputChannel();
        if (channel !== "stereo") {
          const splitter = ctx.createChannelSplitter(2);
          source.connect(splitter);
          const selected = ctx.createGain();
          selected.channelCount = 2;
          selected.channelCountMode = "explicit";
          splitter.connect(selected, channel === "in2" ? 1 : 0);
          this.sourceNode = selected;
          this.inputRouting = [source, splitter, selected];
        } else this.sourceNode = source;
        result.stream.getAudioTracks()[0]?.addEventListener(
          "ended",
          () => {
            void this.release().then(() =>
              this.update({ error: "Audio input disconnected. Enable the input again." }),
            );
          },
          { once: true },
        );
      } else this.sourceNode = getEngine().songTap;
      if (!this.sourceNode) throw new Error("Song output is not available.");
      this.input = ctx.createGain();
      this.input.gain.value = 10 ** (this.state.inputGain / 20);
      this.input.channelCount = 2;
      this.input.channelCountMode = "explicit";
      this.tone = ctx.createBiquadFilter();
      this.tone.type = "highshelf";
      this.tone.frequency.value = 2500;
      this.tone.gain.value = this.state.tone;
      this.drive = ctx.createWaveShaper();
      this.drive.curve = tapeCurve(this.state.drive);
      this.monitor = ctx.createGain();
      this.monitor.gain.value = this.state.monitor && this.state.source === "input" ? 1 : 0;
      this.sourceNode
        .connect(this.input)
        .connect(this.tone)
        .connect(this.drive)
        .connect(this.monitor)
        .connect(ctx.destination);
      this.worklet = new AudioWorkletNode(ctx, "synclab-tape-capture", {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
      });
      this.drive.connect(this.worklet);
      this.silent = ctx.createGain();
      this.silent.gain.value = 0;
      this.worklet.connect(this.silent).connect(ctx.destination);
      this.worklet.port.onmessage = ({
        data,
      }: MessageEvent<{ left?: Float32Array; right?: Float32Array; stopped?: boolean }>) => {
        if (data.left && data.right) {
          this.chunks.left.push(data.left);
          this.chunks.right.push(data.right);
          this.chunks.frames += data.left.length;
        }
        if (data.stopped) {
          this.finish?.();
          this.finish = null;
        }
      };
      // Meter the processed input while idle/recording, actual output while playing.
      this.drive.connect(this.split ?? this.output ?? ctx.destination);
      this.update({ ready: true });
    } catch (error) {
      this.disconnectInput();
      this.update({
        error: error instanceof Error ? error.message : "Unable to enable recording.",
        ready: false,
      });
    } finally {
      this.update({ busy: false });
    }
  }
  setSource = async (source: TapeState["source"]) => {
    if (this.state.busy || this.state.mode === "recording") return;
    await this.release();
    this.update({ source, error: null });
  };
  configure = (
    patch: Partial<
      Pick<
        TapeState,
        | "inputGain"
        | "tone"
        | "drive"
        | "outputGain"
        | "speed"
        | "monitor"
        | "loop"
        | "name"
        | "autoLevel"
      >
    >,
  ) => {
    const position =
      this.state.mode === "playing" && this.ctx
        ? this.playbackOffset + (this.ctx.currentTime - this.playbackStarted) * this.state.speed
        : this.state.position;
    this.update(patch);
    const ctx = this.ctx;
    if (!ctx) return;
    this.input?.gain.setTargetAtTime(10 ** (this.state.inputGain / 20), ctx.currentTime, 0.015);
    this.tone?.gain.setTargetAtTime(this.state.tone, ctx.currentTime, 0.015);
    if (patch.drive !== undefined && this.drive) this.drive.curve = tapeCurve(this.state.drive);
    this.output?.gain.setTargetAtTime(10 ** (this.state.outputGain / 20), ctx.currentTime, 0.015);
    this.monitor?.gain.setTargetAtTime(
      this.state.monitor && this.state.source === "input" ? 1 : 0,
      ctx.currentTime,
      0.015,
    );
    if (this.player) {
      this.player.loop = this.state.loop;
      if (patch.speed !== undefined) {
        this.playbackOffset =
          this.state.loop && this.state.duration ? position % this.state.duration : position;
        this.playbackStarted = ctx.currentTime;
        this.player.playbackRate.setValueAtTime(this.state.speed, ctx.currentTime);
      }
    }
  };
  /** Record a new tape, or with punchIn record over the tape from the counter position (cassette). */
  record = async (options: { punchIn?: boolean } = {}) => {
    if (this.state.busy || this.state.mode === "recording") return;
    if (this.state.limit != null && this.state.limit <= 0) {
      this.update({ full: true, error: "There's no room left to record." });
      return;
    }
    const from = options.punchIn && this.capture ? this.state.position : 0;
    this.stopPlayer();
    await this.enable();
    if (!this.worklet || !this.state.ready || !this.ctx) return;
    const sameRate = this.capture?.sampleRate === this.ctx.sampleRate;
    this.recordBase = options.punchIn && sameRate ? this.capture : null;
    this.recordFrom = this.recordBase ? Math.floor(from * this.ctx.sampleRate) : 0;
    this.chunks = { left: [], right: [], frames: 0 };
    this.worklet.port.postMessage("start");
    const position = this.recordFrom / this.ctx.sampleRate;
    this.update({
      mode: "recording",
      position,
      duration: this.recordBase ? this.state.duration : 0,
      clipped: false,
      full: false,
      error: null,
    });
  };
  stop = async () => {
    if (this.state.busy) return;
    if (this.state.mode === "recording" && this.worklet && this.ctx) {
      this.update({ busy: true });
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(() => {
          this.finish = null;
          resolve();
        }, 2000);
        this.finish = () => {
          clearTimeout(timeout);
          resolve();
        };
        this.worklet?.port.postMessage("stop");
      });
      const left = joinTapeChunks(this.chunks.left),
        right = joinTapeChunks(this.chunks.right);
      const recorded = left.length > 0;
      if (recorded) {
        const take = { left, right, sampleRate: this.ctx.sampleRate };
        const boost = this.state.autoLevel ? autoLevelTake(take).boostDb : 0;
        this.update({ lastBoostDb: boost });
        this.capture = punchTape(this.recordBase, take, this.recordFrom);
        this.reversed = null;
      }
      this.recordBase = null;
      this.recordFrom = 0;
      this.chunks = { left: [], right: [], frames: 0 };
      this.update({
        busy: false,
        mode: "stopped",
        position: 0,
        duration:
          (this.capture?.left.length ?? 0) / (this.capture?.sampleRate ?? this.ctx.sampleRate),
        hasTape: !!this.capture,
      });
      if (recorded) this.tapeChanged("record");
    } else if (this.state.mode === "rewinding") {
      this.tick();
      this.stopPlayer();
      this.update({ mode: "stopped" });
    } else {
      this.stopPlayer();
      this.update({ mode: "stopped", position: 0 });
    }
  };
  /** Audible rewind: plays the tape backward at high speed from the current position down to the start. */
  rewind = async () => {
    if (
      !this.capture ||
      this.state.busy ||
      this.state.mode === "recording" ||
      this.state.mode === "rewinding"
    )
      return;
    const position = clampTapePosition(this.state.position, this.state.duration);
    if (position <= 0) {
      this.update({ position: 0, mode: "stopped" });
      return;
    }
    try {
      const ctx = this.context();
      if (!(await this.wake(ctx))) {
        this.update({ error: "Your device hasn't started the sound yet. Press REW again." });
        return;
      }
      if (!this.capture) return;
      this.stopPlayer();
      if (!this.reversed) {
        const buffer = ctx.createBuffer(2, this.capture.left.length, this.capture.sampleRate);
        buffer.copyToChannel(this.capture.left.slice().reverse() as Float32Array<ArrayBuffer>, 0);
        buffer.copyToChannel(this.capture.right.slice().reverse() as Float32Array<ArrayBuffer>, 1);
        this.reversed = buffer;
      }
      this.rewindRate = 6 * this.state.speed;
      const player = ctx.createBufferSource();
      player.buffer = this.reversed;
      player.playbackRate.value = this.rewindRate;
      if (this.split && this.drive) {
        try {
          this.drive.disconnect(this.split);
        } catch {
          /* not connected */
        }
      }
      player.connect(this.output ?? ctx.destination);
      this.playbackOffset = position;
      this.playbackStarted = ctx.currentTime;
      this.player = player;
      player.onended = () => {
        if (this.player === player) {
          this.player = null;
          player.disconnect();
          this.update({ mode: "stopped", position: 0 });
          if (this.split) this.drive?.connect(this.split);
        }
      };
      player.start(0, Math.max(0, this.state.duration - position));
      this.update({ mode: "rewinding", error: null });
    } catch (error) {
      this.update({ error: error instanceof Error ? error.message : "Rewind failed." });
    }
  };
  /** The tape as a playable buffer, built once per tape: a long song is far too big to copy on every PLAY. */
  private playBuffers = new WeakMap<Capture, AudioBuffer>();
  private playBuffer(ctx: AudioContext, capture: Capture) {
    let buffer = this.playBuffers.get(capture);
    if (!buffer) {
      buffer = ctx.createBuffer(2, capture.left.length, capture.sampleRate);
      buffer.copyToChannel(capture.left as Float32Array<ArrayBuffer>, 0);
      buffer.copyToChannel(capture.right as Float32Array<ArrayBuffer>, 1);
      this.playBuffers.set(capture, buffer);
    }
    return buffer;
  }
  private stopPlayer() {
    const player = this.player;
    this.player = null;
    if (player) {
      player.onended = null;
      try {
        player.stop();
      } catch {
        /* ended */
      }
      player.disconnect();
    }
    if (this.split) this.drive?.connect(this.split);
  }
  play = async () => {
    if (!this.capture || this.state.busy || this.state.mode === "recording") return;
    if (this.state.mode === "playing") {
      this.tick();
      this.stopPlayer();
      this.update({ mode: "paused" });
      return;
    }
    try {
      const ctx = this.context();
      if (!(await this.wake(ctx))) {
        this.update({ error: "Your device hasn't started the sound yet. Press PLAY again." });
        return;
      }
      if (!this.capture) return;
      this.stopPlayer();
      const buffer = this.playBuffer(ctx, this.capture);
      const player = ctx.createBufferSource();
      player.buffer = buffer;
      player.loop = this.state.loop;
      player.playbackRate.value = this.state.speed;
      if (this.split && this.drive) {
        try {
          this.drive.disconnect(this.split);
        } catch {
          /* not connected */
        }
      }
      player.connect(this.output ?? ctx.destination);
      this.playbackOffset = this.state.position >= buffer.duration ? 0 : this.state.position;
      this.playbackStarted = ctx.currentTime;
      this.player = player;
      player.onended = () => {
        if (this.player === player) {
          this.player = null;
          player.disconnect();
          this.update({ mode: "stopped", position: this.state.duration });
          if (this.split) this.drive?.connect(this.split);
        }
      };
      player.start(0, this.playbackOffset);
      this.update({ mode: "playing", error: null });
    } catch (error) {
      this.update({ error: error instanceof Error ? error.message : "Playback failed." });
    }
  };
  seek = async (position: number) => {
    if (this.state.mode === "recording" || this.state.busy) return;
    const playing = this.state.mode === "playing";
    this.stopPlayer();
    this.update({
      position: clampTapePosition(position, this.state.duration),
      mode: playing ? "paused" : this.state.mode,
    });
    if (playing) await this.play();
  };
  /** Read an audio file into a recording without putting it on the tape; null when it can't be read. */
  decodeFile = async (file: File): Promise<Capture | null> => {
    if (this.state.busy || this.state.mode === "recording") return null;
    void import("./media-library").then(({ retainMediaInBackground }) =>
      retainMediaInBackground(file, file.name),
    );
    this.update({ busy: true, error: null });
    this.stopPlayer();
    try {
      const buffer = await decodeAudioFile(this.context(), await file.arrayBuffer());
      return {
        left: buffer.getChannelData(0).slice(),
        right: buffer.getChannelData(buffer.numberOfChannels > 1 ? 1 : 0).slice(),
        sampleRate: buffer.sampleRate,
      };
    } catch {
      this.update({
        mode: "stopped",
        error: "This audio file cannot be decoded in your browser. Try WAV or MP3.",
      });
      return null;
    } finally {
      this.update({ busy: false });
    }
  };
  load = async (file: File) => {
    const capture = await this.decodeFile(file);
    if (!capture) return;
    this.capture = capture;
    this.reversed = null;
    this.update({
      name: tapeNameOf(file.name),
      mode: "stopped",
      position: 0,
      duration: capture.left.length / capture.sampleRate,
      hasTape: true,
      clipped: false,
    });
    this.tapeChanged("load");
  };
  getCapture = () => this.capture;
  /** Apply playback speed and output gain to exports and timeline transfers, without reapplying input processing. */
  render = async (): Promise<Capture> => {
    if (!this.capture) throw new Error("Record or load a tape first.");
    const capture = this.capture;
    const ctx = new OfflineAudioContext(
      2,
      Math.max(1, Math.ceil(capture.left.length / this.state.speed)),
      capture.sampleRate,
    );
    const buffer = ctx.createBuffer(2, capture.left.length, capture.sampleRate);
    buffer.copyToChannel(capture.left as Float32Array<ArrayBuffer>, 0);
    buffer.copyToChannel(capture.right as Float32Array<ArrayBuffer>, 1);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = this.state.speed;
    const gain = ctx.createGain();
    gain.gain.value = 10 ** (this.state.outputGain / 20);
    source.connect(gain).connect(ctx.destination);
    source.start();
    const result = await ctx.startRendering();
    return {
      left: result.getChannelData(0),
      right: result.getChannelData(1),
      sampleRate: result.sampleRate,
    };
  };
  resetClip = () => this.update({ clipped: false });
  release = async () => {
    if (this.opening) await this.opening;
    if (this.state.mode === "recording") await this.stop();
    this.stopPlayer();
    this.disconnectInput();
    this.update({ ready: false, monitor: false, mode: "stopped", levelL: 0, levelR: 0 });
  };
}
const globalRecorder = globalThis as typeof globalThis & { __synclabReel?: ReelRecorder };
export const getReelRecorder = () => (globalRecorder.__synclabReel ??= new ReelRecorder());
