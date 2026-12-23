/**
 * Where a sampler recording comes from — Koala-style "sample anything":
 *  - mic:    the chosen microphone / audio interface (shared mic.ts ownership)
 *  - system: sound playing on the computer (YouTube, Spotify, another app), shared through the
 *            browser's screen-share picker. Chrome/Edge on a computer only; phones never allow it.
 *  - studio: SYNCLAB's own main mix (resampling), works everywhere including phones.
 *  - line:   a turntable, CD player or other player wired into the audio interface. Opened with
 *            the browser's voice clean-up off and in stereo, so music is recorded as it arrives;
 *            it stays connected with a live level so a record can be cued before sampling.
 *
 * Computer sound stays connected until the user disconnects or presses the browser's
 * "Stop sharing", so hold-to-record can start instantly without reopening the picker.
 * Captured sound is never routed to the speakers (no doubled playback or feedback).
 */
import { useSyncExternalStore } from "react";
import { isAppleMobile, MUSIC_INPUT, openMic, releaseMic } from "./mic";
import { ensureCapture, recordCompressed, recordNode } from "./pcm-capture";
import { getEngine } from "./audio-engine";

export type SampleSource = "mic" | "line" | "system" | "studio";

export const SOURCE_LABEL: Record<SampleSource, string> = {
  mic: "Mic",
  line: "Turntable / CD",
  system: "Computer sound",
  studio: "SYNCLAB sound",
};

/** Short word on a recorded pad that says where its sound came from. */
const RECORDED_PREFIX: Record<SampleSource, string> = {
  mic: "MIC",
  line: "PLAYER",
  system: "COMPUTER",
  studio: "SYNCLAB",
};

/** Pure: the name a fresh recording gets, so the pad itself shows which source was used. */
export function recordedSampleName(from: SampleSource, padNumber: number): string {
  return `${RECORDED_PREFIX[from]} ${padNumber}`;
}

export type SystemEnv = {
  hasDisplayMedia: boolean;
  apple: boolean;
  android: boolean;
  touchOnly: boolean;
  framed: boolean;
};

export type Support = { ok: true; tip: string } | { ok: false; reason: string };

/** Pure: can this device record other apps' sound, and what should the user tick in the picker? */
export function systemAudioSupport(env: SystemEnv, platform = ""): Support {
  if (env.apple)
    return {
      ok: false,
      reason:
        "iPhone and iPad don't let any website or web app hear other apps. Use SYNCLAB sound, or screen-record with Control Centre and load that recording here.",
    };
  if (env.android)
    return {
      ok: false,
      reason:
        "Android doesn't let websites hear other apps. Use SYNCLAB sound, or use Android's screen recorder with device audio and load that recording here.",
    };
  if (!env.hasDisplayMedia || env.touchOnly)
    return {
      ok: false,
      reason: "This browser can't share computer sound. Use Chrome or Edge on a computer.",
    };
  const mac = /Mac/i.test(platform);
  return {
    ok: true,
    tip: mac
      ? 'In the picker choose a Chrome tab and keep "Also share tab audio" on. Whole-computer sound on a Mac needs macOS 14.2 or newer with a recent Chrome.'
      : 'In the picker choose Entire screen and tick "Also share system audio" — or choose a tab and keep "Also share tab audio" on.',
  };
}

function currentEnv(): SystemEnv {
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  const md = nav?.mediaDevices as (MediaDevices & { getDisplayMedia?: unknown }) | undefined;
  let framed = false;
  try {
    framed = typeof window !== "undefined" && window.self !== window.top;
  } catch {
    framed = true;
  }
  return {
    hasDisplayMedia: typeof md?.getDisplayMedia === "function",
    apple: isAppleMobile(),
    android: !!nav && /Android/i.test(nav.userAgent),
    touchOnly:
      typeof window !== "undefined" &&
      !!window.matchMedia?.("(pointer: coarse)").matches &&
      !window.matchMedia?.("(any-pointer: fine)").matches,
    framed,
  };
}

export function deviceSystemSupport(): Support {
  return systemAudioSupport(
    currentEnv(),
    typeof navigator !== "undefined" ? navigator.platform || navigator.userAgent : "",
  );
}

/* ---------------- line input: turntable, CD player, DVD player ---------------- */

/**
 * Pure: how a player's line signal is opened. Browsers treat inputs as a voice call by default
 * (echo cancelling, noise removal, automatic volume), which pumps and thins music, so all of it
 * is switched off and both channels are asked for.
 */
export function lineInConstraints(deviceId?: string | null): MediaTrackConstraints {
  return {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    channelCount: { ideal: 2 },
    ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
  };
}

/** Pure: picture and sound from a video capture adapter (DVD player, VCR, camcorder). */
export function videoCaptureConstraints(
  videoId?: string | null,
  audioId?: string | null,
): MediaStreamConstraints {
  return {
    video: {
      width: { ideal: 1280 },
      height: { ideal: 720 },
      ...(videoId ? { deviceId: { exact: videoId } } : {}),
    },
    audio: lineInConstraints(audioId),
  };
}

/** Pure: the saved input if it is still plugged in, else none (the device's default input). */
export function keepIfPresent(saved: string | null, ids: readonly string[]): string | null {
  return saved && ids.includes(saved) ? saved : null;
}

const LINE_KEY = "synclab.sampler.lineInput";
export function getLineInput(): string | null {
  try {
    return localStorage.getItem(LINE_KEY) || null;
  } catch {
    return null;
  }
}
function storeLineInput(id: string | null) {
  try {
    if (id) localStorage.setItem(LINE_KEY, id);
    else localStorage.removeItem(LINE_KEY);
  } catch {
    /* storage blocked */
  }
}

type LineIn = {
  stream: MediaStream;
  label: string;
  node: MediaStreamAudioSourceNode;
  analyser: AnalyserNode;
  monitor: GainNode;
  samples: Float32Array<ArrayBuffer>;
};
let line: LineIn | null = null;
let lineMonitor = false;

export function lineConnected() {
  return !!line?.stream.active;
}

export function disconnectLineIn() {
  if (!line) return;
  const old = line;
  line = null;
  lineMonitor = false;
  try {
    old.node.disconnect();
    old.monitor.disconnect();
  } catch {
    /* already detached */
  }
  releaseMic(old.stream);
  emit();
}

/** Opens the line input and keeps it open (level meter, optional listening) until disconnected. */
export async function connectLineIn(): Promise<
  { ok: true; label: string } | { ok: false; error: string; canOpenTab: boolean }
> {
  if (lineConnected() && line) return { ok: true, label: line.label };
  disconnectLineIn();
  const res = await openMic(lineInConstraints(), "line-in", getLineInput());
  if ("error" in res) return { ok: false, error: res.error, canOpenTab: res.canOpenTab };
  const stream = res.stream;
  const ctx = getEngine().init();
  void ctx.resume?.();
  const node = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 1024;
  const monitor = ctx.createGain();
  monitor.gain.value = 0;
  node.connect(analyser);
  // Listening goes straight to the speakers, past the song mix, so it is never resampled twice.
  node.connect(monitor).connect(ctx.destination);
  const label = stream.getAudioTracks()[0]?.label || "Audio input";
  line = { stream, label, node, analyser, monitor, samples: new Float32Array(analyser.fftSize) };
  stream.getAudioTracks()[0]?.addEventListener(
    "ended",
    () => {
      if (line?.stream === stream) disconnectLineIn();
    },
    { once: true },
  );
  emit();
  return { ok: true, label };
}

/** Choose which input the player is wired to; a live connection moves to it. */
export async function setLineInput(id: string | null) {
  storeLineInput(id);
  if (!lineConnected()) return emit();
  disconnectLineIn();
  await connectLineIn();
}

/** Hear the player through SYNCLAB while cueing and sampling (off by default: no feedback). */
export function setLineMonitor(on: boolean) {
  lineMonitor = on && lineConnected();
  if (line) line.monitor.gain.value = lineMonitor ? 1 : 0;
  emit();
}

/** Live input level 0..1 (peak), for the meter; 0 when nothing is connected. */
export function lineLevel(): number {
  if (!line || !lineConnected()) return 0;
  line.analyser.getFloatTimeDomainData(line.samples);
  let peak = 0;
  for (const v of line.samples) {
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }
  return Math.min(1, peak);
}

/* ---------------- shared state: chosen source + connected computer sound ---------------- */

const SOURCE_KEY = "synclab.sampler.source";
let source = "mic" as SampleSource;
let sourceLoaded = false;
let system: { display: MediaStream; audio: MediaStream; label: string } | null = null;
const listeners = new Set<() => void>();
type SourceSnapshot = {
  source: SampleSource;
  connected: boolean;
  label: string;
  /** line input (turntable / CD) */
  lineOn: boolean;
  lineLabel: string;
  lineHear: boolean;
};
const snap = (): SourceSnapshot => ({
  source,
  connected: !!system,
  label: system?.label ?? "",
  lineOn: lineConnected(),
  lineLabel: line?.label ?? "",
  lineHear: lineMonitor,
});
let snapshot: SourceSnapshot = {
  source,
  connected: false,
  label: "",
  lineOn: false,
  lineLabel: "",
  lineHear: false,
};
function emit() {
  snapshot = snap();
  listeners.forEach((l) => l());
}

function loadSource() {
  if (sourceLoaded) return;
  sourceLoaded = true;
  try {
    const v = localStorage.getItem(SOURCE_KEY);
    if (v === "mic" || v === "line" || v === "system" || v === "studio") source = v;
  } catch {
    /* storage blocked */
  }
  snapshot = snap();
}

export function setSampleSource(next: SampleSource) {
  source = next;
  try {
    localStorage.setItem(SOURCE_KEY, next);
  } catch {
    /* storage blocked */
  }
  emit();
}

const SERVER_SNAPSHOT: SourceSnapshot = {
  source: "mic",
  connected: false,
  label: "",
  lineOn: false,
  lineLabel: "",
  lineHear: false,
};
export function useSampleSource() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => {
      loadSource();
      return snapshot;
    },
    () => SERVER_SNAPSHOT,
  );
}

export function systemConnected() {
  return !!system?.audio.active;
}

export function disconnectSystemAudio() {
  if (!system) return;
  system.display.getTracks().forEach((t) => t.stop());
  system = null;
  emit();
}

function describeShareError(err: unknown, framed: boolean): string {
  const name = (err as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError")
    return framed
      ? "Sharing was cancelled or this preview window isn't allowed to share. Open SYNCLAB in its own tab and try again."
      : "Sharing was cancelled. Press Connect again and choose what to share.";
  if (name === "NotSupportedError" || name === "TypeError")
    return "This browser can't share computer sound. Use Chrome or Edge on a computer.";
  return (err as { message?: string })?.message || "Computer sound couldn't be shared.";
}

/** Opens the browser's share picker. Must be called straight from a click. */
export async function connectSystemAudio(): Promise<
  { ok: true; label: string } | { ok: false; error: string; canOpenTab: boolean }
> {
  const support = deviceSystemSupport();
  if (!support.ok) return { ok: false, error: support.reason, canOpenTab: false };
  if (systemConnected() && system) return { ok: true, label: system.label };
  const env = currentEnv();
  const md = navigator.mediaDevices as MediaDevices & {
    getDisplayMedia: (o: unknown) => Promise<MediaStream>;
  };
  let display: MediaStream;
  try {
    display = await md.getDisplayMedia({
      video: true,
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        suppressLocalAudioPlayback: false,
      },
      systemAudio: "include",
      windowAudio: "system",
      selfBrowserSurface: "exclude",
      surfaceSwitching: "include",
    });
  } catch (err) {
    return { ok: false, error: describeShareError(err, env.framed), canOpenTab: env.framed };
  }
  const audioTracks = display.getAudioTracks();
  if (!audioTracks.length) {
    display.getTracks().forEach((t) => t.stop());
    const tip = support.tip;
    return { ok: false, error: `No sound was shared. ${tip}`, canOpenTab: false };
  }
  // The picture isn't used: drop it to one frame a second so sharing costs almost nothing.
  for (const v of display.getVideoTracks()) {
    v.enabled = false;
    void v.applyConstraints?.({ frameRate: 1 }).catch(() => {});
  }
  const audio = new MediaStream(audioTracks);
  const surface = (
    display.getVideoTracks()[0]?.getSettings() as { displaySurface?: string } | undefined
  )?.displaySurface;
  const label =
    surface === "monitor"
      ? "Entire screen"
      : surface === "browser"
        ? "Browser tab"
        : surface === "window"
          ? "App window"
          : "Computer sound";
  system = { display, audio, label };
  const lost = () => {
    if (system?.display === display) {
      system = null;
      emit();
    }
  };
  audioTracks.forEach((t) => t.addEventListener("ended", lost, { once: true }));
  display.getVideoTracks().forEach((t) =>
    t.addEventListener(
      "ended",
      () => {
        display.getTracks().forEach((x) => x.stop());
        lost();
      },
      { once: true },
    ),
  );
  emit();
  return { ok: true, label };
}

/* ---------------- opening a source for one recording ---------------- */

export type OpenedSource = { stream: MediaStream; release: () => void };
export type SourceError = { error: string; canOpenTab: boolean };

/** Opens the chosen source. Computer sound must be connected first (or this call must come from a click). */
export async function openSampleSource(
  which: SampleSource,
  owner: string,
): Promise<OpenedSource | SourceError> {
  // have the lossless recorder loaded before the take starts, even on the very first pad
  await ensureCapture(getEngine().init());
  if (which === "line") {
    if (!lineConnected()) {
      const c = await connectLineIn();
      if (!c.ok) return { error: c.error, canOpenTab: c.canOpenTab };
    }
    // Recording borrows the open input; it stays connected for the next sample.
    return { stream: line!.stream, release: () => {} };
  }
  if (which === "mic") {
    // The microphone takes the input over, so the line connection is closed first.
    disconnectLineIn();
    // Music capture: the browser's voice-call processing (echo cancel, noise removal, auto volume)
    // thins and pumps samples, so it is switched off like the timeline and Live Looper inputs.
    const res = await openMic(MUSIC_INPUT, owner);
    if ("error" in res) return res;
    return { stream: res.stream, release: () => releaseMic(res.stream) };
  }
  if (which === "system") {
    if (!systemConnected()) {
      const c = await connectSystemAudio();
      if (!c.ok) return { error: c.error, canOpenTab: c.canOpenTab };
    }
    // Recording borrows the shared connection; the connection stays open for the next take.
    return { stream: system!.audio, release: () => {} };
  }
  const engine = getEngine();
  const ctx = engine.init();
  void ctx.resume?.();
  const tap = engine.songTap;
  if (!tap)
    return {
      error: "SYNCLAB's sound isn't running yet. Press Play once, then try again.",
      canOpenTab: false,
    };
  const dest = ctx.createMediaStreamDestination();
  tap.connect(dest);
  return {
    stream: dest.stream,
    release: () => {
      try {
        tap.disconnect(dest);
      } catch {
        /* already detached */
      }
      dest.stream.getTracks().forEach((t) => t.stop());
    },
  };
}

/**
 * Records a stream until stop() resolves with the take. Samples are captured lossless (WAV);
 * `long` keeps whole songs (a CD track for a deck) as a small high-bitrate file instead.
 */
export function recordStream(
  stream: MediaStream,
  opts: { long?: boolean } = {},
): { stop: () => Promise<Blob>; mimeType: string } {
  if (opts.long) return recordCompressed(stream);
  const ctx = getEngine().init();
  void ctx.resume?.();
  const node = ctx.createMediaStreamSource(stream);
  const rec = recordNode(ctx, node, () => stream);
  return {
    mimeType: rec.mimeType,
    stop: async () => {
      const blob = await rec.stop();
      node.disconnect();
      return blob;
    },
  };
}

/** File extension that matches what MediaRecorder produced. */
export function recordingExt(mime: string) {
  return /wav/.test(mime) ? "wav" : /mp4/.test(mime) ? "m4a" : /ogg/.test(mime) ? "ogg" : "webm";
}
