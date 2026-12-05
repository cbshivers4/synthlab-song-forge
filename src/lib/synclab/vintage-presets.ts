/**
 * Sounds in the style of classic hardware synths (Moog, Korg, ARP Odyssey, Arturia, Oberheim,
 * Prophet, Juno) for Sync 4, Poly Synth and Acid Bass. They are built from this app's own
 * oscillators and filters, following how each instrument is laid out (ladder low-pass and three
 * oscillators, high-pass into a screaming low-pass, sync and ring mod, drive and band-pass…);
 * nothing here is a recording of, or code from, those instruments.
 */
import { POLY_CATEGORY_PREFIX, applyVoice } from "./preset-library";
import type { StandardCategory, VoiceCfg } from "./preset-library";
import type { SynthPatch } from "./types";

export const VINTAGE_STYLES = [
  "Moog",
  "Korg",
  "ARP Odyssey",
  "Arturia",
  "Oberheim",
  "Prophet",
  "Juno",
] as const;
const STYLE_RE = new RegExp(`\\b(${VINTAGE_STYLES.join("|")}) Style\\b`);

/** "Moog Style" for a preset named after a classic synth, so the browser can list them together. */
export function vintageStyle(name: string): string | undefined {
  const m = STYLE_RE.exec(name);
  return m ? `${m[1]} Style` : undefined;
}

/** Extras the standard voice description has no slot for. */
type Extra = {
  /** second filter in series: [type, cutoff, resonance] */
  f2?: [BiquadFilterType, number, number];
  /** oscillator 2 hard-synced to oscillator 1 */
  sync?: boolean;
  /** oscillator 2 ring-modulated with oscillator 1 */
  ring?: boolean;
  /** oscillator 1 frequency-modulates oscillator 2 */
  fm?: number;
  /** pulse width for pulse oscillators */
  pw?: number;
};
type Entry = [name: string, category: StandardCategory, voice: VoiceCfg, extra?: Extra];
type Def = { name: string; category: string; mutate: (p: SynthPatch) => void };

function applyExtra(p: SynthPatch, x: Extra | undefined) {
  p.filter2 = x?.f2
    ? { on: true, type: x.f2[0], cutoff: x.f2[1], resonance: x.f2[2], routing: "series" }
    : { on: false, type: "highpass", cutoff: 200, resonance: 1, routing: "series" };
  const o1 = p.oscillators[0];
  const o2 = p.oscillators[1];
  if (o1) p.oscillators[0] = { ...o1, fm: x?.fm ?? 0 };
  if (o2) p.oscillators[1] = { ...o2, sync: !!x?.sync, ring: !!x?.ring };
  if (x?.pw !== undefined)
    p.oscillators = p.oscillators.map((o) =>
      o.wave === "pulse" ? { ...o, pulseWidth: x.pw as number } : o,
    );
}

const defs = (entries: Entry[], namePrefix: string, categoryPrefix: string): Def[] =>
  entries.map(([name, category, voice, extra]) => ({
    name: namePrefix + name,
    category: categoryPrefix + category,
    mutate: (p: SynthPatch) => {
      applyVoice(p, voice);
      applyExtra(p, extra);
    },
  }));

// ---------------- Sync 4 ----------------
const SPEC4: Entry[] = [
  // Moog: three oscillators into a driven low-pass, mono with glide
  [
    "Moog Style Fat Bass",
    "Bass",
    {
      o: [
        ["sawtooth", -1],
        ["sawtooth", -1, 0, 7, 0.6],
        ["square", -2, 0, 0, 0.5],
      ],
      c: 420,
      q: 4,
      dr: 0.35,
      a: [0.002, 0.3, 0.6, 0.12],
      f: [0.001, 0.22, 0.1, 0.12, 1600],
      m: "mono",
      g: 0.03,
      an: 0.2,
    },
  ],
  [
    "Moog Style Pedal Bass",
    "Bass",
    {
      o: [
        ["sawtooth", -2],
        ["sawtooth", -2, 0, -9, 0.7],
      ],
      c: 300,
      q: 2,
      dr: 0.3,
      a: [0.01, 0.5, 0.9, 0.3],
      f: [0.01, 0.5, 0.4, 0.3, 500],
      m: "legato",
      g: 0.06,
      an: 0.2,
    },
  ],
  [
    "Moog Style Sub Growl Bass",
    "Bass",
    {
      o: [
        ["square", -1],
        ["sawtooth", -2, 0, 4, 0.7],
      ],
      c: 250,
      q: 9,
      dr: 0.5,
      a: [0.002, 0.4, 0.5, 0.1],
      f: [0.001, 0.35, 0, 0.1, 2400],
      m: "mono",
      an: 0.2,
    },
  ],
  [
    "Moog Style Solo Lead",
    "Lead",
    {
      o: [["sawtooth"], ["sawtooth", 0, 0, 5, 0.6], ["square", -1, 0, 0, 0.3]],
      c: 1800,
      q: 3,
      dr: 0.25,
      a: [0.005, 0.2, 0.8, 0.2],
      f: [0.01, 0.4, 0.5, 0.2, 1800],
      l: ["pitch", 5.5, "sine", 0.04],
      m: "legato",
      g: 0.08,
      an: 0.2,
      fx: { delay: 0.22 },
    },
  ],
  [
    "Moog Style Whistle Lead",
    "Lead",
    {
      o: [
        ["triangle", 1],
        ["sine", 1, 0, 3, 0.4],
      ],
      c: 3000,
      q: 2,
      a: [0.02, 0.1, 0.9, 0.25],
      l: ["pitch", 6, "sine", 0.06],
      m: "legato",
      g: 0.16,
      fx: { delay: 0.2, reverb: 0.25 },
    },
  ],
  [
    "Moog Style Ladder Brass",
    "Brass",
    {
      o: [["sawtooth"], ["sawtooth", 0, 0, 6, 0.6]],
      c: 700,
      q: 2,
      dr: 0.2,
      a: [0.04, 0.2, 0.85, 0.2],
      f: [0.06, 0.3, 0.6, 0.25, 2600],
      an: 0.2,
    },
  ],
  [
    "Moog Style Resonant Sweep",
    "Synth",
    {
      o: [["sawtooth"], ["sawtooth", 0, 0, 9, 0.6], ["sawtooth", -1, 0, -7, 0.5]],
      c: 300,
      q: 12,
      dr: 0.3,
      a: [0.2, 0.5, 0.9, 0.8],
      f: [1.5, 1.2, 0.3, 1, 4200],
      an: 0.25,
      fx: { reverb: 0.25 },
    },
  ],
  [
    "Moog Style Pluck Sequence",
    "Sequence",
    {
      o: [["sawtooth"], ["square", -1, 0, 0, 0.5]],
      c: 500,
      q: 7,
      dr: 0.3,
      a: [0.002, 0.16, 0, 0.1],
      f: [0.001, 0.14, 0, 0.1, 3000],
      arp: [2, "up", 1, 0.4],
      fx: { delay: 0.25, delayFeedback: 0.35 },
    },
  ],
  // Korg: high-pass into a screaming low-pass (semi-modular mono), and chorus-ensemble polys
  [
    "Korg Style Screaming Lead",
    "Lead",
    {
      o: [["sawtooth"], ["pulse", 0, 0, 6, 0.5]],
      c: 1400,
      q: 16,
      dr: 0.5,
      a: [0.004, 0.2, 0.8, 0.15],
      f: [0.005, 0.3, 0.4, 0.15, 2600],
      m: "legato",
      g: 0.05,
      fx: { delay: 0.2 },
    },
    { f2: ["highpass", 300, 6] },
  ],
  [
    "Korg Style Dual Filter Bass",
    "Bass",
    {
      o: [
        ["sawtooth", -1],
        ["square", -2, 0, 0, 0.6],
      ],
      c: 380,
      q: 13,
      dr: 0.4,
      a: [0.002, 0.25, 0.5, 0.1],
      f: [0.001, 0.16, 0, 0.1, 2200],
      m: "mono",
    },
    { f2: ["highpass", 70, 5] },
  ],
  [
    "Korg Style Patch Zap",
    "Percussive",
    {
      o: [["sine"]],
      c: 200,
      q: 18,
      a: [0.001, 0.12, 0, 0.08],
      f: [0.001, 0.08, 0, 0.05, 6000],
      fx: { delay: 0.15 },
    },
    { f2: ["highpass", 180, 8] },
  ],
  [
    "Korg Style Ensemble Pad",
    "Pad",
    {
      o: [["sawtooth"], ["square", -1, 0, 0, 0.4]],
      c: 1400,
      q: 2,
      a: [0.5, 0.6, 0.8, 1.2],
      u: [2, 10, 0.7],
      fx: { chorus: 0.7, reverb: 0.3 },
    },
  ],
  [
    "Korg Style Six Voice Brass",
    "Brass",
    {
      o: [["sawtooth"], ["square", -1, 0, 0, 0.3]],
      c: 800,
      q: 3,
      a: [0.03, 0.2, 0.8, 0.2],
      f: [0.05, 0.25, 0.55, 0.2, 2400],
      fx: { chorus: 0.35 },
    },
  ],
  [
    "Korg Style String Machine",
    "Strings",
    {
      o: [["sawtooth"], ["sawtooth", 1, 0, 5, 0.4]],
      c: 3200,
      a: [0.3, 0.4, 0.9, 0.9],
      an: 0.2,
      fx: { chorus: 0.8, reverb: 0.25 },
    },
    { f2: ["highpass", 250, 1] },
  ],
  [
    "Korg Style Stacked Fifths",
    "Synth",
    {
      o: [["sawtooth"], ["sawtooth", 0, 7, 4, 0.55], ["square", -1, 0, 0, 0.4]],
      c: 1900,
      q: 4,
      a: [0.004, 0.3, 0.6, 0.25],
      f: [0.005, 0.3, 0.3, 0.2, 1500],
      fx: { chorus: 0.2, delay: 0.15 },
    },
  ],
  [
    "Korg Style Transistor Organ",
    "Organ",
    {
      o: [["sine"], ["sine", 1, 0, 0, 0.5], ["sine", 1, 7, 0, 0.3]],
      c: 5000,
      a: [0.004, 0.05, 1, 0.06],
      l: ["pitch", 6, "sine", 0.02],
      fx: { chorus: 0.4 },
    },
  ],
  // ARP Odyssey: two oscillators with sync and ring mod, thin and sharp, high-pass after the filter
  [
    "ARP Odyssey Style Sync Lead",
    "Lead",
    {
      o: [["sawtooth"], ["sawtooth", 1, 7, 0, 0.7]],
      c: 2600,
      q: 5,
      a: [0.003, 0.2, 0.8, 0.15],
      f: [0.01, 0.5, 0.4, 0.2, 2200],
      m: "legato",
      g: 0.05,
      fx: { delay: 0.2 },
    },
    { sync: true, f2: ["highpass", 120, 1] },
  ],
  [
    "ARP Odyssey Style Ring Mod Bell",
    "Percussive",
    {
      o: [["square"], ["sine", 1, 7, 0, 0.7]],
      c: 4200,
      a: [0.001, 0.9, 0, 0.7],
      fx: { reverb: 0.3 },
    },
    { ring: true },
  ],
  [
    "ARP Odyssey Style Duo Bass",
    "Bass",
    {
      o: [
        ["sawtooth", -1],
        ["square", -1, 0, -6, 0.6],
      ],
      c: 600,
      q: 8,
      dr: 0.15,
      a: [0.002, 0.2, 0.4, 0.08],
      f: [0.001, 0.15, 0, 0.08, 2000],
      m: "mono",
    },
    { f2: ["highpass", 60, 1] },
  ],
  [
    "ARP Odyssey Style Stepped Filter",
    "FX",
    {
      o: [["square"]],
      c: 900,
      q: 14,
      a: [0.01, 0.3, 0.9, 0.3],
      l: ["filter", 7, "square", 0.6],
      fx: { delay: 0.3, delayFeedback: 0.4 },
    },
  ],
  [
    "ARP Odyssey Style Funk Lead",
    "Lead",
    {
      o: [["pulse"]],
      c: 2200,
      q: 9,
      a: [0.002, 0.15, 0.7, 0.1],
      f: [0.001, 0.12, 0.3, 0.1, 2600],
      l: ["pitch", 5, "sine", 0.03],
      m: "mono",
      g: 0.02,
    },
    { pw: 0.3 },
  ],
  [
    "ARP Odyssey Style Noise Sweep",
    "FX",
    {
      o: [["sawtooth", 0, 0, 0, 0.2]],
      n: 0.7,
      ft: "bandpass",
      c: 600,
      q: 10,
      a: [0.3, 1, 0.6, 1.2],
      f: [1.2, 1.5, 0.2, 1, 5000],
      fx: { reverb: 0.35 },
    },
  ],
  [
    "ARP Odyssey Style Phaser Pad",
    "Pad",
    {
      o: [["pulse"], ["pulse", 0, 0, 9, 0.6]],
      c: 1800,
      q: 2,
      a: [0.6, 0.5, 0.8, 1.1],
      fx: { phaser: 0.5, reverb: 0.3 },
    },
    { pw: 0.35, f2: ["highpass", 150, 1] },
  ],
  [
    "ARP Odyssey Style Wow Clav",
    "Keyboard",
    {
      o: [["pulse"], ["sawtooth", 1, 0, 0, 0.3]],
      c: 900,
      q: 10,
      a: [0.001, 0.3, 0.2, 0.12],
      f: [0.001, 0.18, 0.1, 0.1, 3500],
    },
    { pw: 0.2 },
  ],
  // Arturia (Brute family): heavy drive, band-pass/notch filter modes, stacked saws, folded triangle
  [
    "Arturia Style Brute Bass",
    "Bass",
    {
      o: [
        ["sawtooth", -1],
        ["square", -2, 0, 0, 0.6],
        ["triangle", -1, 0, 0, 0.4],
      ],
      c: 500,
      q: 6,
      dr: 0.7,
      a: [0.002, 0.25, 0.6, 0.1],
      f: [0.001, 0.2, 0.1, 0.1, 1800],
      m: "mono",
      fx: { distortion: 0.2 },
    },
  ],
  [
    "Arturia Style Stacked Saw Lead",
    "Lead",
    {
      o: [["sawtooth"]],
      c: 5200,
      q: 2,
      a: [0.005, 0.2, 0.85, 0.3],
      u: [7, 28, 0.9],
      fx: { delay: 0.25, reverb: 0.2 },
    },
  ],
  [
    "Arturia Style Metal Triangle",
    "Synth",
    {
      o: [["triangle"], ["triangle", 1, 0, 0, 0.6]],
      c: 3800,
      q: 3,
      dr: 0.6,
      a: [0.003, 0.4, 0.5, 0.3],
      f: [0.002, 0.3, 0.2, 0.3, 2000],
      fx: { saturation: 0.4 },
    },
    { fm: 0.5 },
  ],
  [
    "Arturia Style Bandpass Pluck",
    "Percussive",
    {
      o: [["sawtooth"], ["square", 0, 0, 5, 0.5]],
      ft: "bandpass",
      c: 900,
      q: 9,
      a: [0.001, 0.2, 0, 0.15],
      f: [0.001, 0.16, 0, 0.1, 3200],
      fx: { delay: 0.2 },
    },
  ],
  [
    "Arturia Style Brute Acid Sequence",
    "Sequence",
    {
      o: [["sawtooth", -1]],
      c: 320,
      q: 15,
      dr: 0.6,
      a: [0.002, 0.2, 0.3, 0.08],
      f: [0.001, 0.16, 0, 0.1, 3000],
      arp: [2, "updown", 2, 0.5],
      m: "mono",
      fx: { delay: 0.2 },
    },
  ],
  [
    "Arturia Style Analog Dream Pad",
    "Pad",
    {
      o: [["sawtooth"], ["pulse", 0, 0, 11, 0.5], ["triangle", 1, 0, 0, 0.3]],
      c: 1500,
      q: 3,
      a: [0.9, 0.8, 0.8, 1.8],
      l: ["filter", 0.25, "triangle", 0.35],
      fx: { chorus: 0.4, reverb: 0.45, delay: 0.2 },
    },
  ],
  [
    "Arturia Style Notch Keys",
    "Keyboard",
    {
      o: [["sawtooth"], ["square", 0, 0, 4, 0.5]],
      ft: "notch",
      c: 1200,
      q: 4,
      a: [0.004, 0.5, 0.5, 0.3],
      l: ["filter", 0.5, "sine", 0.3],
      fx: { chorus: 0.3 },
    },
  ],
  [
    "Arturia Style Brute Brass",
    "Brass",
    {
      o: [["sawtooth"], ["pulse", 0, 0, 4, 0.5]],
      c: 650,
      q: 3,
      dr: 0.5,
      a: [0.05, 0.2, 0.8, 0.2],
      f: [0.07, 0.3, 0.6, 0.2, 2800],
    },
  ],
  // Oberheim, Prophet, Juno
  [
    "Oberheim Style Fat Brass",
    "Brass",
    {
      o: [["sawtooth"], ["sawtooth", 0, 0, 12, 0.7]],
      c: 900,
      q: 2,
      a: [0.03, 0.3, 0.8, 0.3],
      f: [0.08, 0.4, 0.5, 0.3, 3000],
      u: [4, 18, 0.8],
      an: 0.25,
    },
  ],
  [
    "Oberheim Style Wide Pad",
    "Pad",
    {
      o: [["sawtooth"], ["pulse", 0, 0, 8, 0.6]],
      c: 2200,
      q: 4,
      a: [0.7, 0.6, 0.8, 1.4],
      u: [2, 16, 1],
      an: 0.25,
      fx: { reverb: 0.3 },
    },
    { f2: ["highpass", 90, 2] },
  ],
  [
    "Oberheim Style Unison Lead",
    "Lead",
    {
      o: [["sawtooth"], ["sawtooth", 0, 0, -8, 0.7]],
      c: 2800,
      q: 5,
      a: [0.004, 0.2, 0.8, 0.2],
      f: [0.005, 0.3, 0.5, 0.2, 1400],
      u: [6, 22, 0.6],
      m: "legato",
      g: 0.06,
      fx: { delay: 0.2 },
    },
  ],
  [
    "Prophet Style Sync Lead",
    "Lead",
    {
      o: [["sawtooth"], ["sawtooth", 1, 4, 0, 0.8]],
      c: 3400,
      q: 4,
      a: [0.003, 0.25, 0.75, 0.2],
      f: [0.002, 0.7, 0.3, 0.3, 2400],
      m: "legato",
      g: 0.04,
      fx: { delay: 0.18, reverb: 0.15 },
    },
    { sync: true },
  ],
  [
    "Prophet Style Poly Brass",
    "Brass",
    {
      o: [["sawtooth"], ["sawtooth", 0, 0, 5, 0.65]],
      c: 1000,
      q: 2,
      a: [0.02, 0.25, 0.75, 0.25],
      f: [0.04, 0.35, 0.5, 0.25, 3200],
      an: 0.2,
    },
  ],
  [
    "Prophet Style Soft Pad",
    "Pad",
    {
      o: [["sawtooth"], ["pulse", 0, 0, 7, 0.55]],
      c: 1100,
      q: 3,
      a: [0.8, 0.7, 0.75, 1.6],
      f: [1, 1, 0.6, 1.2, 900],
      an: 0.25,
      fx: { reverb: 0.35 },
    },
    { pw: 0.4 },
  ],
  [
    "Juno Style Chorus Pad",
    "Pad",
    {
      o: [["pulse"], ["square", -1, 0, 0, 0.35]],
      c: 1700,
      q: 2,
      a: [0.45, 0.5, 0.8, 1.3],
      fx: { chorus: 0.85, reverb: 0.25 },
    },
    { pw: 0.42, f2: ["highpass", 110, 1] },
  ],
  [
    "Juno Style Sub Bass",
    "Bass",
    {
      o: [
        ["sawtooth", -1],
        ["square", -2, 0, 0, 0.7],
      ],
      c: 550,
      q: 3,
      a: [0.002, 0.3, 0.5, 0.12],
      f: [0.001, 0.2, 0.1, 0.12, 1200],
      fx: { chorus: 0.3 },
    },
  ],
  [
    "Juno Style Pluck Keys",
    "Keyboard",
    {
      o: [["sawtooth"], ["square", -1, 0, 0, 0.25]],
      c: 800,
      q: 4,
      a: [0.002, 0.4, 0.15, 0.25],
      f: [0.001, 0.25, 0.1, 0.2, 2600],
      fx: { chorus: 0.6, reverb: 0.2 },
    },
  ],
];

// ---------------- Poly Synth: chord-friendly voices ----------------
const POLY: Entry[] = [
  [
    "Moog Style Poly Strings",
    "Strings",
    {
      o: [["sawtooth"], ["sawtooth", 0, 0, 10, 0.6], ["sawtooth", 1, 0, -6, 0.3]],
      c: 2000,
      q: 2,
      dr: 0.2,
      a: [0.35, 0.5, 0.85, 1],
      an: 0.25,
      fx: { chorus: 0.35, reverb: 0.3 },
    },
  ],
  [
    "Moog Style Warm Pad",
    "Pad",
    {
      o: [["sawtooth"], ["triangle", -1, 0, 5, 0.6]],
      c: 900,
      q: 3,
      dr: 0.25,
      a: [0.7, 0.8, 0.8, 1.5],
      f: [0.9, 1, 0.6, 1.2, 1100],
      an: 0.25,
      fx: { reverb: 0.35 },
    },
  ],
  [
    "Moog Style Ladder Brass",
    "Brass",
    {
      o: [["sawtooth"], ["sawtooth", 0, 0, 7, 0.6], ["square", -1, 0, 0, 0.25]],
      c: 650,
      q: 2,
      dr: 0.25,
      a: [0.04, 0.25, 0.8, 0.22],
      f: [0.07, 0.3, 0.55, 0.25, 2800],
      an: 0.2,
    },
  ],
  [
    "Moog Style Chord Bass",
    "Bass",
    {
      o: [
        ["sawtooth", -1],
        ["square", -1, 0, 6, 0.5],
      ],
      c: 480,
      q: 5,
      dr: 0.35,
      a: [0.003, 0.3, 0.55, 0.14],
      f: [0.001, 0.2, 0.1, 0.12, 1500],
      an: 0.2,
    },
  ],
  [
    "Moog Style Electric Keys",
    "Keyboard",
    {
      o: [["triangle"], ["sawtooth", 0, 0, 4, 0.3]],
      c: 1300,
      q: 3,
      dr: 0.2,
      a: [0.003, 0.6, 0.3, 0.3],
      f: [0.001, 0.3, 0.1, 0.25, 2000],
      fx: { chorus: 0.2 },
    },
  ],
  [
    "Moog Style Filter Arp",
    "Arpeggio",
    {
      o: [["sawtooth"], ["square", -1, 0, 0, 0.4]],
      c: 600,
      q: 8,
      dr: 0.3,
      a: [0.002, 0.18, 0.1, 0.12],
      f: [0.001, 0.15, 0, 0.1, 2800],
      arp: [2, "up", 2, 0.45],
      fx: { delay: 0.3, delayFeedback: 0.4 },
    },
  ],
  [
    "Korg Style Ensemble Strings",
    "Strings",
    {
      o: [["sawtooth"], ["sawtooth", 1, 0, 6, 0.45]],
      c: 3600,
      a: [0.28, 0.4, 0.9, 0.85],
      an: 0.2,
      fx: { chorus: 0.85, reverb: 0.3 },
    },
    { f2: ["highpass", 220, 1] },
  ],
  [
    "Korg Style Six Voice Pad",
    "Pad",
    {
      o: [["pulse"], ["square", -1, 0, 0, 0.45]],
      c: 1300,
      q: 2,
      a: [0.55, 0.6, 0.8, 1.3],
      u: [2, 9, 0.8],
      fx: { chorus: 0.75, reverb: 0.3 },
    },
    { pw: 0.38 },
  ],
  [
    "Korg Style Soft Brass",
    "Brass",
    {
      o: [["sawtooth"], ["square", -1, 0, 0, 0.3]],
      c: 750,
      q: 3,
      a: [0.05, 0.25, 0.75, 0.25],
      f: [0.08, 0.3, 0.5, 0.25, 2200],
      fx: { chorus: 0.4 },
    },
  ],
  [
    "Korg Style Combo Organ",
    "Organ",
    {
      o: [["square"], ["sine", 1, 0, 0, 0.5], ["sine", 2, 0, 0, 0.25]],
      c: 4200,
      a: [0.004, 0.05, 1, 0.06],
      l: ["pitch", 6.5, "sine", 0.025],
      fx: { chorus: 0.35 },
    },
  ],
  [
    "Korg Style Digital Keys",
    "Keyboard",
    {
      o: [["sine"], ["triangle", 1, 0, 3, 0.35]],
      c: 5200,
      a: [0.002, 0.9, 0.15, 0.4],
      fx: { chorus: 0.3, reverb: 0.25 },
    },
    { fm: 0.35 },
  ],
  [
    "Korg Style Resonant Stab",
    "Synth",
    {
      o: [["sawtooth"], ["pulse", 0, 0, 7, 0.5]],
      c: 1100,
      q: 12,
      dr: 0.3,
      a: [0.002, 0.25, 0.1, 0.15],
      f: [0.001, 0.18, 0, 0.12, 2800],
      fx: { delay: 0.2 },
    },
    { f2: ["highpass", 200, 4] },
  ],
  [
    "ARP Odyssey Style Phaser Strings",
    "Strings",
    {
      o: [["sawtooth"], ["pulse", 1, 0, 8, 0.4]],
      c: 3000,
      a: [0.3, 0.4, 0.9, 0.9],
      fx: { phaser: 0.6, chorus: 0.4, reverb: 0.3 },
    },
    { pw: 0.35, f2: ["highpass", 180, 1] },
  ],
  [
    "ARP Odyssey Style Ring Chimes",
    "Percussive",
    {
      o: [["sine"], ["triangle", 1, 5, 0, 0.6]],
      c: 5200,
      a: [0.001, 1.2, 0, 0.9],
      fx: { reverb: 0.35, delay: 0.15 },
    },
    { ring: true },
  ],
  [
    "ARP Odyssey Style Thin Pulse Keys",
    "Keyboard",
    {
      o: [["pulse"]],
      c: 1600,
      q: 6,
      a: [0.002, 0.4, 0.3, 0.2],
      f: [0.001, 0.2, 0.1, 0.15, 2400],
      fx: { phaser: 0.3 },
    },
    { pw: 0.18, f2: ["highpass", 140, 1] },
  ],
  [
    "ARP Odyssey Style Sync Stab",
    "Synth",
    {
      o: [["sawtooth"], ["sawtooth", 1, 5, 0, 0.7]],
      c: 2400,
      q: 5,
      a: [0.002, 0.3, 0.2, 0.2],
      f: [0.001, 0.25, 0.1, 0.2, 2000],
      fx: { delay: 0.2 },
    },
    { sync: true },
  ],
  [
    "ARP Odyssey Style Wind Sweep",
    "FX",
    {
      o: [["triangle", 0, 0, 0, 0.2]],
      n: 0.6,
      ft: "bandpass",
      c: 800,
      q: 8,
      a: [0.5, 1, 0.6, 1.5],
      l: ["filter", 0.2, "sine", 0.6],
      fx: { reverb: 0.4 },
    },
  ],
  [
    "Arturia Style Stacked Saw Chords",
    "Synth",
    {
      o: [["sawtooth"]],
      c: 4400,
      q: 2,
      a: [0.006, 0.3, 0.8, 0.4],
      u: [5, 24, 1],
      fx: { reverb: 0.25, delay: 0.15 },
    },
  ],
  [
    "Arturia Style Brute Pad",
    "Pad",
    {
      o: [["sawtooth"], ["triangle", 0, 0, 9, 0.6], ["pulse", -1, 0, 0, 0.3]],
      c: 1200,
      q: 4,
      dr: 0.45,
      a: [0.8, 0.8, 0.8, 1.7],
      l: ["filter", 0.2, "triangle", 0.3],
      fx: { chorus: 0.35, reverb: 0.4 },
    },
  ],
  [
    "Arturia Style Bandpass Keys",
    "Keyboard",
    {
      o: [["sawtooth"], ["square", 0, 0, 6, 0.45]],
      ft: "bandpass",
      c: 1100,
      q: 5,
      a: [0.003, 0.5, 0.35, 0.3],
      f: [0.001, 0.25, 0.2, 0.2, 1800],
      fx: { chorus: 0.25, reverb: 0.2 },
    },
  ],
  [
    "Arturia Style Driven Brass",
    "Brass",
    {
      o: [["sawtooth"], ["pulse", 0, 0, 5, 0.5]],
      c: 700,
      q: 3,
      dr: 0.55,
      a: [0.045, 0.22, 0.8, 0.22],
      f: [0.065, 0.3, 0.6, 0.22, 2600],
    },
  ],
  [
    "Arturia Style Metal Bells",
    "Percussive",
    {
      o: [["triangle"], ["triangle", 2, 0, 0, 0.5]],
      c: 6000,
      dr: 0.3,
      a: [0.001, 1, 0, 0.8],
      fx: { reverb: 0.3 },
    },
    { fm: 0.6 },
  ],
  [
    "Arturia Style Shifting Arp",
    "Arpeggio",
    {
      o: [["sawtooth"], ["square", 0, 0, 5, 0.4]],
      ft: "bandpass",
      c: 1000,
      q: 7,
      a: [0.002, 0.2, 0.1, 0.15],
      f: [0.001, 0.15, 0, 0.1, 2400],
      arp: [2, "updown", 2, 0.5],
      fx: { delay: 0.3, delayFeedback: 0.45, reverb: 0.2 },
    },
  ],
  [
    "Oberheim Style Big Brass",
    "Brass",
    {
      o: [["sawtooth"], ["sawtooth", 0, 0, 13, 0.7]],
      c: 850,
      q: 2,
      a: [0.03, 0.3, 0.8, 0.3],
      f: [0.09, 0.4, 0.5, 0.3, 3200],
      u: [2, 16, 1],
      an: 0.25,
    },
  ],
  [
    "Oberheim Style Wide Strings",
    "Strings",
    {
      o: [["sawtooth"], ["sawtooth", 0, 0, -11, 0.7]],
      c: 2600,
      q: 2,
      a: [0.4, 0.5, 0.85, 1.1],
      u: [2, 14, 1],
      an: 0.25,
      fx: { chorus: 0.3, reverb: 0.3 },
    },
  ],
  [
    "Oberheim Style Glass Pad",
    "Pad",
    {
      o: [["pulse"], ["sawtooth", 1, 0, 6, 0.35]],
      ft: "bandpass",
      c: 1800,
      q: 2,
      a: [0.6, 0.6, 0.8, 1.5],
      u: [2, 12, 1],
      fx: { reverb: 0.4 },
    },
    { pw: 0.3 },
  ],
  [
    "Prophet Style Five Voice Brass",
    "Brass",
    {
      o: [["sawtooth"], ["sawtooth", 0, 0, 6, 0.65]],
      c: 950,
      q: 2,
      a: [0.02, 0.25, 0.75, 0.25],
      f: [0.045, 0.35, 0.5, 0.25, 3000],
      an: 0.2,
    },
  ],
  [
    "Prophet Style Velvet Pad",
    "Pad",
    {
      o: [["sawtooth"], ["pulse", 0, 0, 8, 0.55]],
      c: 1000,
      q: 3,
      a: [0.85, 0.7, 0.75, 1.7],
      f: [1.1, 1, 0.6, 1.2, 1000],
      an: 0.25,
      fx: { reverb: 0.35 },
    },
    { pw: 0.42 },
  ],
  [
    "Prophet Style Poly Keys",
    "Keyboard",
    {
      o: [["sawtooth"], ["triangle", 1, 0, 3, 0.35]],
      c: 1500,
      q: 3,
      a: [0.002, 0.5, 0.25, 0.3],
      f: [0.001, 0.3, 0.15, 0.25, 2200],
      an: 0.2,
      fx: { reverb: 0.2 },
    },
  ],
  [
    "Prophet Style Cross Mod Bells",
    "Percussive",
    {
      o: [["sawtooth"], ["triangle", 1, 7, 0, 0.6]],
      c: 4800,
      a: [0.001, 1.1, 0, 0.8],
      fx: { reverb: 0.3 },
    },
    { fm: 0.45 },
  ],
  [
    "Juno Style Chorus Strings",
    "Strings",
    {
      o: [["sawtooth"], ["square", -1, 0, 0, 0.2]],
      c: 3400,
      a: [0.3, 0.4, 0.9, 0.9],
      fx: { chorus: 0.9, reverb: 0.25 },
    },
    { f2: ["highpass", 200, 1] },
  ],
  [
    "Juno Style Hollow Pad",
    "Pad",
    {
      o: [["pulse"], ["square", -1, 0, 0, 0.3]],
      c: 1600,
      q: 2,
      a: [0.5, 0.5, 0.8, 1.4],
      l: ["filter", 0.3, "triangle", 0.2],
      fx: { chorus: 0.85, reverb: 0.3 },
    },
    { pw: 0.45, f2: ["highpass", 120, 1] },
  ],
  [
    "Juno Style House Organ",
    "Organ",
    {
      o: [["pulse"], ["square", -1, 0, 0, 0.6]],
      c: 2600,
      q: 2,
      a: [0.003, 0.08, 0.9, 0.08],
      fx: { chorus: 0.6 },
    },
    { pw: 0.3 },
  ],
  [
    "Juno Style Bright Arp",
    "Arpeggio",
    {
      o: [["sawtooth"], ["square", -1, 0, 0, 0.25]],
      c: 1400,
      q: 4,
      a: [0.002, 0.2, 0.1, 0.18],
      f: [0.001, 0.2, 0, 0.15, 2400],
      arp: [2, "up", 2, 0.5],
      fx: { chorus: 0.7, delay: 0.25, reverb: 0.2 },
    },
  ],
];

// ---------------- Acid Bass: one oscillator, mono, shaped like each classic mono synth ----------------
const A = (v: VoiceCfg): VoiceCfg => ({ m: "legato", g: 0.04, an: 0.1, ...v });
const ACID: Entry[] = [
  [
    "Moog Style Round Bass",
    "Bass",
    A({
      o: [["sawtooth", -1]],
      c: 380,
      q: 4,
      dr: 0.35,
      a: [0.002, 0.3, 0.7, 0.12],
      f: [0.001, 0.25, 0.1, 0.12, 1400],
    }),
  ],
  [
    "Moog Style Square Sub Bass",
    "Bass",
    A({
      o: [["square", -2]],
      c: 300,
      q: 3,
      dr: 0.3,
      a: [0.004, 0.4, 0.8, 0.15],
      f: [0.001, 0.3, 0.2, 0.15, 800],
    }),
  ],
  [
    "Moog Style Glide Lead",
    "Lead",
    A({
      o: [["sawtooth"]],
      c: 1700,
      q: 4,
      dr: 0.25,
      a: [0.005, 0.2, 0.8, 0.2],
      f: [0.01, 0.4, 0.5, 0.2, 1600],
      l: ["pitch", 5.5, "sine", 0.04],
      g: 0.1,
      fx: { delay: 0.2 },
    }),
  ],
  [
    "Korg Style Screamer Bass",
    "Bass",
    A({
      o: [["sawtooth", -1]],
      c: 420,
      q: 16,
      dr: 0.5,
      a: [0.002, 0.25, 0.5, 0.1],
      f: [0.001, 0.18, 0, 0.1, 2600],
    }),
    { f2: ["highpass", 80, 6] },
  ],
  [
    "Korg Style Hollow Pulse Bass",
    "Bass",
    A({
      o: [["pulse", -1]],
      c: 700,
      q: 10,
      dr: 0.3,
      a: [0.002, 0.2, 0.4, 0.08],
      f: [0.001, 0.14, 0, 0.08, 1800],
    }),
    { pw: 0.25, f2: ["highpass", 110, 3] },
  ],
  [
    "Korg Style Howling Lead",
    "Lead",
    A({
      o: [["square"]],
      c: 1500,
      q: 17,
      dr: 0.45,
      a: [0.004, 0.2, 0.8, 0.15],
      f: [0.005, 0.35, 0.4, 0.15, 2400],
      g: 0.07,
      fx: { delay: 0.22 },
    }),
    { f2: ["highpass", 320, 5] },
  ],
  [
    "ARP Odyssey Style Punch Bass",
    "Bass",
    A({
      o: [["sawtooth", -1]],
      c: 650,
      q: 8,
      dr: 0.15,
      a: [0.001, 0.18, 0.3, 0.07],
      f: [0.001, 0.12, 0, 0.07, 2200],
      g: 0.02,
    }),
    { f2: ["highpass", 65, 1] },
  ],
  [
    "ARP Odyssey Style Thin Pulse Bass",
    "Bass",
    A({
      o: [["pulse", -1]],
      c: 900,
      q: 9,
      dr: 0.1,
      a: [0.001, 0.2, 0.35, 0.08],
      f: [0.001, 0.15, 0.1, 0.08, 1700],
      g: 0.02,
    }),
    { pw: 0.15 },
  ],
  [
    "ARP Odyssey Style Funk Lead",
    "Lead",
    A({
      o: [["pulse"]],
      c: 2100,
      q: 10,
      dr: 0.15,
      a: [0.002, 0.15, 0.7, 0.1],
      f: [0.001, 0.12, 0.3, 0.1, 2500],
      l: ["pitch", 5, "sine", 0.03],
    }),
    { pw: 0.3 },
  ],
  [
    "Arturia Style Brute Bass",
    "Bass",
    A({
      o: [["sawtooth", -1]],
      c: 480,
      q: 7,
      dr: 0.75,
      a: [0.002, 0.25, 0.6, 0.1],
      f: [0.001, 0.2, 0.1, 0.1, 1900],
      fx: { distortion: 0.25 },
    }),
  ],
  [
    "Arturia Style Bandpass Bass",
    "Bass",
    A({
      o: [["square", -1]],
      ft: "bandpass",
      c: 520,
      q: 6,
      dr: 0.5,
      a: [0.002, 0.22, 0.5, 0.09],
      f: [0.001, 0.16, 0, 0.09, 1500],
    }),
  ],
  [
    "Arturia Style Folded Triangle Lead",
    "Lead",
    A({
      o: [["triangle"]],
      c: 3600,
      q: 4,
      dr: 0.7,
      a: [0.003, 0.3, 0.7, 0.2],
      f: [0.002, 0.3, 0.3, 0.2, 1800],
      g: 0.06,
      fx: { saturation: 0.45, delay: 0.18 },
    }),
  ],
];

export const VINTAGE_SPEC4_DEFS = defs(SPEC4, "", "");
export const VINTAGE_POLY_DEFS = defs(POLY, "Poly ", POLY_CATEGORY_PREFIX);
/** Listed with the Acid Bass presets; the TD-3 prefix opens them on the Acid Bass panel. */
export const VINTAGE_ACID_DEFS: Def[] = defs(ACID, "TD-3 ", "").map((d) => ({
  ...d,
  category: "Acid Bass",
}));
