/**
 * Lossless recording: sound is captured as raw samples on the audio thread and written out as
 * an uncompressed WAV, instead of going through the browser's lossy voice-grade encoder.
 * Timeline takes, channel prints, sampler pads and the Live Looper share this one capture path;
 * where a browser has no AudioWorklet the take falls back to a high-bitrate MediaRecorder.
 */
import { preferredRecordingMime } from "./mic";

export const CAPTURE_PROCESSOR = "synclab-pcm-capture";
/** Frames per message from the audio thread. */
export const CAPTURE_BLOCK = 2048;
/** Bitrate for the compressed fallback and long line recordings (near-transparent). */
export const HIGH_BITRATE = 320000;

const processorCode = `class PcmCapture extends AudioWorkletProcessor {
  constructor() { super(); this.on = true; this.n = 0; this.t = 0;
    this.l = new Float32Array(${CAPTURE_BLOCK}); this.r = new Float32Array(${CAPTURE_BLOCK});
    this.port.onmessage = ({data}) => { if (data === 'stop') { this.on = false; this.flush(); this.port.postMessage({done: true}); } };
  }
  flush() { if (!this.n) return;
    const l = this.l.slice(0, this.n), r = this.r.slice(0, this.n);
    this.port.postMessage({t: this.t, l, r}, [l.buffer, r.buffer]); this.n = 0;
  }
  process(inputs, outputs) { if (!this.on) return false;
    const input = inputs[0]; const a = input && input[0]; const b = (input && input[1]) || a;
    const frames = a ? a.length : (outputs[0] && outputs[0][0] ? outputs[0][0].length : 128);
    for (let i = 0; i < frames; i++) {
      if (this.n === 0) this.t = currentTime + i / sampleRate;
      this.l[this.n] = a ? a[i] : 0; this.r[this.n] = b ? b[i] : 0;
      if (++this.n >= ${CAPTURE_BLOCK}) this.flush();
    }
    return true;
  }
}
registerProcessor('${CAPTURE_PROCESSOR}', PcmCapture);`;

const loading = new WeakMap<BaseAudioContext, Promise<boolean>>();
const ready = new WeakSet<BaseAudioContext>();

/** Load the capture processor once per context; false when the browser has no AudioWorklet. */
export function ensureCapture(ctx: BaseAudioContext): Promise<boolean> {
  const known = loading.get(ctx);
  if (known) return known;
  const p = (async () => {
    if (!ctx.audioWorklet || typeof AudioWorkletNode === "undefined") return false;
    const url = URL.createObjectURL(new Blob([processorCode], { type: "text/javascript" }));
    try {
      await ctx.audioWorklet.addModule(url);
      ready.add(ctx);
      return true;
    } catch {
      return false;
    } finally {
      URL.revokeObjectURL(url);
    }
  })();
  loading.set(ctx, p);
  return p;
}

export const captureReady = (ctx: BaseAudioContext) => ready.has(ctx);

export type CaptureChunk = { t: number; l: Float32Array; r: Float32Array };

/** Tap a node on the audio thread; chunks arrive in order with the context time of their first frame. */
export function tapNode(
  ctx: BaseAudioContext,
  node: AudioNode,
  onChunk: (c: CaptureChunk) => void,
): { stop: () => Promise<void> } {
  const worklet = new AudioWorkletNode(ctx, CAPTURE_PROCESSOR, {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    channelCount: 2,
    channelCountMode: "explicit",
    outputChannelCount: [2],
  });
  const silent = ctx.createGain();
  silent.gain.value = 0;
  node.connect(worklet);
  worklet.connect(silent).connect(ctx.destination);
  let finish: (() => void) | null = null;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    try {
      node.disconnect(worklet);
    } catch {
      /* already gone */
    }
    worklet.disconnect();
    silent.disconnect();
    worklet.port.onmessage = null;
    finish?.();
  };
  worklet.port.onmessage = ({ data }: MessageEvent<Partial<CaptureChunk> & { done?: boolean }>) => {
    if (data.l && data.r) onChunk({ t: data.t ?? 0, l: data.l, r: data.r });
    if (data.done) close();
  };
  return {
    stop: () =>
      new Promise<void>((resolve) => {
        if (closed) return resolve();
        finish = resolve;
        worklet.port.postMessage("stop");
        // a suspended context never answers; don't hang the Stop button on it
        setTimeout(close, 400);
      }),
  };
}

/** Pure: true when both sides carry the same signal (a mono microphone). */
export function sameSignal(l: Float32Array, r: Float32Array): boolean {
  if (l.length !== r.length) return false;
  for (let i = 0; i < l.length; i++) if (l[i] !== r[i]) return false;
  return true;
}

/** Pure: join chunks into one array. */
export function joinChunks(parts: Float32Array[]): Float32Array {
  let frames = 0;
  for (const p of parts) frames += p.length;
  const out = new Float32Array(frames);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** Pure: uncompressed WAV (one or two channels, 16- or 24-bit) as bytes. */
export function pcmWavBytes(
  channels: Float32Array[],
  sampleRate: number,
  bits: 16 | 24 = 24,
): Uint8Array {
  const chans = Math.max(1, Math.min(2, channels.length));
  const frames = Math.min(...channels.slice(0, chans).map((c) => c.length));
  const bytes = bits / 8;
  const align = chans * bytes;
  const out = new Uint8Array(44 + frames * align);
  const v = new DataView(out.buffer);
  const str = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i));
  };
  str(0, "RIFF");
  v.setUint32(4, 36 + frames * align, true);
  str(8, "WAVE");
  str(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, chans, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * align, true);
  v.setUint16(32, align, true);
  v.setUint16(34, bits, true);
  str(36, "data");
  v.setUint32(40, frames * align, true);
  const top = bits === 24 ? 8388607 : 32767;
  let o = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < chans; c++) {
      const x = Math.max(-1, Math.min(1, channels[c]?.[i] ?? 0));
      const n = Math.round(x * top);
      if (bits === 24) {
        v.setUint8(o, n & 255);
        v.setUint8(o + 1, (n >> 8) & 255);
        v.setUint8(o + 2, (n >> 16) & 255);
      } else v.setInt16(o, n, true);
      o += bytes;
    }
  }
  return out;
}

export interface TakeRecorder {
  readonly state: "recording" | "inactive";
  readonly mimeType: string;
  /** Finish and return the take (an empty blob when nothing was captured). */
  stop(): Promise<Blob>;
  /** Throw the take away. */
  cancel(): void;
}

/**
 * Record a node until stop(). Lossless WAV when the capture processor is loaded for this
 * context (ensureCapture), otherwise a high-bitrate compressed take of `fallback`.
 */
export function recordNode(
  ctx: BaseAudioContext,
  node: AudioNode,
  fallback: () => MediaStream,
): TakeRecorder {
  if (!captureReady(ctx)) return recordCompressed(fallback());
  const left: Float32Array[] = [];
  const right: Float32Array[] = [];
  let stereo = false;
  let state: "recording" | "inactive" = "recording";
  let dropped = false;
  const tap = tapNode(ctx, node, (c) => {
    if (dropped) return;
    if (!stereo && !sameSignal(c.l, c.r)) {
      // the right side only starts to matter now: everything before it was identical
      stereo = true;
      right.push(...left.map((p) => p.slice()));
    }
    left.push(c.l);
    if (stereo) right.push(c.r);
  });
  return {
    get state() {
      return state;
    },
    mimeType: "audio/wav",
    async stop() {
      if (state === "inactive") return new Blob([], { type: "audio/wav" });
      state = "inactive";
      await tap.stop();
      if (!left.length) return new Blob([], { type: "audio/wav" });
      const chans = stereo ? [joinChunks(left), joinChunks(right)] : [joinChunks(left)];
      left.length = 0;
      right.length = 0;
      return new Blob([pcmWavBytes(chans, ctx.sampleRate, 24) as BlobPart], { type: "audio/wav" });
    },
    cancel() {
      dropped = true;
      state = "inactive";
      left.length = 0;
      right.length = 0;
      void tap.stop();
    },
  };
}

/** Compressed take at the highest bitrate the browser's recorder accepts. */
export function recordCompressed(stream: MediaStream): TakeRecorder {
  const mime = preferredRecordingMime();
  const rec = new MediaRecorder(stream, {
    ...(mime ? { mimeType: mime } : {}),
    audioBitsPerSecond: HIGH_BITRATE,
  });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  rec.start(200);
  const blob = () => new Blob(chunks, { type: rec.mimeType || "audio/webm" });
  return {
    get state() {
      return rec.state === "recording" ? "recording" : "inactive";
    },
    mimeType: rec.mimeType || mime || "audio/webm",
    stop: () =>
      new Promise<Blob>((resolve) => {
        if (rec.state === "inactive") return resolve(blob());
        rec.onstop = () => resolve(blob());
        rec.stop();
      }),
    cancel() {
      rec.ondataavailable = null;
      chunks.length = 0;
      try {
        if (rec.state !== "inactive") rec.stop();
      } catch {
        /* already stopped */
      }
    },
  };
}
