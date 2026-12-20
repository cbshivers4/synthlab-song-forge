/**
 * Guitars & Basses: plucked-string instruments modelled with a damped string loop
 * (extended Karplus-Strong), a pick position, a body or pickup tone stage and optional drive.
 * Every sound is calculated here; nothing is a recording of a real guitar.
 *
 * renderGuitarNote is pure and deterministic, so live playback and offline exports hear the
 * same string, and the tests can measure pitch, ring and tone directly.
 */

export type GuitarFamily = "acoustic" | "electric" | "bass";

type ModelDef = {
  id: string;
  label: string;
  family: GuitarFamily;
  hint: string;
  /** Pick brightness 0..1. */
  bright: number;
  /** String damping 0..0.9: higher loses the top end faster. */
  damp: number;
  /** Seconds the open A string (110 Hz) rings. */
  ring: number;
  /** Where the string is plucked, 0.05 (bridge) .. 0.5 (middle). */
  pick: number;
  /** Body or pickup resonances: [Hz, dB, Q]. */
  body: [number, number, number][];
  /** Tone roll-off in Hz after the string (pickup, amp or body). */
  lowpass: number;
  /** Built-in overdrive 0..1. */
  drive: number;
  /** Octave the keyboard plays in (basses sound an octave below the key). */
  octave: number;
  /** Extra octave/unison string (12-string). */
  double?: boolean;
  /** Finger or thumb click at the start, 0..1. */
  click?: number;
  /** Semitones the note slides up into pitch (fretless). */
  slide?: number;
  /** Soft start in ms (bowed-feeling fingers on fretless and upright). */
  attackMs?: number;
  /** Space-age instruments wear the futuristic neon look. */
  look?: "space";
};

export const GUITAR_MODELS = [
  {
    id: "nylon",
    label: "Nylon Classical",
    family: "acoustic",
    hint: "Soft, round nylon strings",
    bright: 0.32,
    damp: 0.46,
    ring: 2.6,
    pick: 0.28,
    body: [
      [105, 6, 2.2],
      [210, 4, 2.5],
      [2600, -5, 0.8],
    ],
    lowpass: 5200,
    drive: 0,
    octave: 0,
  },
  {
    id: "steel",
    label: "Steel Acoustic",
    family: "acoustic",
    hint: "Bright strummed steel strings",
    bright: 0.78,
    damp: 0.2,
    ring: 3.6,
    pick: 0.16,
    body: [
      [98, 5, 2],
      [196, 4, 2.4],
      [3400, 4, 0.9],
    ],
    lowpass: 11000,
    drive: 0,
    octave: 0,
  },
  {
    id: "twelve",
    label: "12-String Acoustic",
    family: "acoustic",
    hint: "Shimmering doubled strings",
    bright: 0.82,
    damp: 0.18,
    ring: 3.8,
    pick: 0.14,
    body: [
      [100, 4, 2],
      [3800, 5, 0.9],
    ],
    lowpass: 12000,
    drive: 0,
    octave: 0,
    double: true,
  },
  {
    id: "clean",
    label: "Clean Electric",
    family: "electric",
    hint: "Glassy single-coil pickup",
    bright: 0.7,
    damp: 0.14,
    ring: 4.6,
    pick: 0.12,
    body: [
      [900, -3, 1],
      [3200, 6, 1.4],
    ],
    lowpass: 6500,
    drive: 0.05,
    octave: 0,
  },
  {
    id: "jazz",
    label: "Jazz Hollow Body",
    family: "electric",
    hint: "Warm, dark neck pickup",
    bright: 0.3,
    damp: 0.34,
    ring: 3.2,
    pick: 0.36,
    body: [
      [220, 5, 1.6],
      [700, 3, 1.2],
    ],
    lowpass: 2400,
    drive: 0,
    octave: 0,
  },
  {
    id: "funk",
    label: "Funk Muted",
    family: "electric",
    hint: "Tight palm-muted chops",
    bright: 0.85,
    damp: 0.62,
    ring: 0.5,
    pick: 0.1,
    body: [
      [1400, 6, 1.6],
      [300, -4, 1],
    ],
    lowpass: 5200,
    drive: 0.1,
    octave: 0,
  },
  {
    id: "crunch",
    label: "Crunch Electric",
    family: "electric",
    hint: "Overdriven rhythm guitar",
    bright: 0.72,
    damp: 0.16,
    ring: 4.4,
    pick: 0.12,
    body: [
      [120, 4, 1.2],
      [1800, 5, 1.2],
    ],
    lowpass: 4200,
    drive: 0.5,
    octave: 0,
  },
  {
    id: "lead",
    label: "Lead Distortion",
    family: "electric",
    hint: "Singing, sustained lead",
    bright: 0.8,
    damp: 0.1,
    ring: 6,
    pick: 0.1,
    body: [
      [110, 5, 1],
      [900, 4, 1],
      [2400, 5, 1.6],
    ],
    lowpass: 3600,
    drive: 0.95,
    octave: 0,
  },
  {
    id: "finger",
    label: "Fingered Bass",
    family: "bass",
    hint: "Round finger-style electric bass",
    bright: 0.3,
    damp: 0.42,
    ring: 3.4,
    pick: 0.3,
    body: [
      [80, 4, 1.2],
      [700, 2, 1],
    ],
    lowpass: 1800,
    drive: 0.04,
    octave: -1,
    click: 0.08,
  },
  {
    id: "picked",
    label: "Picked Bass",
    family: "bass",
    hint: "Punchy, bright pick attack",
    bright: 0.78,
    damp: 0.24,
    ring: 3,
    pick: 0.13,
    body: [
      [90, 3, 1.2],
      [1500, 5, 1.2],
    ],
    lowpass: 3800,
    drive: 0.12,
    octave: -1,
    click: 0.2,
  },
  {
    id: "slap",
    label: "Slap Bass",
    family: "bass",
    hint: "Funk thumb slap and pop",
    bright: 1,
    damp: 0.16,
    ring: 2.2,
    pick: 0.08,
    body: [
      [70, 5, 1.2],
      [450, -6, 1],
      [2800, 8, 1.2],
    ],
    lowpass: 6500,
    drive: 0.1,
    octave: -1,
    click: 0.6,
  },
  {
    id: "fretless",
    label: "Fretless Bass",
    family: "bass",
    hint: "Smooth sliding, singing notes",
    bright: 0.34,
    damp: 0.3,
    ring: 4.2,
    pick: 0.4,
    body: [
      [85, 3, 1.2],
      [850, 7, 2.2],
    ],
    lowpass: 2200,
    drive: 0.03,
    octave: -1,
    slide: 0.7,
    attackMs: 22,
  },
  {
    id: "mutedbass",
    label: "Muted Bass",
    family: "bass",
    hint: "Short, thumpy palm-muted notes",
    bright: 0.5,
    damp: 0.68,
    ring: 0.55,
    pick: 0.2,
    body: [[75, 6, 1.2]],
    lowpass: 1500,
    drive: 0.05,
    octave: -1,
    click: 0.12,
  },
  {
    id: "upright",
    label: "Upright Bass",
    family: "bass",
    hint: "Woody acoustic double bass",
    bright: 0.26,
    damp: 0.52,
    ring: 1.7,
    pick: 0.34,
    body: [
      [60, 6, 1.6],
      [180, 7, 2.4],
      [1100, -4, 1],
    ],
    lowpass: 2000,
    drive: 0,
    octave: -1,
    click: 0.25,
    attackMs: 6,
  },
  {
    id: "space",
    label: "Space Age Guitar",
    family: "electric",
    hint: "Glassy, shimmering future guitar",
    bright: 0.92,
    damp: 0.08,
    ring: 6.5,
    pick: 0.08,
    body: [
      [1400, 5, 2.4],
      [4800, 7, 1.6],
      [300, -4, 1],
    ],
    lowpass: 9500,
    drive: 0.12,
    octave: 0,
    double: true,
    attackMs: 3,
    look: "space",
  },
  {
    id: "spacebass",
    label: "Space Age Bass",
    family: "bass",
    hint: "Deep, growling future bass guitar",
    bright: 0.74,
    damp: 0.16,
    ring: 3.6,
    pick: 0.1,
    body: [
      [70, 7, 1.3],
      [900, 6, 2.2],
      [2600, 4, 1.4],
    ],
    lowpass: 3600,
    drive: 0.3,
    octave: -1,
    click: 0.3,
    look: "space",
  },
] as const satisfies readonly ModelDef[];

export type GuitarModelId = (typeof GUITAR_MODELS)[number]["id"];

export type GuitarPatch = {
  model: GuitarModelId;
  /** 0 dark .. 1 bright; 0.5 is the instrument's own tone. */
  tone: number;
  /** 0 short .. 1 long ring; 0.5 is the instrument's own ring. */
  sustain: number;
  /** Pick position, 0 at the bridge (thin) .. 1 over the neck (round). */
  pick: number;
  /** Body or pickup resonance amount, 0..1. */
  body: number;
  /** Overdrive added on top of the instrument's own, 0..1. */
  drive: number;
  /** Strum: milliseconds between the notes of a chord. */
  strum: number;
  /** Seconds the string takes to stop after the key is let go. */
  release: number;
  /** Octave shift for the keyboard, -2..2. */
  octave: number;
};

export const GUITAR_KNOBS = [
  { id: "tone", label: "TONE", min: 0, max: 1, step: 0.01, group: "string" },
  { id: "sustain", label: "SUSTAIN", min: 0, max: 1, step: 0.01, group: "string" },
  { id: "pick", label: "PICK POSITION", min: 0, max: 1, step: 0.01, group: "string" },
  { id: "body", label: "BODY", min: 0, max: 1, step: 0.01, group: "tone" },
  { id: "drive", label: "DRIVE", min: 0, max: 1, step: 0.01, group: "tone" },
  { id: "strum", label: "STRUM", min: 0, max: 80, step: 1, unit: "ms", group: "play" },
  { id: "release", label: "RELEASE", min: 0.03, max: 2, step: 0.01, unit: "s", group: "play" },
  { id: "octave", label: "OCTAVE", min: -2, max: 2, step: 1, unit: "oct", group: "play" },
] as const satisfies readonly {
  id: Exclude<keyof GuitarPatch, "model">;
  label: string;
  min: number;
  max: number;
  step: number;
  unit?: string;
  group: "string" | "tone" | "play";
}[];

export const guitarModel = (id: string): ModelDef =>
  GUITAR_MODELS.find((m) => m.id === id) ?? GUITAR_MODELS[1];

export function defaultGuitar(model: GuitarModelId = "steel"): GuitarPatch {
  const m = guitarModel(model);
  return {
    model,
    tone: 0.5,
    sustain: 0.5,
    // The knob runs bridge → neck; the model's own pluck point is its starting position.
    pick: Math.round(((m.pick - 0.05) / 0.45) * 100) / 100,
    body: 0.5,
    drive: 0,
    strum: m.family === "bass" ? 0 : 18,
    release: m.family === "bass" ? 0.12 : 0.25,
    octave: m.octave,
  };
}

/* ---------------- presets ---------------- */

export const GUITAR_CATEGORY = "Guitar";
type GuitarPreset = { name: string; model: GuitarModelId; set?: Partial<GuitarPatch> };

export const GUITAR_PRESETS: GuitarPreset[] = [
  ...GUITAR_MODELS.map((m) => ({
    name: `${m.family === "bass" ? "Bass Guitar" : "Guitar"} ${m.label.replace(/ Bass$/, "")}`,
    model: m.id,
  })),
  { name: "Guitar Campfire Strum", model: "steel", set: { strum: 42, tone: 0.42, body: 0.75 } },
  { name: "Guitar Spanish Nylon", model: "nylon", set: { tone: 0.72, pick: 0.15, strum: 30 } },
  { name: "Guitar Surf Twang", model: "clean", set: { tone: 0.85, pick: 0.04, sustain: 0.3 } },
  { name: "Guitar Soul Chords", model: "jazz", set: { tone: 0.7, strum: 28, body: 0.7 } },
  { name: "Guitar Electro Funk Chop", model: "funk", set: { tone: 0.7, strum: 10, drive: 0.25 } },
  { name: "Guitar Power Chords", model: "crunch", set: { drive: 0.5, strum: 6, tone: 0.4 } },
  {
    name: "Bass Guitar Motown",
    model: "finger",
    set: { tone: 0.28, sustain: 0.3, pick: 0.8, release: 0.08 },
  },
  {
    name: "Bass Guitar Detroit Funk",
    model: "slap",
    set: { tone: 0.6, sustain: 0.35, drive: 0.2 },
  },
  { name: "Bass Guitar Rock Pick", model: "picked", set: { drive: 0.45, tone: 0.62 } },
  {
    name: "Guitar Space Age Starlight",
    model: "space",
    set: { tone: 0.75, sustain: 0.85, strum: 34 },
  },
  { name: "Bass Guitar Space Age Laser", model: "spacebass", set: { drive: 0.5, tone: 0.72 } },
  { name: "Bass Guitar Deep Sub", model: "finger", set: { tone: 0.08, sustain: 0.8, body: 0.9 } },
];

export function guitarFromPreset(name: string): GuitarPatch | null {
  const p = GUITAR_PRESETS.find((x) => x.name === name);
  return p ? { ...defaultGuitar(p.model), ...p.set } : null;
}

/** Sound type shown in the preset browser. */
export function guitarPresetType(name: string): string {
  const p = GUITAR_PRESETS.find((x) => x.name === name);
  const family = guitarModel(p?.model ?? "steel").family;
  return family === "bass"
    ? "Bass Guitar"
    : family === "electric"
      ? "Electric Guitar"
      : "Acoustic Guitar";
}

/* ---------------- string model ---------------- */

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const midiHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** RBJ biquad run in place. */
function biquad(
  data: Float32Array,
  kind: "peak" | "lowpass" | "highpass",
  hz: number,
  sr: number,
  q: number,
  db = 0,
) {
  const w = (2 * Math.PI * clamp(hz, 10, sr * 0.45)) / sr;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
  if (kind === "peak") {
    const A = 10 ** (db / 40);
    b0 = 1 + alpha * A;
    b1 = -2 * cos;
    b2 = 1 - alpha * A;
    a0 = 1 + alpha / A;
    a1 = -2 * cos;
    a2 = 1 - alpha / A;
  } else {
    const hp = kind === "highpass";
    b1 = hp ? -(1 + cos) : 1 - cos;
    b0 = b2 = Math.abs(b1) / 2;
    a0 = 1 + alpha;
    a1 = -2 * cos;
    a2 = 1 - alpha;
  }
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  for (let i = 0; i < data.length; i++) {
    const x = data[i]!;
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    data[i] = y;
  }
}

function normalize(data: Float32Array, peak: number) {
  let pk = 0;
  for (let i = 0; i < data.length; i++) pk = Math.max(pk, Math.abs(data[i]!));
  if (pk < 1e-9) return;
  const k = peak / pk;
  for (let i = 0; i < data.length; i++) data[i] = data[i]! * k;
}

/** Seconds the string rings for this patch and pitch. */
export function guitarRing(g: GuitarPatch, hz: number): number {
  const m = guitarModel(g.model);
  return clamp(m.ring * (0.3 + 1.4 * g.sustain) * (110 / hz) ** 0.35, 0.12, 7);
}

/** One plucked string, before the body. */
function pluck(
  m: ModelDef,
  g: GuitarPatch,
  hz: number,
  velocity: number,
  sr: number,
  length: number,
  seed: number,
): Float32Array {
  const out = new Float32Array(length);
  const period = sr / hz;
  // Loop low-pass: one pole, kept gentle enough that its delay stays well inside the period.
  let d = clamp(m.damp - (g.tone - 0.5) * 0.5, 0.02, 0.88);
  d = Math.min(d, period / 3 / (1 + period / 3));
  const ring = guitarRing(g, hz);
  const loss = 10 ** (-3 / (hz * ring));
  // The one-pole filter delays the loop by d/(1-d) samples; take it out so the note stays in tune.
  const delay = Math.max(2, period - d / (1 - d));
  const whole = Math.floor(delay);
  const frac = delay - whole;
  const size = whole + 2;
  const line = new Float32Array(size);

  const bright = clamp(m.bright + (g.tone - 0.5) * 0.9 + (velocity - 0.7) * 0.35, 0.03, 1);
  const noiseLp = 0.04 + 0.96 * bright * bright;
  const pickPos = 0.05 + 0.45 * clamp(g.pick, 0, 1);
  const comb = Math.max(1, Math.round(pickPos * period));
  const burst = Math.round(period) + comb;
  const rand = rng(seed);
  const noise = new Float32Array(burst);
  let lp = 0;
  let mean = 0;
  for (let i = 0; i < Math.round(period); i++) {
    lp += noiseLp * (rand() * 2 - 1 - lp);
    noise[i] = lp;
    mean += lp;
  }
  mean /= Math.round(period);
  for (let i = 0; i < Math.round(period); i++) noise[i] = noise[i]! - mean;

  let w = 0;
  let loop = 0;
  for (let n = 0; n < length; n++) {
    const a = line[(w - whole + size * 2) % size]!;
    const b = line[(w - whole - 1 + size * 2) % size]!;
    const read = a * (1 - frac) + b * frac;
    loop = (1 - d) * read + d * loop;
    let v = loss * loop;
    // Pick position: the pluck minus its own echo from the nearer end of the string.
    if (n < burst) v += (noise[n] ?? 0) - (n >= comb ? (noise[n - comb] ?? 0) : 0);
    line[w] = v;
    out[n] = v;
    w = (w + 1) % size;
  }
  return out;
}

const velocityStep = (v: number) => (v < 0.45 ? 0.4 : v < 0.8 ? 0.7 : 1);

/** A whole note, peak 0.9, at the keyboard pitch plus the patch's octave. Pure and deterministic. */
export function renderGuitarNote(
  g: GuitarPatch,
  midi: number,
  velocity: number,
  sampleRate: number,
): Float32Array {
  const m = guitarModel(g.model);
  const pitch = clamp(midi + Math.round(g.octave) * 12, 12, 108);
  const hz = midiHz(pitch);
  const vel = velocityStep(velocity);
  const seconds = clamp(guitarRing(g, hz) * 1.15 + 0.1, 0.25, 4.5);
  const length = Math.round(seconds * sampleRate);
  const data = pluck(m, g, hz, vel, sampleRate, length, pitch * 131 + 7);

  if (m.double) {
    // The second string of each pair: an octave up on the low strings, a near-unison higher up.
    const upper = pitch < 67 ? hz * 2 : hz * 1.004;
    const second = pluck(m, g, upper, vel, sampleRate, length, pitch * 977 + 3);
    const late = Math.round(0.011 * sampleRate);
    for (let i = late; i < length; i++) data[i] = data[i]! + 0.7 * second[i - late]!;
  }

  if (m.click) {
    // Finger, pick or thumb hitting the string: a few ms of filtered noise.
    const n = Math.round(0.006 * sampleRate);
    const rand = rng(pitch + 99);
    let pk = 0;
    for (let i = 0; i < length; i++) pk = Math.max(pk, Math.abs(data[i]!));
    const click = new Float32Array(n);
    for (let i = 0; i < n; i++) click[i] = (rand() * 2 - 1) * (1 - i / n) ** 2;
    biquad(click, "highpass", 900, sampleRate, 0.7);
    for (let i = 0; i < n; i++) data[i] = data[i]! + click[i]! * pk * m.click * (0.5 + vel);
  }

  normalize(data, 1);
  const drive = clamp(m.drive + g.drive, 0, 2);
  if (drive > 0.01) {
    const push = 1 + drive * drive * 28;
    for (let i = 0; i < length; i++) data[i] = Math.tanh(data[i]! * push);
  }
  biquad(data, "lowpass", m.lowpass * 2 ** ((g.tone - 0.5) * 2.4), sampleRate, 0.7);
  for (const [f, db, q] of m.body) biquad(data, "peak", f, sampleRate, q, db * g.body * 2);
  biquad(data, "highpass", 28, sampleRate, 0.7);

  const fadeIn = Math.round(((m.attackMs ?? 0.4) / 1000) * sampleRate);
  for (let i = 0; i < fadeIn && i < length; i++) data[i] = data[i]! * (i / fadeIn);
  const fadeOut = Math.min(length, Math.round(0.04 * sampleRate));
  for (let i = 0; i < fadeOut; i++) data[length - 1 - i] = data[length - 1 - i]! * (i / fadeOut);
  normalize(data, 0.9);
  return data;
}

/* ---------------- playback ---------------- */

const CACHE_MAX = 72;
const cache = new Map<string, AudioBuffer>();
const q = (v: number) => Math.round(v * 20);

export function guitarBuffer(
  ctx: BaseAudioContext,
  g: GuitarPatch,
  midi: number,
  velocity: number,
): AudioBuffer {
  const key = [
    ctx.sampleRate,
    g.model,
    midi + Math.round(g.octave) * 12,
    velocityStep(velocity),
    q(g.tone),
    q(g.sustain),
    q(g.pick),
    q(g.body),
    q(g.drive),
  ].join("|");
  const hit = cache.get(key);
  if (hit) {
    // Most recently used last, so the oldest sound is the one dropped.
    cache.delete(key);
    cache.set(key, hit);
    return hit;
  }
  const data = renderGuitarNote(g, midi, velocity, ctx.sampleRate);
  const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
  buffer.getChannelData(0).set(data);
  cache.set(key, buffer);
  if (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  return buffer;
}

export type GuitarVoice = { end: number; stop: (t: number) => void };

/** Plays one string. With `held` it rings until stop(); otherwise the hand damps it at the note's end. */
export function playGuitarVoice(
  ctx: BaseAudioContext,
  dest: AudioNode,
  g: GuitarPatch,
  midi: number,
  duration: number,
  velocity: number,
  t0: number,
  held: boolean,
): GuitarVoice {
  const m = guitarModel(g.model);
  const buffer = guitarBuffer(ctx, g, midi, velocity);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  if (m.slide) {
    src.playbackRate.setValueAtTime(2 ** (-m.slide / 12), t0);
    src.playbackRate.exponentialRampToValueAtTime(1, t0 + 0.09);
  }
  const amp = ctx.createGain();
  const level = 0.62 * clamp(velocity, 0.05, 1) ** 1.3;
  amp.gain.setValueAtTime(level, t0);
  src.connect(amp).connect(dest);
  src.start(t0);
  const release = clamp(g.release, 0.03, 2);
  let end = t0 + buffer.duration + 0.1;
  const damp = (t: number) => {
    const at = Math.max(t, t0 + 0.02);
    try {
      amp.gain.cancelScheduledValues(at);
      amp.gain.setTargetAtTime(0, at, release / 4);
      src.stop(at + release * 1.6 + 0.05);
    } catch {
      /* already stopped */
    }
    end = Math.min(end, at + release * 1.6 + 0.05);
  };
  src.onended = () => {
    try {
      amp.disconnect();
    } catch {
      /* already detached */
    }
  };
  if (!held) damp(t0 + duration);
  const voice: GuitarVoice = {
    end,
    stop: (t) => {
      damp(t);
      voice.end = end;
    },
  };
  return voice;
}

/* ---------------- fretboard ---------------- */

/** Open strings as keyboard notes, lowest first. Basses use the same keys and sound an octave below. */
export const GUITAR_STRINGS = [40, 45, 50, 55, 59, 64] as const;
export const BASS_STRINGS = [40, 45, 50, 55] as const;
export const FRET_COUNT = 12;
export const FRET_DOTS = [3, 5, 7, 9, 12] as const;

export const fretStrings = (family: GuitarFamily): readonly number[] =>
  family === "bass" ? BASS_STRINGS : GUITAR_STRINGS;
/** Keyboard note for a string (0 = lowest) at a fret (0 = open). */
export function fretNote(family: GuitarFamily, string: number, fret: number): number {
  const strings = fretStrings(family);
  const open = strings[Math.min(strings.length - 1, Math.max(0, string))] ?? 40;
  return open + Math.min(FRET_COUNT, Math.max(0, Math.round(fret)));
}
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export const noteName = (midi: number) => NOTE_NAMES[((midi % 12) + 12) % 12] ?? "C";
