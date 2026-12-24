import type { ModDest, ModSource, OscillatorParams, SynthPatch } from "./types";

export type AcidModel = "sh101" | "ms20";
export const ACID_MODEL_SOUNDS = {
  sh101: ["Solid Bass", "Hollow Pulse", "Sub Runner", "Silky Lead"],
  ms20: ["Dark Bass", "Ring Metal", "Narrow Signal", "Slow Darkness"],
} as const;

/** Model setup changes only the voice: the track's notes, clips and 303 memories are untouched. */
export function acidModelPatch(base: SynthPatch, model: AcidModel, sound = 0): SynthPatch {
  const n = Math.max(0, Math.min(3, Math.floor(sound)));
  const osc = (
    wave: OscillatorParams["wave"],
    octave: number,
    level: number,
  ): OscillatorParams => ({
    on: true,
    wave,
    octave,
    semitone: 0,
    fine: 0,
    detune: 0,
    level,
    pan: 0,
    pulseWidth: 0.5,
  });
  const sh = model === "sh101";
  const p: SynthPatch = {
    ...base,
    name: `TD-3 ${sh ? "SH-101" : "MS-20"} Style ${ACID_MODEL_SOUNDS[model][n]}`,
    acidModel: model,
    acidTone: { accent: 0 },
    oscillators: sh
      ? [osc("sawtooth", 0, 0.55), osc("pulse", 0, 0.35), osc("square", -1, 0.35)]
      : [osc("sawtooth", 0, 0.55), { ...osc("square", 0, 0.45), fine: 5 }],
    noise: 0,
    filterType: "lowpass",
    cutoff: sh ? 850 : 1100,
    resonance: sh ? 4 : 6,
    filter2: { on: !sh, type: "highpass", cutoff: 70, resonance: 1, routing: "series" },
    drive: sh ? 0.06 : 0.2,
    clean: true,
    keyTracking: 0.5,
    amp: { attack: 0.003, decay: 0.22, sustain: 0.65, release: 0.12 },
    filterEnv: { attack: 0.002, decay: 0.25, sustain: 0.12, release: 0.14, amount: 1700 },
    modEnv: { attack: 0.01, decay: 0.3, sustain: 0.2, release: 0.2 },
    lfos: [
      { on: false, wave: "triangle", rate: 3, amount: 0, destination: "pitch" },
      { on: false, wave: "sine", rate: 1, amount: 0, destination: "filter" },
      { on: false, wave: "triangle", rate: 2, amount: 0, destination: "pan" },
    ],
    modMatrix: [],
    unison: { voices: 1, detune: 0, width: 0 },
    voiceMode: "mono",
    velocitySens: 0.3,
    analog: 0.025,
    glide: 0.025,
    glideMode: "legato",
    wavefolder: { on: false, amount: 0, mix: 0 },
    lpg: { on: false, amount: 0, tone: 6000, resonance: 0 },
    fx: { distortion: 0, chorus: 0, delay: 0, delayFeedback: 0.3, reverb: 0, bitcrush: 0 },
    arp: { ...base.arp, on: false },
  };
  p.piano = undefined;
  p.modular = undefined;
  p.granular = undefined;
  p.guitar = undefined;
  if (sh && n === 1) {
    p.oscillators[0]!.level = 0;
    p.oscillators[1]!.pulseWidth = 0.22;
    p.cutoff = 1400;
    p.resonance = 7;
  } else if (sh && n === 2) {
    p.oscillators[0]!.level = 0.25;
    p.oscillators[2]!.octave = -2;
    p.oscillators[2]!.level = 0.8;
    p.cutoff = 420;
    p.filterEnv.amount = 450;
  } else if (sh && n === 3) {
    p.oscillators[2]!.level = 0;
    p.cutoff = 3800;
    p.amp = { attack: 0.05, decay: 0.3, sustain: 0.85, release: 0.4 };
    p.glide = 0.12;
    p.lfos[0] = { on: true, wave: "sine", rate: 5, amount: 0.1, destination: "pitch" };
  } else if (!sh && n === 1) {
    p.oscillators[1]!.ring = true;
    p.oscillators[1]!.semitone = 7;
    p.oscillators[0]!.level = 0.15;
    p.cutoff = 5200;
    p.filter2!.cutoff = 380;
    p.amp.sustain = 0.25;
  } else if (!sh && n === 2) {
    p.oscillators[0]!.wave = "pulse";
    p.oscillators[0]!.pulseWidth = 0.15;
    p.oscillators[1]!.octave = 1;
    p.filter2!.cutoff = 650;
    p.filter2!.resonance = 5;
    p.cutoff = 1800;
    p.resonance = 9;
  } else if (!sh && n === 3) {
    p.oscillators[0]!.wave = "triangle";
    p.oscillators[1]!.wave = "sawtooth";
    p.oscillators[1]!.fine = 12;
    p.cutoff = 650;
    p.filterEnv.amount = 950;
    p.amp = { attack: 0.65, decay: 0.6, sustain: 0.8, release: 1.2 };
    p.filterEnv.attack = 0.8;
  }
  return p;
}

/** Only our named connection is replaced; unrelated user routes survive. */
export function acidConnection(p: SynthPatch, source: ModSource, dest: ModDest, amount: number) {
  const id = `acid-model:${source}:${dest}`;
  return [
    ...(p.modMatrix ?? []).filter((r) => r.id !== id),
    { id, on: amount !== 0, source, dest, amount: Math.max(-1, Math.min(1, amount)) },
  ];
}

export function acidRange(p: SynthPatch, octave: number): OscillatorParams[] {
  const previous = p.oscillators[0]?.octave ?? 0;
  return p.oscillators.map((o) => ({ ...o, octave: o.octave + octave - previous }));
}
