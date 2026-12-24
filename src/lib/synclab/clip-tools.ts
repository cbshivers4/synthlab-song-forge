/**
 * Pure audio-clip tools: strip silence, warp (time stretch that keeps pitch),
 * chord reading and note-by-note pitch editing. Times are source seconds unless
 * a name says otherwise; nothing here touches the audio engine or the store.
 */
import { detectPitch } from "./hum-to-beat";
import type { AudioClip, MidiNote } from "./types";
import { clipRate } from "./types";

/* ───────────── strip silence ───────────── */

export interface SoundRegion {
  start: number;
  end: number;
}
export interface SilenceOptions {
  /** Anything quieter than this (dB below full scale) counts as silence. */
  thresholdDb: number;
  /** Shortest gap that is cut out, seconds. */
  minSilence: number;
  /** Shortest sound that is kept, seconds. */
  minSound: number;
  /** Extra audio kept before and after each sound, seconds. */
  pad: number;
}
export const SILENCE_DEFAULTS: SilenceOptions = {
  thresholdDb: -40,
  minSilence: 0.25,
  minSound: 0.05,
  pad: 0.03,
};

/** The parts of `from..to` that are louder than the threshold. */
export function soundRegions(
  samples: Float32Array,
  sampleRate: number,
  from: number,
  to: number,
  opts: SilenceOptions = SILENCE_DEFAULTS,
): SoundRegion[] {
  const a = Math.max(0, Math.floor(from * sampleRate));
  const b = Math.min(samples.length, Math.ceil(to * sampleRate));
  if (b - a < 2 || sampleRate <= 0) return [];
  const win = Math.max(1, Math.round(sampleRate * 0.005));
  const level = 10 ** (opts.thresholdDb / 20);
  const raw: SoundRegion[] = [];
  let open = -1;
  for (let i = a; i < b; i += win) {
    let peak = 0;
    const end = Math.min(b, i + win);
    for (let j = i; j < end; j++) peak = Math.max(peak, Math.abs(samples[j] ?? 0));
    if (peak >= level) {
      if (open < 0) open = i;
    } else if (open >= 0) {
      raw.push({ start: open / sampleRate, end: i / sampleRate });
      open = -1;
    }
  }
  if (open >= 0) raw.push({ start: open / sampleRate, end: b / sampleRate });
  // close gaps that are too short to be worth cutting
  const joined: SoundRegion[] = [];
  for (const r of raw) {
    const last = joined[joined.length - 1];
    if (last && r.start - last.end < opts.minSilence) last.end = r.end;
    else joined.push({ ...r });
  }
  const kept = joined.filter((r) => r.end - r.start >= opts.minSound);
  const lo = a / sampleRate;
  const hi = b / sampleRate;
  return kept.map((r, i) => {
    const prev = kept[i - 1];
    const next = kept[i + 1];
    return {
      start: Math.max(lo, prev ? (prev.end + r.start) / 2 : lo, r.start - opts.pad),
      end: Math.min(hi, next ? (r.end + next.start) / 2 : hi, r.end + opts.pad),
    };
  });
}

/** One clip per sound, each staying exactly where it was heard on the timeline. */
export function stripSilenceClips(
  clip: AudioClip,
  regions: SoundRegion[],
  stepSec: number,
  newId: () => string,
  fade = 0.008,
): AudioClip[] {
  const offset = clip.offset ?? 0;
  const rate = clipRate(clip);
  return regions.map((r, i) => {
    const length = r.end - r.start;
    return {
      ...clip,
      id: newId(),
      name: regions.length > 1 ? `${clip.name} ${i + 1}` : clip.name,
      alts: undefined,
      offset: r.start,
      length,
      start: (clip.start ?? 0) + (r.start - offset) / rate / stepSec,
      fadeIn: Math.min(length / 2, Math.max(fade, i === 0 ? (clip.fadeIn ?? 0) : 0)),
      fadeOut: Math.min(
        length / 2,
        Math.max(fade, i === regions.length - 1 ? (clip.fadeOut ?? 0) : 0),
      ),
    };
  });
}

/* ───────────── warp ───────────── */

/** A point of the audio (`src`) and where it should be heard (`dst`); both seconds from the clip's trimmed start. */
export interface WarpMarker {
  src: number;
  dst: number;
}
export interface WarpSegment {
  src0: number;
  src1: number;
  dst0: number;
  dst1: number;
}
const MIN_PIECE = 0.03;

/** Markers in order, never crossing, never squeezing a piece harder than 4× either way. */
export function tidyMarkers(markers: WarpMarker[], length: number, endDst = length): WarpMarker[] {
  const out: WarpMarker[] = [];
  let prev: WarpMarker = { src: 0, dst: 0 };
  for (const m of [...markers].sort((x, y) => x.src - y.src)) {
    if (m.src < prev.src + MIN_PIECE || m.src > length - MIN_PIECE) continue;
    const span = m.src - prev.src;
    const dst = Math.min(
      endDst - MIN_PIECE,
      Math.max(prev.dst + span / 4, Math.min(prev.dst + span * 4, m.dst)),
    );
    if (dst < prev.dst + MIN_PIECE / 4) continue;
    prev = { src: m.src, dst };
    out.push(prev);
  }
  return out;
}

export function warpSegments(
  markers: WarpMarker[],
  length: number,
  endDst = length,
): WarpSegment[] {
  const pts = [
    { src: 0, dst: 0 },
    ...tidyMarkers(markers, length, endDst),
    { src: length, dst: endDst },
  ];
  const segs: WarpSegment[] = [];
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1]!;
    const q = pts[i]!;
    if (q.src - p.src > 1e-6 && q.dst - p.dst > 1e-6)
      segs.push({ src0: p.src, src1: q.src, dst0: p.dst, dst1: q.dst });
  }
  return segs;
}

/**
 * Markers that put each hit on the nearest grid line. `gridSec` is the grid in clip
 * seconds and `phase` how far past a grid line the clip starts; `strength` 0..1.
 */
export function quantizeMarkers(
  hits: number[],
  gridSec: number,
  phase: number,
  strength = 1,
): WarpMarker[] {
  if (gridSec <= 0) return [];
  const out: WarpMarker[] = [];
  let lastLine = -Infinity;
  for (const src of [...hits].sort((x, y) => x - y)) {
    if (src < MIN_PIECE) continue;
    const line = Math.round((src + phase) / gridSec) * gridSec - phase;
    if (line <= lastLine + gridSec / 2 || line < MIN_PIECE) continue;
    lastLine = line;
    out.push({ src, dst: src + (line - src) * Math.max(0, Math.min(1, strength)) });
  }
  return out;
}

function resample(input: Float32Array, outLen: number): Float32Array {
  const out = new Float32Array(outLen);
  if (!input.length || outLen <= 0) return out;
  const step = outLen > 1 ? (input.length - 1) / (outLen - 1) : 0;
  for (let i = 0; i < outLen; i++) {
    const p = i * step;
    const k = Math.floor(p);
    const f = p - k;
    out[i] = (input[k] ?? 0) * (1 - f) + (input[k + 1] ?? input[k] ?? 0) * f;
  }
  return out;
}

/**
 * WSOLA stretch of several channels to exactly `outLen` samples, pitch unchanged.
 * Grain positions are chosen once on the summed signal so stereo stays in phase.
 */
export function stretchChannels(chs: Float32Array[], outLen: number): Float32Array[] {
  const inLen = chs[0]?.length ?? 0;
  if (outLen <= 0 || !inLen) return chs.map(() => new Float32Array(Math.max(0, outLen)));
  if (Math.abs(outLen - inLen) <= 1)
    return chs.map((c) => {
      const o = new Float32Array(outLen);
      o.set(c.subarray(0, Math.min(outLen, c.length)));
      return o;
    });
  let frame = 2048;
  while (frame > 256 && inLen < frame * 3) frame /= 2;
  if (inLen < frame * 3 || outLen < frame * 2) return chs.map((c) => resample(c, outLen));
  const search = Math.round(frame * 0.1875);
  const hopOut = frame / 4;
  const hopIn = (hopOut * inLen) / outLen;
  const mid = new Float32Array(inLen);
  for (const c of chs) for (let i = 0; i < inLen; i++) mid[i]! += c[i] ?? 0;
  const win = new Float32Array(frame);
  for (let i = 0; i < frame; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (frame - 1));
  const outs = chs.map(() => new Float32Array(outLen + frame));
  const norm = new Float32Array(outLen + frame);
  let prev = 0;
  for (let o = 0, k = 0; o < outLen; o += hopOut, k++) {
    const nominal = Math.min(inLen - frame, Math.round(k * hopIn));
    let best = nominal;
    if (k > 0) {
      const target = prev + hopOut;
      let bestScore = -Infinity;
      const lo = Math.max(0, nominal - search);
      const hi = Math.min(inLen - frame, nominal + search);
      for (let p = lo; p <= hi; p += 4) {
        let score = 0;
        for (let i = 0; i < hopOut; i += 4) score += (mid[p + i] ?? 0) * (mid[target + i] ?? 0);
        if (score > bestScore) {
          bestScore = score;
          best = p;
        }
      }
    }
    for (let c = 0; c < chs.length; c++) {
      const src = chs[c]!;
      const dst = outs[c]!;
      for (let i = 0; i < frame; i++) dst[o + i]! += (src[best + i] ?? 0) * win[i]!;
    }
    for (let i = 0; i < frame; i++) norm[o + i]! += win[i]!;
    prev = best;
  }
  return outs.map((o) => {
    const res = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) res[i] = norm[i]! > 1e-3 ? o[i]! / norm[i]! : 0;
    return res;
  });
}

/** Renders the warped clip; `pause` lets the caller hand the page back between pieces. */
export async function renderWarp(
  chs: Float32Array[],
  sampleRate: number,
  segments: WarpSegment[],
  pause?: () => Promise<void>,
): Promise<Float32Array[]> {
  const total = Math.round((segments[segments.length - 1]?.dst1 ?? 0) * sampleRate);
  const outs = chs.map(() => new Float32Array(total));
  const edge = Math.round(sampleRate * 0.0015);
  for (const s of segments) {
    const a = Math.round(s.src0 * sampleRate);
    const b = Math.round(s.src1 * sampleRate);
    const o0 = Math.round(s.dst0 * sampleRate);
    const len = Math.min(total, Math.round(s.dst1 * sampleRate)) - o0;
    if (len <= 0 || b <= a) continue;
    const same = Math.abs(len - (b - a)) <= 1;
    const parts = stretchChannels(
      chs.map((c) => c.subarray(a, b)),
      len,
    );
    parts.forEach((p, c) => {
      if (!same)
        for (let i = 0; i < Math.min(edge, len >> 1); i++) {
          const g = i / edge;
          p[i]! *= g;
          p[len - 1 - i]! *= g;
        }
      outs[c]!.set(p, o0);
    });
    if (pause && !same) await pause();
  }
  return outs;
}

/* ───────────── chords ───────────── */

export const NOTE_LETTERS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const CHORD_KINDS = [
  { id: "maj", suffix: "", steps: [0, 4, 7] },
  { id: "min", suffix: "m", steps: [0, 3, 7] },
  { id: "7", suffix: "7", steps: [0, 4, 7, 10] },
  { id: "m7", suffix: "m7", steps: [0, 3, 7, 10] },
  { id: "maj7", suffix: "maj7", steps: [0, 4, 7, 11] },
  { id: "dim", suffix: "dim", steps: [0, 3, 6] },
  { id: "sus4", suffix: "sus4", steps: [0, 5, 7] },
] as const;
export type ChordKind = (typeof CHORD_KINDS)[number]["id"];

export interface ClipChord {
  /** Seconds from the clip's trimmed start. */
  t: number;
  dur: number;
  root: number;
  kind: ChordKind;
}
export const chordLabel = (c: Pick<ClipChord, "root" | "kind">) =>
  `${NOTE_LETTERS[((c.root % 12) + 12) % 12]}${CHORD_KINDS.find((k) => k.id === c.kind)?.suffix ?? ""}`;

/** Energy of each of the 12 note names in a window (C2..B5), from a ~11 kHz signal. */
function chroma(x: Float32Array, a: number, b: number, rate: number): number[] {
  const out = new Array<number>(12).fill(0);
  const n = b - a;
  if (n < 64) return out;
  for (let midi = 36; midi < 84; midi++) {
    const w = (2 * Math.PI * 440 * 2 ** ((midi - 69) / 12)) / rate;
    const coeff = 2 * Math.cos(w);
    let s1 = 0;
    let s2 = 0;
    for (let i = a; i < b; i++) {
      const s0 = (x[i] ?? 0) + coeff * s1 - s2;
      s2 = s1;
      s1 = s0;
    }
    const power = Math.max(0, s1 * s1 + s2 * s2 - coeff * s1 * s2) / (n * n);
    // bass notes say most about the chord, the top octave least
    out[midi % 12]! += Math.sqrt(power) * (midi < 60 ? 1.25 : midi < 72 ? 1 : 0.7);
  }
  return out;
}

function matchChord(ch: number[]): { root: number; kind: ChordKind; score: number } | null {
  const mag = Math.sqrt(ch.reduce((s, v) => s + v * v, 0));
  if (mag < 1e-4) return null;
  let best: { root: number; kind: ChordKind; score: number } | null = null;
  for (let root = 0; root < 12; root++)
    for (const k of CHORD_KINDS) {
      let dot = 0;
      for (const st of k.steps) dot += ch[(root + st) % 12] ?? 0;
      // cosine against the chord's notes, with the root weighing a little extra
      const score =
        dot / (mag * Math.sqrt(k.steps.length)) +
        (0.08 * (ch[root] ?? 0)) / mag -
        (k.steps.length - 3) * 0.035;
      if (!best || score > best.score) best = { root, kind: k.id, score };
    }
  return best && best.score > 0.55 ? best : null;
}

/**
 * Chords heard between `from` and `to`, read one beat at a time on the song grid
 * (`phase` = how far past a beat the clip starts, in clip seconds).
 */
export function detectChords(
  mono: Float32Array,
  sampleRate: number,
  from: number,
  to: number,
  beatSec: number,
  phase = 0,
): ClipChord[] {
  const factor = Math.max(1, Math.floor(sampleRate / 11025));
  const rate = sampleRate / factor;
  const a = Math.max(0, Math.floor(from * sampleRate));
  const b = Math.min(mono.length, Math.ceil(to * sampleRate));
  const x = new Float32Array(Math.max(0, Math.floor((b - a) / factor)));
  let peak = 0;
  for (let i = 0; i < x.length; i++) {
    let s = 0;
    for (let j = 0; j < factor; j++) s += mono[a + i * factor + j] ?? 0;
    x[i] = s / factor;
    peak = Math.max(peak, Math.abs(x[i]!));
  }
  if (peak < 1e-4 || beatSec <= 0) return [];
  const length = x.length / rate;
  const beat = Math.max(0.2, beatSec);
  const beats: ({ root: number; kind: ChordKind } | null)[] = [];
  const times: number[] = [];
  for (let t = phase > 1e-6 ? -phase % beat : 0; t < length - 0.05; t += beat) {
    const t0 = Math.max(0, t);
    const i0 = Math.floor(t0 * rate);
    const i1 = Math.min(x.length, Math.floor((t + beat) * rate));
    if (i1 - i0 < rate * 0.08) continue;
    let p = 0;
    for (let i = i0; i < i1; i++) p = Math.max(p, Math.abs(x[i] ?? 0));
    times.push(t0);
    beats.push(p < peak * 0.03 ? null : matchChord(chroma(x, i0, i1, rate)));
  }
  const same = (
    p: { root: number; kind: ChordKind } | null | undefined,
    q: { root: number; kind: ChordKind } | null | undefined,
  ) => (!p || !q ? p == q : p.root === q.root && p.kind === q.kind);
  // a lone odd beat between two equal neighbours is a misreading, not a chord change
  for (let i = 1; i < beats.length - 1; i++)
    if (same(beats[i - 1], beats[i + 1]) && !same(beats[i], beats[i - 1])) beats[i] = beats[i - 1]!;
  const out: ClipChord[] = [];
  beats.forEach((c, i) => {
    const t = times[i]!;
    const end = times[i + 1] ?? length;
    const last = out[out.length - 1];
    if (!c) return;
    if (last && same(last, c) && Math.abs(last.t + last.dur - t) < 1e-3) last.dur = end - last.t;
    else out.push({ t, dur: end - t, root: c.root, kind: c.kind });
  });
  return out;
}

/** The chords as playable notes; `stepSec` is one 16th at the song tempo and `rate` the clip's speed. */
export function chordNotes(
  chords: ClipChord[],
  stepSec: number,
  rate: number,
  newId: () => string,
): MidiNote[] {
  const notes: MidiNote[] = [];
  for (const c of chords) {
    const step = Math.max(0, Math.round(c.t / rate / stepSec));
    const length = Math.max(1, Math.round(c.dur / rate / stepSec));
    const kind = CHORD_KINDS.find((k) => k.id === c.kind);
    for (const st of kind?.steps ?? [0])
      notes.push({ id: newId(), step, length, pitch: 48 + c.root + st, velocity: 0.75 });
  }
  return notes;
}

/* ───────────── note-by-note pitch ───────────── */

export interface SungNote {
  /** Seconds from the clip's trimmed start. */
  start: number;
  end: number;
  /** Sung pitch as a MIDI number with cents. */
  midi: number;
}
export interface PitchEdit {
  start: number;
  end: number;
  semitones: number;
}
export const midiName = (m: number) =>
  `${NOTE_LETTERS[((Math.round(m) % 12) + 12) % 12]}${Math.floor(Math.round(m) / 12) - 1}`;

/** Single sung or played notes of a one-voice recording (vocals, bass, lead). */
export function detectNotes(
  mono: Float32Array,
  sampleRate: number,
  from: number,
  to: number,
): SungNote[] {
  const a = Math.max(0, Math.floor(from * sampleRate));
  const b = Math.min(mono.length, Math.ceil(to * sampleRate));
  if (b - a < sampleRate * 0.1) return [];
  const factor = Math.max(1, Math.floor(sampleRate / 16000));
  const rate = sampleRate / factor;
  const x = new Float32Array(Math.floor((b - a) / factor));
  let peak = 0;
  for (let i = 0; i < x.length; i++) {
    let s = 0;
    for (let j = 0; j < factor; j++) s += mono[a + i * factor + j] ?? 0;
    x[i] = s / factor;
    peak = Math.max(peak, Math.abs(x[i]!));
  }
  if (peak < 1e-4) return [];
  for (let i = 0; i < x.length; i++) x[i] = (x[i]! * 0.9) / peak;
  const hop = Math.round(rate * 0.01);
  const notes: SungNote[] = [];
  let cur: { start: number; last: number; pitches: number[] } | null = null;
  const close = () => {
    if (cur && cur.last - cur.start >= 0.06) {
      const sorted = [...cur.pitches].sort((p, q) => p - q);
      notes.push({
        start: cur.start,
        end: cur.last + 0.01,
        midi: sorted[sorted.length >> 1]!,
      });
    }
    cur = null;
  };
  for (let i = 0; i + hop < x.length; i += hop) {
    const hz = detectPitch(x, i, rate);
    const t = i / rate;
    if (hz <= 0) {
      if (cur && t - cur.last > 0.04) close();
      continue;
    }
    const m = 69 + 12 * Math.log2(hz / 440);
    if (cur) {
      const sorted = [...cur.pitches].sort((p, q) => p - q);
      if (Math.abs(m - sorted[sorted.length >> 1]!) > 0.8) close();
    }
    if (!cur) cur = { start: t, last: t, pitches: [m] };
    else {
      cur.last = t;
      cur.pitches.push(m);
    }
  }
  close();
  return notes;
}

/** How far each note is from the nearest semitone, as edits that would correct it. */
export const snapToSemitones = (notes: SungNote[]): PitchEdit[] =>
  notes.map((n) => ({ start: n.start, end: n.end, semitones: Math.round(n.midi) - n.midi }));

/** Re-pitches each edited note without changing its length or anything around it. */
export async function renderPitch(
  chs: Float32Array[],
  sampleRate: number,
  edits: PitchEdit[],
  pause?: () => Promise<void>,
): Promise<Float32Array[]> {
  const outs = chs.map((c) => Float32Array.from(c));
  const total = chs[0]?.length ?? 0;
  const fade = Math.round(sampleRate * 0.008);
  for (const e of edits) {
    if (Math.abs(e.semitones) < 0.005) continue;
    const a = Math.max(0, Math.round(e.start * sampleRate) - fade);
    const b = Math.min(total, Math.round(e.end * sampleRate) + fade);
    const len = b - a;
    if (len < fade * 4) continue;
    const ratio = 2 ** (e.semitones / 12);
    // longer (or shorter) at the same pitch, then read back at the new speed: same length, new pitch
    const long = stretchChannels(
      chs.map((c) => c.subarray(a, b)),
      Math.round(len * ratio),
    );
    long.forEach((l, c) => {
      const shifted = resample(l, len);
      const out = outs[c]!;
      for (let i = 0; i < len; i++) {
        const g = Math.min(1, i / fade, (len - 1 - i) / fade);
        out[a + i] = (chs[c]![a + i] ?? 0) * (1 - g) + shifted[i]! * g;
      }
    });
    if (pause) await pause();
  }
  return outs;
}

/* ───────────── lyrics ───────────── */

export interface LyricLine {
  /** Seconds from the clip's trimmed start, or null when the service gave no timing. */
  t: number | null;
  text: string;
}

/** 16 kHz one-channel WAV: small enough to send, clear enough for speech. */
export function speechWav(mono: Float32Array, sampleRate: number): Uint8Array {
  const factor = Math.max(1, Math.round(sampleRate / 16000));
  const rate = Math.round(sampleRate / factor);
  const frames = Math.floor(mono.length / factor);
  const bytes = new Uint8Array(44 + frames * 2);
  const v = new DataView(bytes.buffer);
  const text = (o: number, s: string) =>
    [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, 36 + frames * 2, true);
  text(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  text(36, "data");
  v.setUint32(40, frames * 2, true);
  for (let i = 0; i < frames; i++) {
    let s = 0;
    for (let j = 0; j < factor; j++) s += mono[i * factor + j] ?? 0;
    v.setInt16(44 + i * 2, Math.round(Math.max(-1, Math.min(1, s / factor)) * 32767), true);
  }
  return bytes;
}

export const lyricTime = (t: number) =>
  `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

/** Timed words → singable lines: a new line after a sentence end, a breath (0.6 s) or ten words. */
export function lyricLines(
  words: { word: string; start: number; end: number }[],
  text = "",
): LyricLine[] {
  if (!words.length)
    return text
      .split(/\n+|(?<=[.!?…])\s+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s) => ({ t: null, text: s }));
  const lines: LyricLine[] = [];
  let cur: { t: number; parts: string[] } | null = null;
  let lastEnd = 0;
  for (const w of words) {
    const word = w.word.trim();
    if (!word) continue;
    if (cur && (w.start - lastEnd > 0.6 || cur.parts.length >= 10)) {
      lines.push({ t: cur.t, text: cur.parts.join(" ") });
      cur = null;
    }
    if (!cur) cur = { t: w.start, parts: [] };
    cur.parts.push(word);
    lastEnd = w.end;
    if (/[.!?…]$/.test(word)) {
      lines.push({ t: cur.t, text: cur.parts.join(" ") });
      cur = null;
    }
  }
  if (cur) lines.push({ t: cur.t, text: cur.parts.join(" ") });
  return lines;
}
