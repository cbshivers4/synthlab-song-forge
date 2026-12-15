import { encodeWav, type Capture } from "./bounce";

/**
 * Built-in sound library for the samplers and the DJ Decks sample pads, sorted by category.
 * Every sound is synthesized offline with the Web Audio API and encoded as a real WAV, so it can
 * be played, trimmed, chopped, saved and exported like any loaded file. Nothing is a recording:
 * the "voices" are formant-synthesized vowels (a synthetic singer), not recorded people.
 */

const SR = 44100;
type Ctx = OfflineAudioContext;
type Voice = (c: Ctx, out: AudioNode) => void;

export const SAMPLE_CATEGORIES = [
  "Drums",
  "Percussion",
  "Bass",
  "Keys",
  "Synth",
  "Pads & Strings",
  "Music Loops",
  "Voices",
  "FX",
  "Club",
] as const;
export type SampleCategory = (typeof SAMPLE_CATEGORIES)[number];

export interface LibrarySound {
  id: string;
  name: string;
  category: SampleCategory;
  seconds: number;
  /** MIDI note the sound was rendered at, for pitched sounds (the sampler's root key). */
  root?: number;
  /** A whole number of bars at 120 BPM that repeats cleanly. */
  loop?: boolean;
  voice: Voice;
}

/* ---------------- building blocks ---------------- */

const m2f = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

// Seeded noise, so a sound is the same every time it is rendered.
let seed = 1;
const rnd = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2147483648 - 1;
};
const noiseBuffer = (c: Ctx, seconds: number) => {
  const buf = c.createBuffer(1, Math.max(1, Math.ceil(SR * seconds)), SR);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = rnd();
  return buf;
};

/** Attack / hold / release gain; with no room to hold it is a plain percussive decay. */
const shape = (c: Ctx, t: number, dur: number, peak: number, a = 0.003, r?: number) => {
  const g = c.createGain();
  const rel = Math.min(r ?? dur - a, dur - a);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  if (dur - a - rel > 0.001) g.gain.setValueAtTime(peak, t + dur - rel);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  return g;
};

interface ToneOpts {
  f: number;
  /** pitch glides to this over `glide` seconds (default: the whole note) */
  f2?: number;
  glide?: number;
  wave?: OscillatorType;
  t?: number;
  dur: number;
  a?: number;
  r?: number;
  gain?: number;
  /** low-pass cutoff, sweeping to cutoff2 over the note */
  cutoff?: number;
  cutoff2?: number;
  q?: number;
  detune?: number;
  /** pitch wobble: [rate Hz, depth Hz] */
  lfo?: [number, number];
}
function tone(c: Ctx, out: AudioNode, o: ToneOpts) {
  const t = o.t ?? 0;
  const osc = c.createOscillator();
  osc.type = o.wave ?? "sine";
  osc.frequency.setValueAtTime(o.f, t);
  if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.glide ?? o.dur));
  if (o.detune) osc.detune.value = o.detune;
  if (o.lfo) {
    const l = c.createOscillator();
    l.frequency.value = o.lfo[0];
    const d = c.createGain();
    d.gain.value = o.lfo[1];
    l.connect(d).connect(osc.frequency);
    l.start(t);
    l.stop(t + o.dur);
  }
  let node: AudioNode = osc;
  if (o.cutoff) {
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = o.q ?? 1;
    lp.frequency.setValueAtTime(o.cutoff, t);
    if (o.cutoff2) lp.frequency.exponentialRampToValueAtTime(o.cutoff2, t + o.dur);
    node = osc.connect(lp);
  }
  node.connect(shape(c, t, o.dur, o.gain ?? 0.6, o.a, o.r)).connect(out);
  osc.start(t);
  osc.stop(t + o.dur + 0.01);
}

interface HitOpts {
  t?: number;
  dur: number;
  gain?: number;
  type?: BiquadFilterType;
  freq: number;
  freq2?: number;
  q?: number;
  a?: number;
  r?: number;
}
/** A burst of filtered noise. */
function hit(c: Ctx, out: AudioNode, o: HitOpts) {
  const t = o.t ?? 0;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, o.dur + 0.02);
  const f = c.createBiquadFilter();
  f.type = o.type ?? "bandpass";
  f.Q.value = o.q ?? 1;
  f.frequency.setValueAtTime(o.freq, t);
  if (o.freq2) f.frequency.exponentialRampToValueAtTime(o.freq2, t + o.dur);
  src
    .connect(f)
    .connect(shape(c, t, o.dur, o.gain ?? 0.6, o.a, o.r))
    .connect(out);
  src.start(t);
}

const chord = (c: Ctx, out: AudioNode, notes: number[], o: Omit<ToneOpts, "f">) => {
  for (const n of notes)
    tone(c, out, { ...o, f: m2f(n), gain: (o.gain ?? 0.6) / Math.sqrt(notes.length) });
};

/** Formant frequencies of the five vowels (a synthetic singer, not a recording). */
const VOWELS: Record<string, [number, number, number]> = {
  a: [730, 1090, 2440],
  e: [530, 1840, 2480],
  i: [270, 2290, 3010],
  o: [570, 840, 2410],
  u: [300, 870, 2240],
};
export interface SingOpts {
  t?: number;
  dur: number;
  f0: number;
  f0b?: number;
  /** vowels the mouth moves through, evenly spaced over the note */
  path: string[];
  gain?: number;
  breath?: number;
  a?: number;
  r?: number;
  wave?: OscillatorType;
  vib?: number;
}
export function sing(c: Ctx, out: AudioNode, o: SingOpts) {
  const t = o.t ?? 0;
  const env = shape(c, t, o.dur, o.gain ?? 0.7, o.a ?? 0.03, o.r ?? 0.1);
  env.connect(out);
  const pre = c.createGain();
  for (const cents of [-5, 6]) {
    const osc = c.createOscillator();
    osc.type = o.wave ?? "sawtooth";
    osc.detune.value = cents;
    osc.frequency.setValueAtTime(o.f0, t);
    if (o.f0b) osc.frequency.exponentialRampToValueAtTime(o.f0b, t + o.dur);
    const l = c.createOscillator();
    l.frequency.value = 5.5;
    const d = c.createGain();
    d.gain.value = o.f0 * (o.vib ?? 0.012);
    l.connect(d).connect(osc.frequency);
    l.start(t);
    l.stop(t + o.dur);
    osc.connect(pre);
    osc.start(t);
    osc.stop(t + o.dur + 0.01);
  }
  if (o.breath) {
    const n = c.createBufferSource();
    n.buffer = noiseBuffer(c, o.dur);
    const g = c.createGain();
    g.gain.value = o.breath;
    n.connect(g).connect(pre);
    n.start(t);
  }
  [1, 0.6, 0.35].forEach((level, band) => {
    const f = c.createBiquadFilter();
    f.type = "bandpass";
    f.Q.value = band === 0 ? 9 : 11;
    o.path.forEach((v, i) => {
      const at = t + (o.path.length > 1 ? (i / (o.path.length - 1)) * o.dur : 0);
      const hz = (VOWELS[v] ?? VOWELS["a"]!)[band]!;
      if (i === 0) f.frequency.setValueAtTime(hz, at);
      else f.frequency.linearRampToValueAtTime(hz, at);
    });
    const g = c.createGain();
    g.gain.value = level * 4;
    pre.connect(f).connect(g).connect(env);
  });
}

/* ---------------- drums and percussion ---------------- */

const kick =
  (f1: number, f2: number, dur: number, click = 0.4): Voice =>
  (c, out) => {
    tone(c, out, { f: f1, f2, glide: 0.12, dur, gain: 0.95 });
    hit(c, out, { type: "highpass", freq: 2000, dur: 0.02, gain: click });
  };
const snare =
  (body: number, bright: number, dur: number): Voice =>
  (c, out) => {
    tone(c, out, { f: body, f2: body * 0.8, wave: "triangle", dur: 0.12, gain: 0.5 });
    hit(c, out, { freq: bright, q: 0.8, dur, gain: 0.7 });
  };
const clap: Voice = (c, out) => {
  for (const t of [0, 0.012, 0.026]) hit(c, out, { t, freq: 1500, q: 1.5, dur: 0.03, gain: 0.5 });
  hit(c, out, { t: 0.05, freq: 1500, q: 1.5, dur: 0.25, gain: 0.8 });
};
const hat =
  (dur: number, hp = 7500): Voice =>
  (c, out) =>
    hit(c, out, { type: "highpass", freq: hp, dur, gain: 0.5 });
const drumTom =
  (f: number): Voice =>
  (c, out) =>
    tone(c, out, { f, f2: f * 0.45, glide: 0.25, dur: 0.4, gain: 0.85 });
const metal =
  (freqs: number[], dur: number, cutoff = 0): Voice =>
  (c, out) => {
    for (const f of freqs)
      tone(c, out, { f, wave: "square", dur, gain: 0.25, cutoff: cutoff || f * 4 });
  };

/* ---------------- loops: whole bars at 120 BPM (one 16th = 0.125 s) ---------------- */

const STEP = 0.125;
const steps = (pattern: string, fn: (t: number, ch: string, i: number) => void) => {
  [...pattern.replace(/\s/g, "")].forEach((ch, i) => {
    if (ch !== ".") fn(i * STEP, ch, i);
  });
};
const at =
  (v: Voice, t: number): Voice =>
  (c, out) => {
    const d = c.createDelay(8);
    d.delayTime.value = t;
    d.connect(out);
    v(c, d);
  };
const drumLoop =
  (k: string, s: string, h: string, o = ""): Voice =>
  (c, out) => {
    steps(k, (t) => at(kick(150, 45, 0.3), t)(c, out));
    steps(s, (t, ch) => at(ch === "c" ? clap : snare(190, 2800, 0.18), t)(c, out));
    steps(h, (t) => at(hat(0.04), t)(c, out));
    steps(o, (t) => at(hat(0.22, 7000), t)(c, out));
  };
/** A bass or lead line: letters are scale steps above the root (a = root, b = +1 semitone …). */
const line =
  (pattern: string, root: number, o: Omit<ToneOpts, "f" | "dur">, len = STEP * 0.9): Voice =>
  (c, out) =>
    steps(pattern, (t, ch) =>
      tone(c, out, { ...o, f: m2f(root + ch.charCodeAt(0) - 97), t, dur: len }),
    );
const chordLoop =
  (pattern: string, chords: number[][], o: Omit<ToneOpts, "f" | "dur">, len: number): Voice =>
  (c, out) =>
    steps(pattern, (t, ch) =>
      chord(c, out, chords[Number(ch)] ?? chords[0]!, { ...o, t, dur: len }),
    );

/* ---------------- the library ---------------- */

const CM7 = [60, 63, 67, 70];
const FM7 = [53, 60, 63, 68];
const S = (
  category: SampleCategory,
  name: string,
  seconds: number,
  voice: Voice,
  extra: Partial<LibrarySound> = {},
): LibrarySound => ({
  id: `${category}/${name}`.toLowerCase().replace(/[^a-z0-9/]+/g, "-"),
  name,
  category,
  seconds,
  voice,
  ...extra,
});
const C4 = { root: 60 };
const C2 = { root: 36 };
const C3 = { root: 48 };
const LOOP = { loop: true };

export const SAMPLE_LIBRARY: LibrarySound[] = [
  // Drums
  S("Drums", "Kick Deep", 0.5, kick(150, 42, 0.42)),
  S("Drums", "Kick Punchy", 0.3, kick(220, 60, 0.22, 0.6)),
  S("Drums", "Kick 808 Long", 1.2, kick(120, 38, 1.1, 0.2)),
  S("Drums", "Snare Tight", 0.25, snare(210, 3200, 0.14)),
  S("Drums", "Snare Fat", 0.45, snare(165, 2200, 0.32)),
  S("Drums", "Clap", 0.4, clap),
  S("Drums", "Closed Hat", 0.12, hat(0.05)),
  S("Drums", "Open Hat", 0.5, hat(0.4, 7000)),
  S("Drums", "Tom Low", 0.45, drumTom(140)),
  S("Drums", "Tom High", 0.4, drumTom(260)),
  S("Drums", "Crash", 1.6, (c, out) => {
    hit(c, out, { type: "highpass", freq: 5000, dur: 1.5, gain: 0.5 });
    hit(c, out, { freq: 9000, q: 0.5, dur: 0.6, gain: 0.3 });
  }),
  // Percussion
  S("Percussion", "Conga High", 0.3, (c, out) =>
    tone(c, out, { f: 400, f2: 330, dur: 0.25, gain: 0.8 }),
  ),
  S("Percussion", "Conga Low", 0.4, (c, out) =>
    tone(c, out, { f: 240, f2: 190, dur: 0.35, gain: 0.85 }),
  ),
  S("Percussion", "Bongo", 0.2, (c, out) =>
    tone(c, out, { f: 560, f2: 470, dur: 0.15, gain: 0.8 }),
  ),
  S("Percussion", "Cowbell", 0.4, metal([540, 800], 0.35)),
  S("Percussion", "Clave", 0.1, (c, out) => tone(c, out, { f: 2500, dur: 0.06, gain: 0.8 })),
  S("Percussion", "Rimshot", 0.12, (c, out) => {
    tone(c, out, { f: 1720, wave: "square", dur: 0.03, gain: 0.5 });
    hit(c, out, { type: "highpass", freq: 4000, dur: 0.015, gain: 0.3 });
  }),
  S("Percussion", "Shaker", 0.2, (c, out) =>
    hit(c, out, { freq: 5500, q: 2, dur: 0.14, a: 0.04, gain: 0.5 }),
  ),
  S("Percussion", "Tambourine", 0.35, (c, out) => {
    hit(c, out, { type: "highpass", freq: 8000, dur: 0.3, gain: 0.45 });
    metal([6100, 7300], 0.12)(c, out);
  }),
  S("Percussion", "Triangle", 1.2, metal([4200, 6300], 1.1, 16000)),
  // Bass (rendered at C2)
  S(
    "Bass",
    "Sub Bass",
    1.2,
    (c, out) => tone(c, out, { f: m2f(36), dur: 1.1, a: 0.01, r: 0.15, gain: 0.9 }),
    C2,
  ),
  S(
    "Bass",
    "Saw Bass",
    1,
    (c, out) =>
      tone(c, out, { f: m2f(36), wave: "sawtooth", dur: 0.9, cutoff: 1400, cutoff2: 300, r: 0.1 }),
    C2,
  ),
  S(
    "Bass",
    "Square Bass",
    1,
    (c, out) =>
      tone(c, out, {
        f: m2f(36),
        wave: "square",
        dur: 0.9,
        cutoff: 900,
        cutoff2: 250,
        r: 0.1,
        gain: 0.5,
      }),
    C2,
  ),
  S(
    "Bass",
    "Pluck Bass",
    0.5,
    (c, out) =>
      tone(c, out, { f: m2f(36), wave: "sawtooth", dur: 0.4, cutoff: 2500, cutoff2: 150, q: 4 }),
    C2,
  ),
  S(
    "Bass",
    "Reese Bass",
    1.5,
    (c, out) => {
      for (const d of [-14, 14])
        tone(c, out, {
          f: m2f(36),
          wave: "sawtooth",
          detune: d,
          dur: 1.4,
          a: 0.02,
          r: 0.2,
          cutoff: 700,
          gain: 0.45,
        });
    },
    C2,
  ),
  S(
    "Bass",
    "Acid Bass",
    0.6,
    (c, out) =>
      tone(c, out, {
        f: m2f(36),
        wave: "sawtooth",
        dur: 0.5,
        cutoff: 3200,
        cutoff2: 180,
        q: 14,
        gain: 0.45,
      }),
    C2,
  ),
  S(
    "Bass",
    "Rubber Bass",
    0.7,
    (c, out) =>
      tone(c, out, {
        f: m2f(36) * 1.06,
        f2: m2f(36),
        glide: 0.06,
        wave: "triangle",
        dur: 0.6,
        gain: 0.85,
      }),
    C2,
  ),
  S(
    "Bass",
    "808 Glide Bass",
    1.4,
    (c, out) => tone(c, out, { f: m2f(48), f2: m2f(36), glide: 0.25, dur: 1.3, r: 0.3, gain: 0.9 }),
    C2,
  ),
  // Keys (rendered at C4)
  S(
    "Keys",
    "Electric Piano",
    1.6,
    (c, out) => {
      tone(c, out, { f: m2f(60), dur: 1.5, gain: 0.6 });
      tone(c, out, { f: m2f(60) * 4, dur: 0.3, gain: 0.15 });
      tone(c, out, { f: m2f(60) * 2, wave: "triangle", dur: 0.9, gain: 0.2 });
    },
    C4,
  ),
  S(
    "Keys",
    "Organ",
    1.2,
    (c, out) => {
      for (const [h, g] of [
        [1, 0.5],
        [2, 0.3],
        [3, 0.2],
        [4, 0.12],
      ] as const)
        tone(c, out, { f: m2f(60) * h, dur: 1.1, a: 0.005, r: 0.05, gain: g });
    },
    C4,
  ),
  S(
    "Keys",
    "Bell",
    2.2,
    (c, out) => {
      for (const [h, g, d] of [
        [1, 0.5, 2],
        [2.76, 0.3, 1.4],
        [5.4, 0.2, 0.8],
        [8.9, 0.1, 0.4],
      ] as const)
        tone(c, out, { f: m2f(60) * h, dur: d, gain: g });
    },
    C4,
  ),
  S(
    "Keys",
    "Marimba",
    0.7,
    (c, out) => {
      tone(c, out, { f: m2f(60), dur: 0.6, gain: 0.7 });
      tone(c, out, { f: m2f(60) * 4, dur: 0.08, gain: 0.25 });
    },
    C4,
  ),
  S(
    "Keys",
    "Vibes",
    2,
    (c, out) => {
      tone(c, out, { f: m2f(60), dur: 1.9, gain: 0.6, lfo: [5, 1.5] });
      tone(c, out, { f: m2f(60) * 4, dur: 0.5, gain: 0.15 });
    },
    C4,
  ),
  S(
    "Keys",
    "Clav",
    0.6,
    (c, out) =>
      tone(c, out, {
        f: m2f(60),
        wave: "square",
        dur: 0.5,
        cutoff: 5000,
        cutoff2: 600,
        q: 5,
        gain: 0.5,
      }),
    C4,
  ),
  S(
    "Keys",
    "Music Box",
    1.4,
    (c, out) => {
      tone(c, out, { f: m2f(72), dur: 1.3, gain: 0.5 });
      tone(c, out, { f: m2f(72) * 3, dur: 0.4, gain: 0.2 });
    },
    { root: 72 },
  ),
  S(
    "Keys",
    "House Piano Chord",
    1.2,
    (c, out) => {
      chord(c, out, CM7, { wave: "triangle", dur: 1.1, gain: 0.8 });
      chord(
        c,
        out,
        CM7.map((n) => n + 12),
        { dur: 0.25, gain: 0.25 },
      );
    },
    C4,
  ),
  // Synth (rendered at C4)
  S(
    "Synth",
    "Saw Lead",
    1,
    (c, out) => {
      for (const d of [-8, 8])
        tone(c, out, {
          f: m2f(60),
          wave: "sawtooth",
          detune: d,
          dur: 0.9,
          a: 0.005,
          r: 0.1,
          cutoff: 4000,
          gain: 0.4,
        });
    },
    C4,
  ),
  S(
    "Synth",
    "Square Lead",
    1,
    (c, out) =>
      tone(c, out, {
        f: m2f(60),
        wave: "square",
        dur: 0.9,
        a: 0.005,
        r: 0.1,
        cutoff: 3000,
        gain: 0.45,
        lfo: [5.5, 3],
      }),
    C4,
  ),
  S(
    "Synth",
    "Pluck",
    0.5,
    (c, out) =>
      tone(c, out, { f: m2f(60), wave: "sawtooth", dur: 0.4, cutoff: 6000, cutoff2: 400, q: 3 }),
    C4,
  ),
  S(
    "Synth",
    "Super Saw Stab",
    0.7,
    (c, out) => {
      for (const d of [-22, -9, 0, 9, 22])
        tone(c, out, {
          f: m2f(60),
          wave: "sawtooth",
          detune: d,
          dur: 0.6,
          cutoff: 7000,
          cutoff2: 1200,
          gain: 0.25,
        });
    },
    C4,
  ),
  S(
    "Synth",
    "Brass Stab",
    0.6,
    (c, out) => {
      for (const d of [-6, 6])
        tone(c, out, {
          f: m2f(60),
          wave: "sawtooth",
          detune: d,
          dur: 0.5,
          a: 0.03,
          cutoff: 600,
          cutoff2: 2600,
          gain: 0.45,
        });
    },
    C4,
  ),
  S(
    "Synth",
    "Detroit Chord Stab",
    0.8,
    (c, out) =>
      chord(c, out, CM7, {
        wave: "sawtooth",
        dur: 0.7,
        cutoff: 3500,
        cutoff2: 500,
        q: 3,
        gain: 0.8,
      }),
    C4,
  ),
  S(
    "Synth",
    "Rave Stab",
    0.6,
    (c, out) => {
      for (const d of [-12, 12])
        chord(c, out, [60, 64, 67], {
          wave: "sawtooth",
          detune: d,
          dur: 0.5,
          cutoff: 5000,
          gain: 0.55,
        });
    },
    C4,
  ),
  S(
    "Synth",
    "Blip",
    0.15,
    (c, out) => tone(c, out, { f: m2f(84), wave: "square", dur: 0.1, gain: 0.4 }),
    { root: 84 },
  ),
  // Pads & Strings (rendered at C4)
  S(
    "Pads & Strings",
    "Warm Pad",
    3.5,
    (c, out) => {
      for (const d of [-10, 0, 10])
        tone(c, out, {
          f: m2f(60),
          wave: "sawtooth",
          detune: d,
          dur: 3.4,
          a: 0.6,
          r: 1,
          cutoff: 1200,
          gain: 0.3,
        });
    },
    C4,
  ),
  S(
    "Pads & Strings",
    "String Ensemble",
    3,
    (c, out) => {
      for (const d of [-16, -5, 5, 16])
        tone(c, out, {
          f: m2f(60),
          wave: "sawtooth",
          detune: d,
          dur: 2.9,
          a: 0.3,
          r: 0.8,
          cutoff: 3200,
          gain: 0.25,
          lfo: [5.2, 1.2],
        });
    },
    C4,
  ),
  S(
    "Pads & Strings",
    "Glass Pad",
    3.5,
    (c, out) => {
      tone(c, out, { f: m2f(60), wave: "triangle", dur: 3.4, a: 0.8, r: 1.2, gain: 0.5 });
      tone(c, out, { f: m2f(72), dur: 3.4, a: 1.2, r: 1.2, gain: 0.2, lfo: [0.4, 2] });
    },
    C4,
  ),
  S(
    "Pads & Strings",
    "Dark Drone",
    4,
    (c, out) => {
      for (const d of [-20, 20])
        tone(c, out, {
          f: m2f(36),
          wave: "sawtooth",
          detune: d,
          dur: 3.9,
          a: 1,
          r: 1.2,
          cutoff: 300,
          cutoff2: 700,
          q: 4,
          gain: 0.45,
        });
    },
    C2,
  ),
  S(
    "Pads & Strings",
    "Sweep Pad",
    4,
    (c, out) => {
      for (const d of [-9, 9])
        chord(c, out, [60, 67], {
          wave: "sawtooth",
          detune: d,
          dur: 3.9,
          a: 0.5,
          r: 1,
          cutoff: 300,
          cutoff2: 4000,
          q: 5,
          gain: 0.5,
        });
    },
    C4,
  ),
  S(
    "Pads & Strings",
    "Minor Chord Pad",
    3.5,
    (c, out) => {
      for (const d of [-8, 8])
        chord(c, out, [60, 63, 67], {
          wave: "sawtooth",
          detune: d,
          dur: 3.4,
          a: 0.6,
          r: 1,
          cutoff: 1800,
          gain: 0.5,
        });
    },
    C4,
  ),
  // Music loops: whole bars at 120 BPM
  S(
    "Music Loops",
    "House Drums · 120 BPM",
    2,
    drumLoop("x...x...x...x...", "....c.......c...", "..x...x...x...x.", ""),
    LOOP,
  ),
  S(
    "Music Loops",
    "Electro Drums · 120 BPM",
    2,
    drumLoop("x.....x...x.....", "....x.......x...", "x.x.x.x.x.x.x.x.", "..............x."),
    LOOP,
  ),
  S(
    "Music Loops",
    "Break Drums · 120 BPM",
    2,
    drumLoop("x.x.......x.....", "....x..x.x..x...", "x.x.x.x.x.x.x.x.", ""),
    LOOP,
  ),
  S(
    "Music Loops",
    "Techno Bass · 120 BPM",
    2,
    line("a.a.a.a.a.a.a.da", 36, { wave: "sawtooth", cutoff: 1800, cutoff2: 250, q: 5, gain: 0.6 }),
    LOOP,
  ),
  S(
    "Music Loops",
    "Electro Bass · 120 BPM",
    2,
    line("a..a..m.a..a.k.h", 36, { wave: "square", cutoff: 1200, cutoff2: 300, q: 3, gain: 0.5 }),
    LOOP,
  ),
  S(
    "Music Loops",
    "Arp Line · 120 BPM",
    2,
    line("adhmdhmphmdhmhda", 60, {
      wave: "sawtooth",
      cutoff: 4500,
      cutoff2: 700,
      q: 3,
      gain: 0.45,
    }),
    LOOP,
  ),
  S(
    "Music Loops",
    "House Chords · 120 BPM",
    4,
    chordLoop(
      "..0..0....0..0....1..1....1..1..",
      [CM7, FM7],
      { wave: "sawtooth", cutoff: 3500, cutoff2: 600, q: 2, gain: 0.7 },
      0.2,
    ),
    LOOP,
  ),
  S(
    "Music Loops",
    "Dub Chords · 120 BPM",
    4,
    (c, out) => {
      // each stab answered by two fading echoes, written into the loop so it still repeats cleanly
      for (const [dt, g] of [
        [0, 0.7],
        [0.375, 0.3],
        [0.75, 0.13],
      ] as const)
        at(
          chordLoop(
            "..0.......0.......1.......1.....",
            [CM7, FM7],
            { wave: "sawtooth", cutoff: 1800, cutoff2: 400, q: 4, gain: g },
            0.22,
          ),
          dt,
        )(c, out);
    },
    LOOP,
  ),
  // Voices: a synthetic singer (rendered at C3)
  S(
    "Voices",
    "Synth Voice · Ah",
    1.2,
    (c, out) => sing(c, out, { dur: 1.1, f0: m2f(48), path: ["a"] }),
    C3,
  ),
  S(
    "Voices",
    "Synth Voice · Oh",
    1.2,
    (c, out) => sing(c, out, { dur: 1.1, f0: m2f(48), path: ["o"] }),
    C3,
  ),
  S(
    "Voices",
    "Synth Voice · Ee",
    1.2,
    (c, out) => sing(c, out, { dur: 1.1, f0: m2f(48), path: ["i"] }),
    C3,
  ),
  S(
    "Voices",
    "Synth Voice · Oo",
    1.2,
    (c, out) => sing(c, out, { dur: 1.1, f0: m2f(48), path: ["u"] }),
    C3,
  ),
  S(
    "Voices",
    "Synth Voice · Hey",
    0.5,
    (c, out) => {
      hit(c, out, { type: "highpass", freq: 2500, dur: 0.06, gain: 0.15 });
      sing(c, out, { t: 0.04, dur: 0.4, f0: m2f(55), f0b: m2f(50), path: ["e", "i"], a: 0.01 });
    },
    C3,
  ),
  S(
    "Voices",
    "Synth Voice · Yeah",
    0.7,
    (c, out) =>
      sing(c, out, { dur: 0.6, f0: m2f(53), f0b: m2f(48), path: ["i", "e", "a"], a: 0.02 }),
    C3,
  ),
  S(
    "Voices",
    "Synth Voice · Whoa",
    0.9,
    (c, out) => sing(c, out, { dur: 0.8, f0: m2f(46), f0b: m2f(50), path: ["u", "o", "a"] }),
    C3,
  ),
  S(
    "Voices",
    "Synth Voice · Uh",
    0.3,
    (c, out) => sing(c, out, { dur: 0.22, f0: m2f(50), f0b: m2f(43), path: ["o", "a"], a: 0.005 }),
    C3,
  ),
  S(
    "Voices",
    "Synth Choir · Aah",
    3,
    (c, out) => {
      for (const n of [48, 55, 60, 64])
        sing(c, out, {
          dur: 2.9,
          f0: m2f(n),
          path: ["a", "o", "a"],
          a: 0.4,
          r: 0.8,
          gain: 0.3,
          breath: 0.02,
        });
    },
    C3,
  ),
  S(
    "Voices",
    "Robot Voice · Oh-Ee-Oh",
    1.2,
    (c, out) =>
      sing(c, out, {
        dur: 1.1,
        f0: m2f(41),
        path: ["o", "i", "o"],
        wave: "square",
        vib: 0,
        gain: 0.6,
      }),
    { root: 41 },
  ),
  S("Voices", "Whisper Breath", 1, (c, out) => {
    for (const hz of VOWELS["a"]!)
      hit(c, out, { freq: hz, q: 6, dur: 0.9, a: 0.2, r: 0.5, gain: 0.6 });
  }),
  // FX
  S("FX", "Riser", 4, (c, out) => {
    hit(c, out, { freq: 300, freq2: 9000, q: 3, dur: 3.9, a: 3.6, r: 0.2, gain: 0.7 });
    tone(c, out, {
      f: 110,
      f2: 880,
      wave: "sawtooth",
      dur: 3.9,
      a: 3.5,
      r: 0.2,
      cutoff: 3000,
      gain: 0.3,
    });
  }),
  S("FX", "Downlifter", 3, (c, out) => {
    hit(c, out, { freq: 9000, freq2: 200, q: 3, dur: 2.9, gain: 0.7 });
    tone(c, out, { f: 660, f2: 55, wave: "sawtooth", dur: 2.9, cutoff: 2500, gain: 0.25 });
  }),
  S("FX", "Impact", 2, (c, out) => {
    tone(c, out, { f: 90, f2: 30, glide: 0.5, dur: 1.9, gain: 0.95 });
    hit(c, out, { type: "lowpass", freq: 4000, freq2: 200, dur: 1.5, gain: 0.5 });
  }),
  S("FX", "Laser Zap", 0.4, (c, out) =>
    tone(c, out, { f: 3000, f2: 150, dur: 0.35, wave: "square", gain: 0.4 }),
  ),
  S("FX", "Noise Sweep", 2, (c, out) =>
    hit(c, out, { freq: 400, freq2: 8000, q: 2, dur: 1.9, a: 0.9, r: 1, gain: 0.7 }),
  ),
  S("FX", "Reverse Cymbal", 1.5, (c, out) =>
    hit(c, out, { type: "highpass", freq: 5000, dur: 1.45, a: 1.4, r: 0.05, gain: 0.6 }),
  ),
  S("FX", "Sub Drop", 1.6, (c, out) => tone(c, out, { f: 120, f2: 28, dur: 1.5, gain: 0.95 })),
  S("FX", "Tape Stop", 1.3, (c, out) => {
    for (const n of [48, 55, 60])
      tone(c, out, {
        f: m2f(n),
        f2: m2f(n) * 0.08,
        wave: "sawtooth",
        dur: 1.2,
        cutoff: 3000,
        cutoff2: 200,
        gain: 0.3,
      });
  }),
  // Club: the sounds DJs drop over a mix
  S("Club", "Air Horn", 1, (c, out) => {
    for (const d of [-10, 10])
      chord(c, out, [67, 71, 74], {
        wave: "sawtooth",
        detune: d,
        dur: 0.9,
        a: 0.02,
        r: 0.15,
        cutoff: 2600,
        q: 2,
        gain: 0.55,
        f2: m2f(66),
      });
  }),
  S("Club", "Air Horn Triple", 1.3, (c, out) => {
    for (const [t, dur] of [
      [0, 0.16],
      [0.2, 0.16],
      [0.4, 0.8],
    ] as const)
      for (const d of [-10, 10])
        chord(c, out, [67, 71, 74], {
          wave: "sawtooth",
          detune: d,
          t,
          dur,
          a: 0.01,
          r: 0.06,
          cutoff: 2600,
          q: 2,
          gain: 0.55,
        });
  }),
  S("Club", "Siren", 3, (c, out) =>
    tone(c, out, {
      f: 900,
      wave: "triangle",
      dur: 2.9,
      a: 0.05,
      r: 0.3,
      lfo: [1.3, 320],
      gain: 0.5,
    }),
  ),
  S("Club", "Dub Siren", 2, (c, out) =>
    tone(c, out, {
      f: 1000,
      f2: 700,
      wave: "square",
      dur: 1.9,
      a: 0.01,
      r: 0.4,
      lfo: [8, 260],
      cutoff: 2400,
      gain: 0.4,
    }),
  ),
  S("Club", "Rewind", 1.2, (c, out) => {
    tone(c, out, {
      f: 180,
      f2: 2200,
      wave: "sawtooth",
      dur: 1.1,
      a: 0.02,
      r: 0.1,
      cutoff: 3500,
      lfo: [16, 60],
      gain: 0.35,
    });
    hit(c, out, { freq: 600, freq2: 5000, q: 4, dur: 1.1, a: 0.02, r: 0.1, gain: 0.5 });
  }),
  S("Club", "Crowd Cheer (synthetic)", 3, (c, out) => {
    for (const [hz, q] of [
      [900, 0.7],
      [1700, 1],
      [2800, 1.4],
    ] as const)
      hit(c, out, { freq: hz, freq2: hz * 1.25, q, dur: 2.9, a: 0.7, r: 1.6, gain: 0.5 });
  }),
  S("Club", "Snare Roll Build", 4, (c, out) => {
    let t = 0;
    let gap = 0.5;
    while (t < 3.95) {
      at(snare(190 + t * 25, 2600 + t * 500, 0.1), t)(c, out);
      t += gap;
      if (t >= 2) gap = 0.125;
      else if (t >= 1) gap = 0.25;
      if (t >= 3) gap = 0.0625;
    }
  }),
  S("Club", "Scratch", 0.4, (c, out) => {
    hit(c, out, { freq: 500, freq2: 3500, q: 5, dur: 0.1, gain: 0.8 });
    hit(c, out, { t: 0.13, freq: 3500, freq2: 450, q: 5, dur: 0.16, gain: 0.8 });
  }),
  S("Club", "Big Boom", 2.5, (c, out) => {
    tone(c, out, { f: 70, f2: 26, glide: 0.8, dur: 2.4, gain: 0.95 });
    hit(c, out, { type: "lowpass", freq: 6000, freq2: 150, dur: 1.2, gain: 0.6 });
    clap(c, out);
  }),
  S("Club", "Noise Riser", 4, (c, out) =>
    hit(c, out, { type: "highpass", freq: 200, freq2: 7000, dur: 3.95, a: 3.8, r: 0.1, gain: 0.7 }),
  ),
  S("Club", "Hey Shout (synthetic)", 0.5, (c, out) => {
    hit(c, out, { type: "highpass", freq: 2500, dur: 0.06, gain: 0.2 });
    for (const n of [50, 55, 57])
      sing(c, out, {
        t: 0.03,
        dur: 0.42,
        f0: m2f(n),
        f0b: m2f(n - 3),
        path: ["e", "i"],
        a: 0.01,
        gain: 0.4,
      });
  }),
  S("Club", "Laser Burst", 0.8, (c, out) => {
    for (const t of [0, 0.15, 0.3, 0.45])
      tone(c, out, { t, f: 2600, f2: 240, dur: 0.14, wave: "square", gain: 0.35 });
  }),
];

export const soundById = (id: string) => SAMPLE_LIBRARY.find((s) => s.id === id);
export const soundsIn = (category: SampleCategory) =>
  SAMPLE_LIBRARY.filter((s) => s.category === category);

/** Scales a rendered sound so its loudest point sits at `target`, keeping the library even. */
export function normalizePeak(data: Float32Array, target = 0.9): number {
  let peak = 0;
  for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]!));
  if (peak > 0.0001) {
    const k = target / peak;
    for (let i = 0; i < data.length; i++) data[i]! *= k;
  }
  return peak;
}

const cache = new Map<string, Promise<Blob>>();

/** Renders one library sound to a WAV blob (cached for the session). */
export function renderLibrarySound(id: string): Promise<Blob> {
  const sound = soundById(id);
  if (!sound) return Promise.reject(new Error("That sound is not in the library."));
  let job = cache.get(id);
  if (!job) {
    job = (async () => {
      seed = 1 + [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
      const c = new OfflineAudioContext(1, Math.ceil(SR * sound.seconds), SR);
      sound.voice(c, c.destination);
      const mono = (await c.startRendering()).getChannelData(0);
      normalizePeak(mono);
      const cap: Capture = { left: mono, right: mono, sampleRate: SR };
      return encodeWav(cap);
    })();
    cache.set(id, job);
    job.catch(() => cache.delete(id));
  }
  return job;
}

/** A File for the loaders that take one (named after the sound). */
export async function librarySoundFile(id: string): Promise<File> {
  const sound = soundById(id);
  const blob = await renderLibrarySound(id);
  return new File([blob], `${sound?.name ?? "Sound"}.wav`, { type: "audio/wav" });
}
