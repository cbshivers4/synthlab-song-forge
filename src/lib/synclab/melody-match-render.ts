/**
 * Turns Melody Match's voice parts into real audio (offline, never through the live studio):
 * the app's synthetic singer / robot follows a note line, and a spoken sample is repeated on a
 * rhythm. The singer is formant synthesis made in the app, not a recording of a person.
 */
import { encodeWav } from "./bounce";
import type { ChopHit, MatchNote } from "./melody-match";
import { robotize, toPeak, trimSilence } from "./robot-voice";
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
  const buf = await new OfflineAudioContext(1, 1, SR).decodeAudioData(bytes.buffer);
  const data = trimSilence(buf.getChannelData(0), buf.sampleRate);
  return { data: toPeak(data), sampleRate: buf.sampleRate };
}

/** The same words as a robot on one note of the song. */
export const robotSample = (s: SpokenSample, midi: number): SpokenSample => ({
  data: toPeak(robotize(s.data, s.sampleRate, m2f(midi))),
  sampleRate: s.sampleRate,
});

/** The sample restarting on each hit and cut by the next, exactly `steps` long. */
export async function renderChop(
  sample: SpokenSample,
  hits: ChopHit[],
  bpm: number,
  steps: number,
): Promise<AudioBuffer> {
  const sec = stepSec(bpm);
  const ctx = new OfflineAudioContext(2, Math.max(1, Math.ceil(steps * sec * SR)), SR);
  const src = ctx.createBuffer(1, sample.data.length, sample.sampleRate);
  src.copyToChannel(new Float32Array(sample.data), 0);
  for (const h of hits) {
    const t = h.step * sec;
    const len = Math.min(src.duration, h.length * sec);
    const node = ctx.createBufferSource();
    node.buffer = src;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.8, t);
    g.gain.setValueAtTime(0.8, t + Math.max(0, len - 0.008));
    g.gain.linearRampToValueAtTime(0, t + len);
    node.connect(g).connect(ctx.destination);
    node.start(t);
    node.stop(t + len);
  }
  return ctx.startRendering();
}

/** A rendered buffer as something a timeline clip can play. */
export function clipSource(buf: AudioBuffer) {
  const left = buf.getChannelData(0);
  const right = buf.numberOfChannels > 1 ? buf.getChannelData(1) : left;
  const url = URL.createObjectURL(encodeWav({ left, right, sampleRate: buf.sampleRate }));
  return { url, peaks: peaksOf(left), duration: buf.duration };
}
