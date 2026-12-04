import { defaultBlgPattern, type BlgPreset } from "./bassline-player";
import { SYNTH_PRESETS, applyPreset } from "./presets";
import { presetMatchesSynth } from "./preset-categories";
import { bassPatchFor, bassTrackName, type BassSynthId } from "./bass-synths";
import type { SynthPatch, MidiNote } from "./types";
import { arpHit } from "./arp-pattern";

export const GENERATOR_CHORDS = [
  { id: "major", label: "Major", intervals: [0, 4, 7] },
  { id: "minor", label: "Minor", intervals: [0, 3, 7] },
  { id: "maj7", label: "Major 7", intervals: [0, 4, 7, 11] },
  { id: "min7", label: "Minor 7", intervals: [0, 3, 7, 10] },
  { id: "dom7", label: "Dominant 7", intervals: [0, 4, 7, 10] },
  { id: "sus2", label: "Sus 2", intervals: [0, 2, 7] },
  { id: "sus4", label: "Sus 4", intervals: [0, 5, 7] },
  { id: "fifth", label: "Power fifth", intervals: [0, 7] },
] as const;
export type GeneratorOutput = "notes" | "chords" | "arp";
export interface GeneratorHarmony {
  output: GeneratorOutput;
  chord: string;
  inversion: number;
  arp: SynthPatch["arp"];
}
export const defaultGeneratorHarmony = (): GeneratorHarmony => ({
  output: "notes",
  chord: "minor",
  inversion: 0,
  arp: { on: true, rate: 2, direction: "up", octaves: 1, gate: 0.75, rhythm: "", notes: [] },
});
export function generatorChordPitches(root: number, chord: string, inversion: number): number[] {
  const recipe = GENERATOR_CHORDS.find((c) => c.id === chord) ?? GENERATOR_CHORDS[0];
  return recipe.intervals
    .map((iv, i) => Math.min(127, Math.max(0, root + iv + (i < inversion ? 12 : 0))))
    .sort((a, b) => a - b);
}

/** Print harmony into actual notes once; the synth arp is disabled for this output to avoid doubling. */
export function generatorHarmonyNotes(
  base: MidiNote[],
  harmony: GeneratorHarmony,
  roots: number[],
  barSteps: number,
  octave: number,
  total: number,
): MidiNote[] {
  if (harmony.output === "notes") return base;
  if (harmony.output === "chords")
    return base.flatMap((note) =>
      generatorChordPitches(note.pitch, harmony.chord, harmony.inversion).map((pitch, i) => ({
        ...note,
        id: `${note.id}-chord-${i}`,
        pitch,
        velocity: note.velocity / Math.sqrt(3),
      })),
    );
  if (!base.length) return [];
  const rate = Math.max(0.5, harmony.arp.rate);
  const out: MidiNote[] = [];
  for (let tick = 0; tick * rate < total; tick++) {
    const step = tick * rate;
    const bar = Math.floor(step / barSteps);
    const root = 12 * (octave + 1) + (roots[bar % Math.max(1, roots.length)] ?? 0);
    const hit = arpHit(
      harmony.arp,
      generatorChordPitches(root, harmony.chord, harmony.inversion),
      tick,
    );
    if (!hit) continue;
    const boundary = Math.min(total, (bar + 1) * barSteps);
    for (const [i, pitch] of hit.pitches.entries())
      out.push({
        id: `generator-arp-${tick}-${i}`,
        step,
        pitch: Math.min(127, Math.max(0, pitch)),
        length: Math.max(0.1, Math.min(rate * hit.length * harmony.arp.gate, boundary - step)),
        velocity: 0.8 * hit.accent,
      });
  }
  return out;
}
export function generatorHarmonyPatch(patch: SynthPatch, output: GeneratorOutput): SynthPatch {
  return output === "notes"
    ? patch
    : { ...patch, voiceMode: "poly", arp: { ...patch.arp, on: false } };
}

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
