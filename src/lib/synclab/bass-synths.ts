import { SYNTH_PRESETS, applyPreset } from "./presets";
import { presetCategoryLabel, presetMatchesSynth } from "./preset-categories";
import { cleanBassPatch } from "./bass-gen";
import type { SynthPatch } from "./types";

/**
 * The synths the Bass Generator can play its line on. `prefix` names the new channel so the synth
 * editor opens the matching synth (it recognises ACID / POLY in the name, or the patch's own rack).
 */
export const BASS_SYNTHS = [
  { id: "spec4", label: "Sync 4", prefix: "BASS" },
  { id: "acid", label: "Acid Bass", prefix: "ACID BASS" },
  { id: "poly", label: "Poly Synth", prefix: "POLY BASS" },
  { id: "modular", label: "Modular Tech", prefix: "MODULAR BASS" },
  { id: "granular", label: "Granular", prefix: "GRANULAR BASS" },
] as const;
export type BassSynthId = (typeof BASS_SYNTHS)[number]["id"];

/** Sync 4 electro "tech bass" sounds: cleaned like every bass but keeping their quick filter snap. */
export const TECH_BASS_SOUNDS = new Set([
  "Electro Tech Bass",
  "Techno City Bass",
  "Robot Funk Bass",
  "Machine Sub Pluck",
  "Cyber Glide Bass",
]);

const cache = new Map<BassSynthId, string[]>();

/** Sounds offered for a synth: its bass sounds when it has some, otherwise every sound it owns. */
export function bassSoundsFor(synth: BassSynthId): string[] {
  const hit = cache.get(synth);
  if (hit) return hit;
  let names: string[];
  if (synth === "spec4") {
    names = SYNTH_PRESETS.filter((p) => p.category === "Bass").map((p) => p.name);
  } else {
    const own = SYNTH_PRESETS.filter((p) => presetMatchesSynth(p.category, synth));
    const bass = own.filter((p) => /bass/i.test(presetCategoryLabel(p.category)));
    // Clean basses first, so the sound picked by default is never a driven one.
    const clean = (p: (typeof own)[number]) =>
      /clean/i.test(presetCategoryLabel(p.category)) ? 0 : 1;
    names = (bass.length ? bass : own)
      .slice()
      .sort((a, b) => clean(a) - clean(b))
      .map((p) => p.name);
  }
  names = [...new Set(names)];
  cache.set(synth, names);
  return names;
}

/** Which synth a sound belongs to (older sessions only stored the sound). */
export function bassSynthOfSound(sound: string): BassSynthId {
  return BASS_SYNTHS.find((s) => bassSoundsFor(s.id).includes(sound))?.id ?? "spec4";
}

/**
 * The patch a generated bassline plays. Sync 4 keeps the cleaned-up bass voice; every other synth
 * plays its own sound untouched, because cleaning would flatten what makes it that synth
 * (acid resonance, a modular rack, grains).
 */
export function bassPatchFor(synth: BassSynthId, sound: string): SynthPatch {
  const patch = applyPreset(sound);
  return synth === "spec4" ? cleanBassPatch(patch, TECH_BASS_SOUNDS.has(sound)) : patch;
}

export const bassTrackName = (synth: BassSynthId, label: string) =>
  `${BASS_SYNTHS.find((s) => s.id === synth)!.prefix} · ${label}`;
