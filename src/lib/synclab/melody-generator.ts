import { defaultBlgPattern, type BlgPreset } from "./bassline-player";
import { SYNTH_PRESETS, applyPreset } from "./presets";
import { presetMatchesSynth } from "./preset-categories";
import { bassPatchFor, bassTrackName, type BassSynthId } from "./bass-synths";
import type { SynthPatch } from "./types";

/** Audition is a local sound override, never a write to the selected channel. */
export function generatorPreviewSound(
  base: { instrument?: string | undefined; patch: SynthPatch },
  previewPatch?: SynthPatch,
) {
  return previewPatch ? { instrument: previewPatch.name, patch: previewPatch } : base;
}

/** Melody recipes use the same editable phrase engine as the original bass patterns. */
export const MELODY_PRESETS: BlgPreset[] = [
  {
    id: "melody-piano",
    label: "Motor City Piano",
    genre: "Melodies · Keys",
    bpm: 110,
    root: 0,
    on: 48,
    off: 40,
    length: 0.9,
    minor: 0,
  },
  {
    id: "melody-lead",
    label: "Detroit Lead",
    genre: "Melodies · Leads",
    bpm: 128,
    root: 5,
    on: 54,
    off: 52,
    length: 0.6,
    minor: 3,
  },
  {
    id: "melody-pluck",
    label: "Night Plucks",
    genre: "Melodies · Plucks",
    bpm: 122,
    root: 9,
    on: 44,
    off: 46,
    length: 0.35,
    minor: 2,
  },
  {
    id: "melody-air",
    label: "Open Sky",
    genre: "Melodies · Slow",
    bpm: 90,
    root: 2,
    on: 42,
    off: 35,
    length: 1,
    minor: 0,
  },
  {
    id: "melody-answer",
    label: "Call & Response",
    genre: "Melodies · Keys",
    bpm: 100,
    root: 7,
    on: 57,
    off: 43,
    length: 0.8,
    minor: 2,
  },
  {
    id: "melody-sequence",
    label: "Neon Sequence",
    genre: "Melodies · Leads",
    bpm: 132,
    root: 0,
    on: 61,
    off: 58,
    length: 0.45,
    minor: 3,
  },
].map((recipe) => {
  const base = defaultBlgPattern(recipe.root);
  return {
    id: recipe.id,
    label: recipe.label,
    genre: recipe.genre,
    bpm: recipe.bpm,
    sound: "Poly Synth Stage Piano",
    octave: 4,
    pattern: {
      ...base,
      steps: 32,
      rate: recipe.id === "melody-air" ? "1/8" : "1/16",
      range: 0.1,
      minorness: recipe.minor,
      on: { ...base.on, bank: "B", index: recipe.on, length: recipe.length },
      off: {
        ...base.off,
        bank: "B",
        index: recipe.off,
        length: recipe.length,
        velocity: recipe.id === "melody-air" ? 0 : 0.7,
      },
    },
  };
});

export function melodySoundFor(synth: BassSynthId): string {
  if (synth === "poly") return "Poly Synth Stage Piano";
  const own = SYNTH_PRESETS.filter((p) => presetMatchesSynth(p.category, synth));
  return (
    own.find((p) => !/bass|init/i.test(`${p.category} ${p.name}`))?.name ??
    own[0]?.name ??
    "Init Saw"
  );
}

export function generatorSound(synth: BassSynthId, sound: string, melody: boolean) {
  return { instrument: sound, patch: melody ? applyPreset(sound) : bassPatchFor(synth, sound) };
}

export function generatorTrackName(synth: BassSynthId, label: string, melody: boolean) {
  return melody
    ? `${synth === "spec4" ? "SYNC 4" : synth.toUpperCase()} MELODY · ${label}`
    : bassTrackName(synth, label);
}
