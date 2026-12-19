import type { OscillatorParams, SynthPatch } from "./types";
import { PRESET_CHARACTER } from "./preset-character-table";

/**
 * Sound characters: small, named voicing moves (tone, layers, movement, space) laid over a factory
 * preset so no two presets render alike. Which preset gets which character is measured, not
 * guessed: see preset-character-table.ts.
 */
type Character = (p: SynthPatch) => void;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Adds a layer in an unused oscillator slot; with every slot in use, reshapes the last one. */
function layer(p: SynthPatch, o: Partial<OscillatorParams>) {
  const free = p.oscillators.findIndex((x) => !x.on);
  const i = free >= 0 ? free : p.oscillators.length - 1;
  const cur = p.oscillators[i];
  if (!cur) return;
  p.oscillators[i] = { ...cur, semitone: 0, detune: 0, pan: 0, ...o, on: true };
  // Light voices only build switched-on oscillators, which the line above covers.
}

function lfo(p: SynthPatch, i: number, set: Partial<SynthPatch["lfos"][number]>) {
  const cur = p.lfos[i];
  if (cur) p.lfos[i] = { ...cur, sync: false, ...set, on: true };
}

export const CHARACTERS: Record<string, Character> = {
  bright: (p) => {
    p.cutoff = clamp(p.cutoff * 2.2, 200, 16000);
  },
  dark: (p) => {
    p.cutoff = clamp(p.cutoff * 0.42, 120, 16000);
    p.filterEnv = { ...p.filterEnv, amount: p.filterEnv.amount * 0.6 };
  },
  soft: (p) => {
    p.filterType = "lowpass";
    p.cutoff = 2200;
    p.resonance = 2.5;
  },
  resonant: (p) => {
    p.resonance = clamp(p.resonance + 8, 0, 18);
    p.cutoff = clamp(p.cutoff * 0.85, 120, 16000);
  },
  squelch: (p) => {
    p.filterEnv = {
      ...p.filterEnv,
      amount: Math.max(p.filterEnv.amount * 1.8, 3500),
      decay: 0.18,
      sustain: 0.1,
    };
    p.resonance = Math.max(p.resonance, 9);
  },
  flat: (p) => {
    p.filterEnv = { ...p.filterEnv, amount: 0 };
    p.cutoff = clamp(p.cutoff * 1.4, 120, 16000);
  },
  nasal: (p) => {
    p.filterType = "bandpass";
    p.cutoff = clamp(p.cutoff, 700, 1800);
    p.resonance = 4;
  },
  thin: (p) => {
    p.filter2 = { on: true, type: "highpass", cutoff: 600, resonance: 1, routing: "series" };
  },
  hollow: (p) => {
    const i = p.oscillators.findIndex((x) => x.on);
    const cur = p.oscillators[i];
    if (cur) p.oscillators[i] = { ...cur, wave: cur.wave === "square" ? "triangle" : "square" };
  },
  octave: (p) => layer(p, { wave: "sawtooth", octave: 1, level: 0.3 }),
  sub: (p) => layer(p, { wave: "sine", octave: -1, level: 0.55 }),
  fifth: (p) => layer(p, { wave: "triangle", octave: 0, semitone: 7, level: 0.3 }),
  pad: (p) => layer(p, { wave: "sine", octave: 0, level: 0.35 }),
  wide: (p) => {
    p.unison = { voices: 5, detune: 30, width: 1 };
  },
  tight: (p) => {
    p.unison = { voices: 1, detune: 0, width: 0 };
    p.analog = 0;
    p.fx = { ...p.fx, chorus: 0 };
  },
  chorus: (p) => {
    p.fx = { ...p.fx, chorus: 0.65 };
  },
  phaser: (p) => {
    p.fx = { ...p.fx, phaser: 0.55 };
  },
  flanger: (p) => {
    p.fx = { ...p.fx, flanger: 0.5 };
  },
  echo: (p) => {
    p.fx = { ...p.fx, delay: 0.45, delayFeedback: 0.55 };
  },
  hall: (p) => {
    p.fx = { ...p.fx, reverb: 0.7 };
  },
  dry: (p) => {
    p.fx = { ...p.fx, delay: 0, reverb: 0, chorus: 0 };
  },
  gritty: (p) => {
    p.fx = { ...p.fx, distortion: Math.max(0.45, p.fx.distortion + 0.3) };
  },
  lofi: (p) => {
    p.fx = { ...p.fx, bitcrush: 0.4 };
  },
  swell: (p) => {
    p.amp = {
      ...p.amp,
      attack: Math.max(0.35, p.amp.attack * 4),
      release: Math.max(p.amp.release, 0.8),
    };
  },
  pluck: (p) => {
    p.amp = {
      ...p.amp,
      attack: Math.min(p.amp.attack, 0.005),
      decay: 0.18,
      sustain: Math.min(p.amp.sustain, 0.15),
    };
  },
  long: (p) => {
    p.amp = { ...p.amp, release: 1.3 };
  },
  breath: (p) => {
    p.noise = 0.22;
  },
  bark: (p) => {
    p.drive = 0.55;
    p.fx = { ...p.fx, distortion: 0.22 };
  },
  chime: (p) => layer(p, { wave: "sine", octave: 2, level: 0.22 }),
  wobble: (p) => lfo(p, 0, { destination: "filter", rate: 5, amount: 0.6, wave: "sine" }),
  trem: (p) => lfo(p, 1, { destination: "volume", rate: 6.5, amount: 0.5, wave: "sine" }),
};

/** Characters that suit each kind of voice; the measuring script only tries these. */
export const CHARACTER_SETS = {
  piano: [
    "dark",
    "soft",
    "hall",
    "dry",
    "echo",
    "chorus",
    "phaser",
    "flanger",
    "lofi",
    "trem",
    "thin",
    "pad",
    "long",
    "nasal",
    "bark",
    "chime",
  ],
  bass: [
    "bright",
    "dark",
    "resonant",
    "squelch",
    "flat",
    "hollow",
    "sub",
    "wide",
    "tight",
    "chorus",
    "phaser",
    "gritty",
    "pluck",
    "dry",
    "lofi",
    "nasal",
  ],
  /** Acid Bass stays a one-oscillator, one-voice machine: tone, envelope and space only. */
  acid: [
    "bright",
    "dark",
    "resonant",
    "squelch",
    "flat",
    "hollow",
    "pluck",
    "gritty",
    "nasal",
    "thin",
    "dry",
    "hall",
    "echo",
    "chorus",
    "phaser",
    "flanger",
    "trem",
    "wobble",
    "long",
  ],
  /** Clean Acid Bass also stays undriven with a gentle resonance. */
  acidClean: [
    "bright",
    "dark",
    "flat",
    "hollow",
    "pluck",
    "nasal",
    "thin",
    "dry",
    "hall",
    "echo",
    "chorus",
    "phaser",
    "flanger",
    "trem",
    "wobble",
    "long",
  ],
  synth: Object.keys(CHARACTERS).filter(
    (k) => k !== "soft" && k !== "pad" && k !== "bark" && k !== "chime",
  ),
} as const;

/** The characters a factory preset carries, in the order they apply. */
export const presetCharacters = (name: string): string[] => PRESET_CHARACTER[name] ?? [];

export function applyCharacters(p: SynthPatch, ids: readonly string[]): void {
  // Module and grain voices are built from their own patch, not from these controls.
  if (p.modular || p.granular || p.guitar) return;
  for (const id of ids) CHARACTERS[id]?.(p);
}
