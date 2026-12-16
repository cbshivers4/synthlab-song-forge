/**
 * Turns Melody Match's voice parts into real audio (offline, never through the live studio):
 * the app's synthetic singer / robot follows a note line, and a spoken sample is repeated on a
 * rhythm. The singer is formant synthesis made in the app, not a recording of a person.
 */
import { encodeWav } from "./bounce";
import { wordWindows, type ChopHit, type MatchNote } from "./melody-match";
import { airy, robotize, toPeak, trimSilence } from "./robot-voice";
import { sing } from "./sample-library";
import { peaksOf } from "./stems";

const SR = 44100;
const m2f = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const stepSec = (bpm: number) => 60 / Math.max(20, bpm) / 4;

export const VOICE_STYLES = [
  { id: "ah", label: "Singer · Ah", vowel: "a" },
  { id: "oh", label: "Singer · Oh", vowel: "o" },
  { id: "oo", label: "Singer · Oo", vowel: "u" },
  { id: "ee", label: "Singer · Ee", vowel: "i" },
  { id: "robot", label: "Robot", vowel: "o" },
] as const;
export type VoiceStyleId = (typeof VOICE_STYLES)[number]["id"];

function levelled(buf: AudioBuffer, target = 0.8): AudioBuffer {
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]!));
  }
  if (peak > 0)
    for (let c = 0; c < buf.numberOfChannels; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < d.length; i++) d[i] = (d[i]! / peak) * target;
    }
  return buf;
}

export interface VoiceControls {
  /** whole octaves up or down */
  octave: number;
  /** 0..1 tone: 1 is fully open, lower is darker */
  bright: number;
  /** 0..1 pitch wobble of the singer (0.5 is the natural amount) */
  vibrato: number;
  /** 0..1 air in the singer's voice (0.5 is the natural amount) */
  breath: number;
  /** Sample fade-out in seconds; omitted keeps the original short anti-click fade. */
  release?: number;
}
export const VOICE_DEFAULTS: VoiceControls = { octave: 0, bright: 1, vibrato: 0.5, breath: 0.5 };
/** Tone control in Hz: 500 Hz when fully dark, 18 kHz when open. */
export const voiceToneHz = (bright: number) => 500 * Math.pow(36, Math.min(1, Math.max(0, bright)));

/** The synthetic singer or robot singing `line`, exactly `steps` long so it repeats in time. */
export async function renderVoice(
  line: MatchNote[],
  bpm: number,
  steps: number,
  style: VoiceStyleId,
  controls: VoiceControls = VOICE_DEFAULTS,
): Promise<AudioBuffer> {
  const sec = stepSec(bpm);
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(steps * sec * SR)), SR);
  const out = ctx.createGain();
  out.gain.value = 0.5;
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.Q.value = 0.5;
  tone.frequency.value = voiceToneHz(controls.bright);
  out.connect(tone).connect(ctx.destination);
  const up = 12 * Math.round(controls.octave);
  const vowel = VOICE_STYLES.find((v) => v.id === style)?.vowel ?? "a";
  line.forEach((n, i) => {
    const t = n.step * sec;
    const dur = Math.max(0.09, n.length * sec * 0.96);
    if (style === "robot")
      sing(ctx, out, {
        t,
        dur,
        f0: m2f(n.pitch - 12 + up),
        path: i % 2 ? ["o", "i"] : ["i", "o"],
        wave: "square",
        vib: 0,
        gain: 0.6,
        a: 0.005,
        r: Math.min(0.03, dur / 3),
      });
    else
      sing(ctx, out, {
        t,
        dur,
        f0: m2f(n.pitch + up),
        vib: 0.024 * controls.vibrato,
        // Long notes open up like a singer does; short ones stay on the vowel.
        path: dur > 0.45 && vowel !== "a" ? [vowel, "a", vowel] : [vowel],
        breath: 0.04 * controls.breath,
        a: Math.min(0.03, dur / 4),
        r: Math.min(0.12, dur / 3),
      });
  });
  return levelled(await ctx.startRendering());
}

export interface SpokenSample {
  data: Float32Array;
  sampleRate: number;
}

/** Decodes the spoken MP3 and trims the silence around the words. */
export async function decodeSpoken(base64: string): Promise<SpokenSample> {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return decodeVocalSample(bytes.buffer);
}

/** Decode a user-selected audio file locally and mix stereo equally to mono. */
export async function decodeVocalSample(bytes: ArrayBuffer): Promise<SpokenSample> {
  const buf = await new OfflineAudioContext(1, 1, SR).decodeAudioData(bytes);
  const mono = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const channel = buf.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] = mono[i]! + channel[i]! / buf.numberOfChannels;
  }
  const data = trimSilence(mono, buf.sampleRate);
  return { data: toPeak(data), sampleRate: buf.sampleRate };
}

/** A release cannot cross a chop boundary or overlap its attack. */
export const sampleReleaseSeconds = (heard: number, release = 0.008) =>
  Math.min(Math.max(0.001, release), Math.max(0.001, heard - Math.min(0.008, heard / 4)));

/** The same words as a robot on one note of the song. */
export const robotSample = (s: SpokenSample, midi: number): SpokenSample => ({
  data: toPeak(robotize(s.data, s.sampleRate, m2f(midi))),
  sampleRate: s.sampleRate,
});

/** A spoken sample starts with no wobble and no added air. */
export const SAMPLE_DEFAULTS: VoiceControls = { octave: 0, bright: 1, vibrato: 0, breath: 0 };
/** Pitch wobble of a spoken sample in cents, each way, for a VIBRATO knob position. */
export const sampleVibratoCents = (vibrato: number) => 50 * Math.min(1, Math.max(0, vibrato));

/**
 * A spoken sample with OCTAVE and BREATH applied. The robot stays on its note an octave up or
 * down; a natural voice is re-pitched like a sampler key (`rate`: higher is also faster).
 */
export function shapedSample(
  s: SpokenSample,
  c: Pick<VoiceControls, "octave" | "breath">,
  robotMidi: number | null = null,
): { sample: SpokenSample; rate: number } {
  const oct = Math.round(c.octave);
  const base = robotMidi === null ? s : robotSample(s, robotMidi + 12 * oct);
  return {
    sample: {
      data: toPeak(airy(base.data, base.sampleRate, c.breath)),
      sampleRate: base.sampleRate,
    },
    rate: robotMidi === null ? Math.pow(2, oct) : 1,
  };
}

/** Output of an offline voice render: BRIGHT filter plus one shared VIBRATO for every source. */
function voiceBus(ctx: OfflineAudioContext, c: VoiceControls) {
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.Q.value = 0.5;
  tone.frequency.value = voiceToneHz(c.bright);
  tone.connect(ctx.destination);
  const cents = sampleVibratoCents(c.vibrato);
  let depth: GainNode | null = null;
  if (cents > 0) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.5;
    depth = ctx.createGain();
    depth.gain.value = cents;
    lfo.connect(depth);
    lfo.start(0);
  }
  return {
    tone,
    wobble: (src: AudioBufferSourceNode) => {
      if (depth && src.detune) depth.connect(src.detune);
    },
  };
}

function bufferOf(ctx: OfflineAudioContext, s: SpokenSample) {
  const buf = ctx.createBuffer(1, Math.max(1, s.data.length), s.sampleRate);
  buf.copyToChannel(new Float32Array(s.data), 0);
  return buf;
}

/** One piece of a sample from `from` for `len` source seconds, starting at `t`, faded at both ends. */
function piece(
  ctx: OfflineAudioContext,
  bus: ReturnType<typeof voiceBus>,
  buf: AudioBuffer,
  t: number,
  from: number,
  len: number,
  rate = 1,
  release?: number,
) {
  const heard = len / rate;
  if (!(heard > 0.01)) return;
  const node = ctx.createBufferSource();
  node.buffer = buf;
  node.playbackRate.value = rate;
  bus.wobble(node);
  const g = ctx.createGain();
  const edge = Math.min(0.008, heard / 4);
  const tail = sampleReleaseSeconds(heard, release);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.8, t + edge);
  g.gain.setValueAtTime(0.8, t + heard - tail);
  g.gain.linearRampToValueAtTime(0, t + heard);
  node.connect(g).connect(bus.tone);
  node.start(t, from, len);
}

/** The sample restarting on each hit and cut by the next, exactly `steps` long. */
export async function renderChop(
  sample: SpokenSample,
  hits: ChopHit[],
  bpm: number,
  steps: number,
  controls: VoiceControls = SAMPLE_DEFAULTS,
  rate = 1,
): Promise<AudioBuffer> {
  const sec = stepSec(bpm);
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(steps * sec * SR)), SR);
  const bus = voiceBus(ctx, controls);
  const src = bufferOf(ctx, sample);
  for (const h of hits)
    piece(
      ctx,
      bus,
      src,
      h.step * sec,
      0,
      Math.min(src.duration, h.length * sec * rate),
      rate,
      controls.release,
    );
  return ctx.startRendering();
}

export type WordsMode = "say" | "sing";

/**
 * Typed words on the melody, exactly `steps` long. "say" speaks them once per loop from the
 * melody's first note. "sing" puts them on the melody's notes: each note sings the next piece of
 * the words on its own pitch (robot-voice robotize), which sounds robotic, not like a singer.
 */
export async function renderWords(
  sample: SpokenSample,
  line: MatchNote[],
  bpm: number,
  steps: number,
  mode: WordsMode,
  controls: VoiceControls = VOICE_DEFAULTS,
): Promise<AudioBuffer> {
  const sec = stepSec(bpm);
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(steps * sec * SR)), SR);
  const bus = voiceBus(ctx, controls);
  if (mode === "say") {
    const { sample: shaped, rate } = shapedSample(sample, controls);
    const buf = bufferOf(ctx, shaped);
    piece(ctx, bus, buf, (line[0]?.step ?? 0) * sec, 0, buf.duration, rate);
  } else {
    const seconds = sample.data.length / sample.sampleRate;
    const windows = wordWindows(seconds, line.length);
    const onNote = new Map<number, AudioBuffer>();
    line.forEach((n, i) => {
      const midi = Math.min(84, Math.max(33, n.pitch - 12));
      let buf = onNote.get(midi);
      if (!buf) {
        buf = bufferOf(ctx, shapedSample(sample, controls, midi).sample);
        onNote.set(midi, buf);
      }
      const [from, to] = windows[i] ?? [0, seconds];
      piece(ctx, bus, buf, n.step * sec, from, Math.min(to - from, n.length * sec));
    });
  }
  return levelled(await ctx.startRendering());
}

/** A rendered buffer as something a timeline clip can play. */
export function clipSource(buf: AudioBuffer) {
  const left = buf.getChannelData(0);
  const right = buf.numberOfChannels > 1 ? buf.getChannelData(1) : left;
  const url = URL.createObjectURL(encodeWav({ left, right, sampleRate: buf.sampleRate }));
  return { url, peaks: peaksOf(left), duration: buf.duration };
}
