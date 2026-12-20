/**
 * Robot Voice Generator sound: a built-in talking machine. Text becomes speech sounds
 * (pronunciation list + spelling rules) and the speech sounds drive a formant synthesizer, the way
 * classic talking chips worked. The buzz the mouth shapes is a synth wave on one note or a whole
 * chord, which is the vocoder sound: a synth that talks. Pure maths, deterministic, no audio
 * nodes, no recordings and no AI.
 */
import { ROBOT_DICTIONARY } from "./robot-dictionary";

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/* ------------------------------------------------------------------ speech sounds */

type Kind = "vowel" | "diph" | "glide" | "nasal" | "fric" | "vfric" | "stop" | "vstop" | "h";
type F3 = readonly [number, number, number];
interface Phone {
  k: Kind;
  /** Formant targets (Hz) of an adult voice; diphthongs glide from `f` to `e`. */
  f: F3;
  e?: F3;
  /** Base length in seconds at SPEED 1. */
  d: number;
  /** Noise: centre Hz, bandwidth Hz, level. */
  n?: readonly [number, number, number];
  /** Affricates (ch, j) hold the noise longer than a stop's burst. */
  long?: true;
}

const LABIAL: F3 = [300, 900, 2300];
const ALVEOLAR: F3 = [320, 1700, 2600];
const VELAR: F3 = [300, 2000, 2400];
const PALATAL: F3 = [300, 1900, 2500];
const DENTAL: F3 = [320, 1400, 2500];
const NEUTRAL: F3 = [500, 1500, 2500];

/** One letter per speech sound, as stored in the pronunciation list. */
export const PHONE_CODES: Record<string, Phone> = {
  I: { k: "vowel", f: [270, 2290, 3010], d: 0.13 },
  i: { k: "vowel", f: [390, 1990, 2550], d: 0.095 },
  e: { k: "vowel", f: [530, 1840, 2480], d: 0.115 },
  "@": { k: "vowel", f: [660, 1720, 2410], d: 0.145 },
  a: { k: "vowel", f: [730, 1090, 2440], d: 0.15 },
  c: { k: "vowel", f: [570, 840, 2410], d: 0.15 },
  u: { k: "vowel", f: [440, 1020, 2240], d: 0.095 },
  U: { k: "vowel", f: [300, 870, 2240], d: 0.135 },
  A: { k: "vowel", f: [640, 1190, 2390], d: 0.11 },
  x: { k: "vowel", f: [500, 1400, 2450], d: 0.06 },
  R: { k: "vowel", f: [470, 1300, 1600], d: 0.135 },
  E: { k: "diph", f: [480, 1900, 2500], e: [330, 2200, 2800], d: 0.18 },
  Y: { k: "diph", f: [730, 1200, 2500], e: [400, 1900, 2550], d: 0.19 },
  o: { k: "diph", f: [520, 950, 2400], e: [350, 800, 2300], d: 0.17 },
  W: { k: "diph", f: [730, 1250, 2500], e: [420, 900, 2300], d: 0.19 },
  O: { k: "diph", f: [550, 850, 2400], e: [380, 1950, 2550], d: 0.2 },
  w: { k: "glide", f: [300, 610, 2200], d: 0.065 },
  y: { k: "glide", f: [260, 2200, 3000], d: 0.06 },
  r: { k: "glide", f: [420, 1250, 1550], d: 0.09 },
  l: { k: "glide", f: [360, 1050, 2880], d: 0.065 },
  m: { k: "nasal", f: [250, 1000, 2300], d: 0.085 },
  n: { k: "nasal", f: [250, 1500, 2600], d: 0.08 },
  G: { k: "nasal", f: [250, 2100, 2700], d: 0.085 },
  s: { k: "fric", f: ALVEOLAR, d: 0.1, n: [5600, 2600, 0.5] },
  z: { k: "vfric", f: ALVEOLAR, d: 0.075, n: [5600, 2600, 0.28] },
  S: { k: "fric", f: PALATAL, d: 0.105, n: [2900, 1700, 0.55] },
  Z: { k: "vfric", f: PALATAL, d: 0.075, n: [2900, 1700, 0.3] },
  f: { k: "fric", f: LABIAL, d: 0.1, n: [4500, 6000, 0.3] },
  v: { k: "vfric", f: LABIAL, d: 0.06, n: [4500, 6000, 0.07] },
  T: { k: "fric", f: DENTAL, d: 0.09, n: [5500, 5000, 0.13] },
  D: { k: "vfric", f: DENTAL, d: 0.05, n: [5500, 5000, 0.05] },
  h: { k: "h", f: NEUTRAL, d: 0.06 },
  p: { k: "stop", f: LABIAL, d: 0.065, n: [900, 1600, 0.5] },
  b: { k: "vstop", f: LABIAL, d: 0.06, n: [900, 1600, 0.4] },
  t: { k: "stop", f: ALVEOLAR, d: 0.06, n: [4300, 2600, 0.6] },
  d: { k: "vstop", f: ALVEOLAR, d: 0.055, n: [4300, 2600, 0.4] },
  k: { k: "stop", f: VELAR, d: 0.065, n: [2100, 1300, 0.65] },
  g: { k: "vstop", f: VELAR, d: 0.06, n: [2100, 1300, 0.42] },
  C: { k: "stop", f: PALATAL, d: 0.045, n: [2900, 1700, 0.55], long: true },
  J: { k: "vstop", f: PALATAL, d: 0.04, n: [2900, 1700, 0.32], long: true },
};
const isVowel = (c: string) => {
  const k = PHONE_CODES[c]?.k;
  return k === "vowel" || k === "diph";
};

/* ------------------------------------------------------------------ text to speech sounds */

let dictionary: Map<string, string> | null = null;
function dict() {
  if (!dictionary) {
    dictionary = new Map();
    for (const entry of ROBOT_DICTIONARY.split("|")) {
      const at = entry.indexOf(":");
      if (at > 0) dictionary.set(entry.slice(0, at), entry.slice(at + 1));
    }
  }
  return dictionary;
}

const LETTER_NAMES: Record<string, string> = {
  a: "'E",
  b: "b'I",
  c: "s'I",
  d: "d'I",
  e: "'I",
  f: "'ef",
  g: "J'I",
  h: "'EC",
  i: "'Y",
  j: "J'E",
  k: "k'E",
  l: "'el",
  m: "'em",
  n: "'en",
  o: "'o",
  p: "p'I",
  q: "ky'U",
  r: "'ar",
  s: "'es",
  t: "t'I",
  u: "y'U",
  v: "v'I",
  w: "d'Abxlyu",
  x: "'eks",
  y: "w'Y",
  z: "z'I",
};

const ONES =
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(
    " ",
  );
const TENS = "twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
/** 808 → "eight hundred eight"; whole numbers up to 999,999, longer ones digit by digit. */
export function numberWords(digits: string): string[] {
  if (digits.length > 6 || (digits.length > 1 && digits.startsWith("0")))
    return [...digits].map((d) => ONES[Number(d)] ?? "zero");
  const n = Number(digits);
  const under1000 = (v: number): string[] => {
    const out: string[] = [];
    if (v >= 100) out.push(ONES[Math.floor(v / 100)] ?? "", "hundred");
    const r = v % 100;
    if (r >= 20) {
      out.push(TENS[Math.floor(r / 10) - 2] ?? "");
      if (r % 10) out.push(ONES[r % 10] ?? "");
    } else if (r > 0 || v === 0) out.push(ONES[r] ?? "");
    return out;
  };
  if (n < 1000) return under1000(n);
  const rest = n % 1000;
  return [...under1000(Math.floor(n / 1000)), "thousand", ...(rest ? under1000(rest) : [])];
}

const RULES: readonly (readonly [RegExp, string])[] = [
  [/^tion/, "Sxn"],
  [/^sion/, "Zxn"],
  [/^ture/, "CR"],
  [/^eigh/, "E"],
  [/^ough/, "o"],
  [/^igh/, "Y"],
  [/^tch/, "C"],
  [/^ch/, "C"],
  [/^sh/, "S"],
  [/^th/, "T"],
  [/^ph/, "f"],
  [/^ck/, "k"],
  [/^ng/, "G"],
  [/^qu/, "kw"],
  [/^wh/, "w"],
  [/^ee/, "I"],
  [/^ea/, "I"],
  [/^oo/, "U"],
  [/^ou/, "W"],
  [/^ow/, "o"],
  [/^oi/, "O"],
  [/^oy/, "O"],
  [/^ai/, "E"],
  [/^ay/, "E"],
  [/^au/, "c"],
  [/^aw/, "c"],
  [/^er/, "R"],
  [/^ir/, "R"],
  [/^ur/, "R"],
  [/^ar/, "ar"],
  [/^or/, "cr"],
  [/^a[^aeiouy]e$/, "E"],
  [/^i[^aeiouy]e$/, "Y"],
  [/^o[^aeiouy]e$/, "o"],
  [/^u[^aeiouy]e$/, "U"],
  [/^c[eiy]/, "s"],
  [/^g[ei]/, "J"],
];
const SINGLE: Record<string, string> = {
  a: "@",
  b: "b",
  c: "k",
  d: "d",
  e: "e",
  f: "f",
  g: "g",
  h: "h",
  i: "i",
  j: "J",
  k: "k",
  l: "l",
  m: "m",
  n: "n",
  o: "a",
  p: "p",
  q: "k",
  r: "r",
  s: "s",
  t: "t",
  u: "A",
  v: "v",
  w: "w",
  x: "ks",
  y: "y",
  z: "z",
};

/** Spelling rules for a word the list doesn't know. Rough, like the old talking chips. */
export function spellOut(word: string): string {
  const w = word.replace(/[^a-z]/g, "");
  if (!w) return "";
  if (!/[aeiouy]/.test(w)) return [...w].map((l) => LETTER_NAMES[l] ?? "").join("");
  let out = "";
  let i = 0;
  while (i < w.length) {
    const rest = w.slice(i);
    const ch = w[i] ?? "";
    if (i > 0 && ch === w[i - 1] && !/[aeiou]/.test(ch)) {
      i++;
      continue;
    }
    if (i === 0 && /^kn/.test(rest)) {
      out += "n";
      i += 2;
      continue;
    }
    if (i === 0 && /^wr/.test(rest)) {
      out += "r";
      i += 2;
      continue;
    }
    let hit = false;
    for (const [re, sound] of RULES) {
      const m = re.exec(rest);
      if (!m) continue;
      // "magic e" rules consume only the vowel; soft c/g consume only the consonant.
      const single = /^(a|i|o|u|c|g)\[/.test(re.source.slice(1));
      out += sound;
      i += single ? 1 : m[0].length;
      hit = true;
      break;
    }
    if (hit) continue;
    if (ch === "e" && i === w.length - 1 && /[aeiouy]/.test(w.slice(0, i))) {
      i++;
      continue;
    }
    if (ch === "y" && i > 0) out += i === w.length - 1 ? "I" : "i";
    else out += SINGLE[ch] ?? "";
    i++;
  }
  const first = [...out].findIndex((c) => isVowel(c));
  return first < 0 ? out : `${out.slice(0, first)}'${out.slice(first)}`;
}

function lookUp(word: string): string | null {
  const d = dict();
  const hit = d.get(word);
  if (hit) return hit;
  const tries: readonly (readonly [RegExp, string])[] = [
    [/'s$/, "z"],
    [/s$/, "z"],
    [/ing$/, "iG"],
    [/ed$/, "d"],
    [/er$/, "R"],
    [/ly$/, "lI"],
  ];
  for (const [re, tail] of tries) {
    if (!re.test(word)) continue;
    const base = d.get(word.replace(re, ""));
    if (base) return base + tail;
  }
  return null;
}

export interface SpokenWord {
  text: string;
  /** Speech-sound letters, ' before the stressed vowel. */
  phones: string;
  /** False when the word was read by spelling rules instead of the pronunciation list. */
  known: boolean;
  /** Silence after the word, in seconds at SPEED 1 (commas and full stops). */
  pause: number;
}

export const ROBOT_TEXT_MAX = 160;

/** Words to say, in order. Digits are read as numbers; punctuation becomes a short pause. */
export function speechWords(text: string): SpokenWord[] {
  const out: SpokenWord[] = [];
  const cleaned = text
    .slice(0, ROBOT_TEXT_MAX)
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/&/g, " and ")
    .replace(/\+/g, " plus ")
    .replace(/%/g, " percent ");
  for (const token of cleaned.match(/[a-z']+|\d+|[.,!?;:\u2014-]+/g) ?? []) {
    if (/^[.,!?;:\u2014-]/.test(token)) {
      const last = out[out.length - 1];
      if (last) last.pause = Math.max(last.pause, /[.!?]/.test(token) ? 0.32 : 0.16);
      continue;
    }
    const parts = /^\d/.test(token) ? numberWords(token) : [token.replace(/^'+|'+$/g, "")];
    for (const word of parts) {
      if (!word) continue;
      const listed = lookUp(word);
      const phones = listed ?? spellOut(word);
      if (phones) out.push({ text: word, phones, known: listed !== null, pause: 0 });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ voices */

export const ROBOT_CHORDS = [
  { id: "single", label: "Single note", notes: [0] },
  { id: "octave", label: "Octaves", notes: [0, 12] },
  { id: "sub", label: "Sub octave", notes: [-12, 0] },
  { id: "fifth", label: "Fifth", notes: [0, 7] },
  { id: "minor", label: "Minor chord", notes: [0, 3, 7] },
  { id: "major", label: "Major chord", notes: [0, 4, 7] },
  { id: "min7", label: "Minor 7th chord", notes: [0, 3, 7, 10] },
  { id: "sus", label: "Sus4 chord", notes: [0, 5, 7] },
  { id: "wide", label: "Wide stack", notes: [-12, 0, 7, 12] },
] as const;
export type RobotChordId = (typeof ROBOT_CHORDS)[number]["id"];

export const ROBOT_MELODIES = [
  { id: "flat", label: "One note (monotone)", per: [0], slide: 0 },
  { id: "fall", label: "Falling", per: [0], slide: -5 },
  { id: "rise", label: "Rising", per: [0], slide: 5 },
  { id: "up", label: "Climbing notes", per: [0, 3, 7, 12], slide: 0 },
  { id: "down", label: "Descending notes", per: [12, 7, 3, 0], slide: 0 },
  { id: "steps", label: "Scale steps", per: [0, 2, 3, 5, 7], slide: 0 },
  { id: "jump", label: "Octave jumps", per: [0, 12], slide: 0 },
  { id: "two", label: "Two-note chant", per: [0, -2], slide: 0 },
  { id: "electro", label: "Electro riff", per: [0, 0, 3, 0, 5, 0, 3, -2], slide: 0 },
  { id: "question", label: "Question (last word up)", per: [0], slide: 0, last: 5 },
] as const;
export type RobotMelodyId = (typeof ROBOT_MELODIES)[number]["id"];

export const ROBOT_WAVES = [
  { id: "pulse", label: "Pulse (talking chip)" },
  { id: "saw", label: "Saw (bright synth)" },
  { id: "square", label: "Square (hollow)" },
  { id: "noise", label: "Whisper (no note)" },
] as const;
export type RobotWaveId = (typeof ROBOT_WAVES)[number]["id"];

export interface RobotVoice {
  wave: RobotWaveId;
  chord: RobotChordId;
  melody: RobotMelodyId;
  /** MIDI note the voice speaks on. */
  note: number;
  /** Throat size: below 1 is a bigger machine, above 1 a smaller one. */
  size: number;
  speed: number;
  bright: number;
  vibrato: number;
  metal: number;
  ring: number;
  grit: number;
  gate: number;
}
export const ROBOT_RANGES = {
  note: [24, 84],
  size: [0.65, 1.5],
  speed: [0.5, 2],
  bright: [0, 1],
  vibrato: [0, 1],
  metal: [0, 1],
  ring: [0, 1],
  grit: [0, 1],
  gate: [0, 1],
} as const satisfies Record<string, readonly [number, number]>;
export type RobotKnob = keyof typeof ROBOT_RANGES;

export const DEFAULT_ROBOT_VOICE: RobotVoice = {
  wave: "pulse",
  chord: "single",
  melody: "flat",
  note: 45,
  size: 1,
  speed: 1,
  bright: 0.6,
  vibrato: 0,
  metal: 0,
  ring: 0,
  grit: 0,
  gate: 0,
};

const oneOf = <T extends string>(list: readonly { id: T }[], v: unknown, fallback: T): T =>
  list.some((x) => x.id === v) ? (v as T) : fallback;

/** A complete, in-range voice from anything saved earlier. */
export function normalizeRobotVoice(raw: unknown): RobotVoice {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const num = (key: RobotKnob) => {
    const v = r[key];
    const [lo, hi] = ROBOT_RANGES[key];
    return typeof v === "number" && Number.isFinite(v)
      ? clamp(v, lo, hi)
      : DEFAULT_ROBOT_VOICE[key];
  };
  return {
    wave: oneOf(ROBOT_WAVES, r["wave"], "pulse"),
    chord: oneOf(ROBOT_CHORDS, r["chord"], "single"),
    melody: oneOf(ROBOT_MELODIES, r["melody"], "flat"),
    note: Math.round(num("note")),
    size: num("size"),
    speed: num("speed"),
    bright: num("bright"),
    vibrato: num("vibrato"),
    metal: num("metal"),
    ring: num("ring"),
    grit: num("grit"),
    gate: num("gate"),
  };
}

/* ------------------------------------------------------------------ synthesis */

interface Seg {
  dur: number;
  from: F3;
  to: F3;
  voice: number;
  fric: number;
  fricHz: number;
  fricBw: number;
  asp: number;
  /** Nasals damp the upper formants, which is what makes m/n/ng sound closed. */
  nasal: number;
  word: number;
}

/** A two-pole resonator (Klatt): unity gain at 0 Hz, a peak at `f`. */
class Resonator {
  private a = 1;
  private b = 0;
  private c = 0;
  private y1 = 0;
  private y2 = 0;
  set(f: number, bw: number, sr: number) {
    const r = Math.exp((-Math.PI * bw) / sr);
    this.c = -r * r;
    this.b = 2 * r * Math.cos((2 * Math.PI * clamp(f, 40, sr * 0.45)) / sr);
    this.a = 1 - this.b - this.c;
  }
  tick(x: number) {
    const y = this.a * x + this.b * this.y1 + this.c * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

function noiseSource(seed = 0x2f6e2b1) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 0x80000000 - 1;
  };
}

const blep = (t: number, dt: number) => {
  if (t < dt) {
    const x = t / dt;
    return x + x - x * x - 1;
  }
  if (t > 1 - dt) {
    const x = (t - 1) / dt;
    return x * x + x + x + 1;
  }
  return 0;
};
const sawAt = (phase: number, dt: number) => 2 * phase - 1 - blep(phase, dt);
function oscillator(wave: RobotWaveId) {
  let phase = 0;
  const width = wave === "square" ? 0.5 : 0.12;
  return (hz: number, sr: number) => {
    const dt = clamp(hz, 20, sr * 0.4) / sr;
    phase += dt;
    if (phase >= 1) phase -= 1;
    if (wave === "saw") return sawAt(phase, dt);
    // A pulse is the difference of two saws; it stays centred on zero.
    const second = (phase + width) % 1;
    return (sawAt(phase, dt) - sawAt(second, dt)) * (wave === "square" ? 0.5 : 0.9);
  };
}

const hzOf = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function segments(words: SpokenWord[], speed: number): Seg[] {
  const out: Seg[] = [];
  const rate = 1 / clamp(speed, 0.25, 4);
  const silent = (dur: number, at: F3, word: number): Seg => ({
    dur,
    from: at,
    to: at,
    voice: 0,
    fric: 0,
    fricHz: 4000,
    fricBw: 2000,
    asp: 0,
    nasal: 0,
    word,
  });
  words.forEach((w, wi) => {
    const codes: { c: string; stress: boolean }[] = [];
    let stress = false;
    for (const ch of w.phones) {
      if (ch === "'") {
        stress = true;
        continue;
      }
      if (PHONE_CODES[ch]) codes.push({ c: ch, stress });
      stress = false;
    }
    const lastVowel = codes.map((x) => isVowel(x.c)).lastIndexOf(true);
    const lastWord = wi === words.length - 1;
    codes.forEach((code, ci) => {
      const p = PHONE_CODES[code.c];
      if (!p) return;
      const base = (v: number, f: F3 = p.f): Seg => ({ ...silent(v * rate, f, wi) });
      if (p.k === "vowel" || p.k === "diph") {
        let d = p.d * (code.stress ? 1.15 : 0.8);
        if (ci === lastVowel && (lastWord || w.pause > 0)) d *= 1.35;
        out.push({ ...base(d), to: p.e ?? p.f, voice: 1 });
      } else if (p.k === "glide") out.push({ ...base(p.d), voice: 0.8 });
      else if (p.k === "nasal") out.push({ ...base(p.d), voice: 0.9, nasal: 1 });
      else if (p.k === "h") {
        const next = codes.slice(ci + 1).find((x) => isVowel(x.c));
        const f = (next && PHONE_CODES[next.c]?.f) || NEUTRAL;
        out.push({ ...base(p.d, f), asp: 0.55 });
      } else if (p.k === "fric" || p.k === "vfric") {
        const n = p.n ?? [4000, 2000, 0.3];
        out.push({
          ...base(p.d),
          voice: p.k === "vfric" ? 0.55 : 0,
          fric: n[2],
          fricHz: n[0],
          fricBw: n[1],
        });
      } else {
        const n = p.n ?? [2000, 1500, 0.3];
        const voiced = p.k === "vstop";
        out.push({ ...base(p.d), voice: voiced ? 0.18 : 0, nasal: voiced ? 1 : 0 });
        out.push({
          ...base(p.long ? 0.075 : 0.02),
          voice: voiced ? 0.35 : 0,
          fric: n[2],
          fricHz: n[0],
          fricBw: n[1],
        });
        if (!voiced && !p.long) out.push({ ...base(0.03), asp: 0.5 });
      }
    });
    const gap = (w.pause > 0 ? w.pause : lastWord ? 0 : 0.045) * rate;
    if (gap > 0) out.push(silent(gap, out[out.length - 1]?.to ?? NEUTRAL, wi));
  });
  return out;
}

export interface RobotRenderOptions {
  /** Seconds per grid slot; every word then starts on a slot (0 or absent = natural timing). */
  grid?: number;
}
export interface RobotSpeech {
  data: Float32Array;
  sampleRate: number;
  /** Where each word sounds, in seconds. */
  words: { text: string; start: number; end: number }[];
  /** Words read by spelling rules, because they are not in the pronunciation list. */
  guessed: string[];
}

/** Lays the segments on the clock: natural word gaps, or each word pushed to the next grid slot. */
function timeline(segs: Seg[], count: number, grid: number) {
  const starts: number[] = [];
  const spans = Array.from({ length: count }, () => ({ start: 0, end: 0 }));
  let t = 0;
  let word = -1;
  for (const s of segs) {
    if (s.word !== word) {
      word = s.word;
      if (grid > 0) t = Math.ceil(t / grid - 1e-6) * grid;
      const span = spans[word];
      if (span) span.start = t;
    }
    starts.push(t);
    t += s.dur;
    const span = spans[word];
    if (span && (s.voice > 0 || s.fric > 0 || s.asp > 0)) span.end = t;
  }
  return { starts, spans, total: t };
}

const RADIATION = 0.82;
const VOICE_GAIN = 2.2;
/** Hissing consonants sit well under the spoken vowels, as in real speech, so they never read as added noise. */
const HISS_GAIN = 0.42;
/** The hiss keeps only the band around its own pitch; without this, plain white noise leaks through underneath. */
const HISS_LOWCUT = 0.45;

/** The formant synthesizer itself: segments in, mono samples out. */
function synthesize(
  segs: Seg[],
  starts: number[],
  total: number,
  sr: number,
  voice: RobotVoice,
  wordCount: number,
): Float32Array {
  const tail = 0.06;
  const length = Math.ceil((total + tail) * sr);
  const out = new Float32Array(length);
  const chord = ROBOT_CHORDS.find((c) => c.id === voice.chord)?.notes ?? [0];
  const melody = ROBOT_MELODIES.find((m) => m.id === voice.melody) ?? ROBOT_MELODIES[0];
  const oscs = chord.map(() => oscillator(voice.wave));
  const noise = noiseSource();
  const r1 = new Resonator();
  const r2 = new Resonator();
  const r3 = new Resonator();
  const r4 = new Resonator();
  const rf = new Resonator();
  const size = clamp(voice.size, 0.5, 2);
  r4.set(3400 * size, 260, sr);
  const kf = 1 - Math.exp(-1 / (sr * 0.008));
  const ka = 1 - Math.exp(-1 / (sr * 0.004));
  const kp = 1 - Math.exp(-1 / (sr * 0.01));
  // Brightness is the buzz's own tone, before the mouth shapes it.
  const tilt = 1 - Math.exp((-2 * Math.PI * (500 * Math.pow(24, clamp(voice.bright, 0, 1)))) / sr);
  const first = segs[0];
  let f1 = first?.from[0] ?? 500;
  let f2 = first?.from[1] ?? 1500;
  let f3 = first?.from[2] ?? 2500;
  let av = 0;
  let af = 0;
  let ah = 0;
  let an = 0;
  let prev = 0;
  let fricHz = 4000;
  let fricBw = 2000;
  let lp = 0;
  let hissLow = 0;
  let kh = 1;
  let pitch = voice.note + (melody.per[0] ?? 0);
  let si = 0;
  const level = 1 / Math.sqrt(chord.length);
  for (let i = 0; i < length; i++) {
    const t = i / sr;
    while (si < segs.length - 1 && t >= (starts[si + 1] ?? Infinity)) si++;
    const s = segs[si];
    const inside = s && t >= (starts[si] ?? 0) && t < (starts[si] ?? 0) + s.dur;
    if (s && inside) {
      const at = clamp((t - (starts[si] ?? 0)) / Math.max(1e-4, s.dur), 0, 1);
      f1 += (s.from[0] + (s.to[0] - s.from[0]) * at - f1) * kf;
      f2 += (s.from[1] + (s.to[1] - s.from[1]) * at - f2) * kf;
      f3 += (s.from[2] + (s.to[2] - s.from[2]) * at - f3) * kf;
      av += (s.voice - av) * ka;
      af += (s.fric - af) * ka;
      ah += (s.asp - ah) * ka;
      an += (s.nasal - an) * ka;
      fricHz = s.fricHz;
      fricBw = s.fricBw;
      const last = "last" in melody && s.word === wordCount - 1 ? melody.last : 0;
      const target =
        voice.note +
        (melody.per[s.word % melody.per.length] ?? 0) +
        last +
        melody.slide * (total > 0 ? t / total : 0);
      pitch += (target - pitch) * kp;
    } else {
      av += (0 - av) * ka;
      af += (0 - af) * ka;
      ah += (0 - ah) * ka;
      an += (0 - an) * ka;
    }
    if ((i & 15) === 0) {
      r1.set(f1 * size, 70, sr);
      r2.set(f2 * size, 100 + 300 * an, sr);
      r3.set(f3 * size, 160 + 500 * an, sr);
      rf.set(fricHz * Math.sqrt(size), fricBw, sr);
      kh = 1 - Math.exp((-2 * Math.PI * HISS_LOWCUT * fricHz * Math.sqrt(size)) / sr);
    }
    const wobble = voice.vibrato > 0 ? 0.6 * voice.vibrato * Math.sin(2 * Math.PI * 5.6 * t) : 0;
    const n = noise();
    let buzz = 0;
    if (voice.wave === "noise") buzz = n * 0.7;
    else
      for (let c = 0; c < oscs.length; c++)
        buzz += (oscs[c]?.(hzOf(pitch + wobble + (chord[c] ?? 0)), sr) ?? 0) * level;
    lp += (buzz - lp) * tilt;
    const mouth = r4.tick(r3.tick(r2.tick(r1.tick(lp * av + n * ah * 0.25))));
    // Lip radiation: speech leaves the mouth brighter than the buzz that went in.
    hissLow += (n - hissLow) * kh;
    out[i] = (mouth - RADIATION * prev) * VOICE_GAIN + rf.tick(n - hissLow) * af * HISS_GAIN;
    prev = mouth;
  }
  return out;
}

function finish(data: Float32Array, sr: number, voice: RobotVoice) {
  const out = data;
  if (voice.metal > 0) {
    const delay = Math.max(8, Math.round(sr * 0.0036));
    const g = 0.82 * clamp(voice.metal, 0, 1);
    for (let i = delay; i < out.length; i++) out[i] = (out[i] ?? 0) + g * (out[i - delay] ?? 0);
  }
  if (voice.ring > 0) {
    const mix = clamp(voice.ring, 0, 1);
    for (let i = 0; i < out.length; i++)
      out[i] = (out[i] ?? 0) * (1 - mix + mix * Math.sin((2 * Math.PI * 52 * i) / sr));
  }
  if (voice.grit > 0) {
    const g = clamp(voice.grit, 0, 1);
    const hold = 1 + Math.round(g * 9);
    let peak = 0;
    for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i] ?? 0));
    const steps = Math.pow(2, 15 - g * 11);
    let held = 0;
    for (let i = 0; i < out.length; i++) {
      if (i % hold === 0)
        held = peak > 0 ? (Math.round(((out[i] ?? 0) / peak) * steps) / steps) * peak : 0;
      out[i] = held;
    }
  }
  loudAndClean(out, sr);
  applyRobotGate(out, sr, voice.gate);
  const fade = Math.min(out.length >> 1, Math.round(sr * 0.004));
  for (let i = 0; i < out.length; i++) {
    const edge = Math.min(1, i / fade, (out.length - 1 - i) / fade);
    out[i] = (out[i] ?? 0) * edge;
  }
  return out;
}

/** How loud the spoken parts end up (their average level), and the highest any sample may reach. */
export const ROBOT_LOUDNESS = 0.36;
export const ROBOT_CEILING = 0.92;

/** Offline noise gate shared by audition, timeline, pads and WAV. Off is an exact bypass. */
export function applyRobotGate(out: Float32Array, sr: number, amount: number) {
  if (!(amount > 0)) return;
  const threshold = Math.pow(10, (-60 + clamp(amount, 0, 1) * 36) / 20);
  const release = Math.exp(-1 / (sr * 0.04));
  const smooth = 1 - Math.exp(-1 / (sr * 0.003));
  const holdSamples = Math.round(sr * 0.012);
  let envelope = 0;
  let hold = 0;
  let gain = 1;
  for (let i = 0; i < out.length; i++) {
    const sample = out[i] ?? 0;
    envelope = Math.max(Math.abs(sample), envelope * release);
    if (envelope >= threshold) hold = holdSamples;
    else hold = Math.max(0, hold - 1);
    const target = envelope >= threshold || hold > 0 ? 1 : 0;
    gain += (target - gain) * smooth;
    out[i] = sample * gain;
  }
}

/**
 * Brings every voice to the same full loudness without clipping. The whole phrase is known in
 * advance, so peaks are turned down smoothly before they arrive: the wave is never cut flat,
 * which is what would add distortion.
 */
function loudAndClean(out: Float32Array, sr: number) {
  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i] ?? 0));
  if (!(peak > 0)) return;
  // Average level of the parts that are actually speaking, not the gaps between words.
  let sum = 0;
  let count = 0;
  const floor = peak * 0.05;
  for (let i = 0; i < out.length; i++) {
    const v = out[i] ?? 0;
    if (Math.abs(v) > floor) {
      sum += v * v;
      count++;
    }
  }
  const lift = ROBOT_LOUDNESS / Math.sqrt(sum / Math.max(1, count));
  // Loudest sample within a short window either side of each sample (two passes, no allocation per sample).
  const reach = Math.max(1, Math.round(sr * 0.012));
  const need = new Float32Array(out.length);
  let run = 0;
  const decay = Math.exp(-1 / (sr * 0.09));
  for (let i = out.length - 1; i >= 0; i--) {
    const v = Math.abs(out[i] ?? 0) * lift;
    run = Math.max(v, run * Math.exp(-1 / reach));
    need[i] = run;
  }
  run = 0;
  for (let i = 0; i < out.length; i++) {
    run = Math.max(need[i] ?? 0, run * decay);
    need[i] = run;
  }
  let gain = 1;
  const smooth = 1 - Math.exp(-1 / (sr * 0.003));
  for (let i = 0; i < out.length; i++) {
    const level = need[i] ?? 0;
    const want = level > ROBOT_CEILING ? ROBOT_CEILING / level : 1;
    gain += (want - gain) * smooth;
    // The smoothed gain can lag a sudden peak by a hair; the exact limit still holds.
    const v = (out[i] ?? 0) * lift * Math.min(gain, want);
    out[i] = v;
  }
}

export const ROBOT_SAMPLE_RATE = 44100;

/** Says the text in the voice. Same text + voice + grid always gives the same samples. */
export function renderRobotSpeech(
  text: string,
  rawVoice: RobotVoice,
  sampleRate = ROBOT_SAMPLE_RATE,
  options: RobotRenderOptions = {},
): RobotSpeech {
  const voice = normalizeRobotVoice(rawVoice);
  const words = speechWords(text);
  const guessed = words.filter((w) => !w.known).map((w) => w.text);
  if (!words.length) return { data: new Float32Array(0), sampleRate, words: [], guessed };
  const segs = segments(words, voice.speed);
  const { starts, spans, total } = timeline(segs, words.length, Math.max(0, options.grid ?? 0));
  const data = synthesize(segs, starts, total, sampleRate, voice, words.length);
  return {
    data: finish(data, sampleRate, voice),
    sampleRate,
    words: words.map((w, i) => ({
      text: w.text,
      start: spans[i]?.start ?? 0,
      end: spans[i]?.end ?? 0,
    })),
    guessed,
  };
}
