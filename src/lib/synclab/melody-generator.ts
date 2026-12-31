import { SOUL_MELODIES } from "./soul-phrases";
import {
  phraseLine,
  currentLine,
  defaultBlgPattern,
  fitTies,
  type BlgCell,
  type BlgPattern,
  type BlgPreset,
} from "./bassline-player";
import { SYNTH_PRESETS, applyPreset } from "./presets";
import { presetMatchesSynth } from "./preset-categories";
import { bassPatchFor, bassTrackName, type BassSynthId } from "./bass-synths";
import type { SynthPatch, MidiNote } from "./types";
import { arpHit } from "./arp-pattern";

/** Rotate generated phrases to their first note before display/rendering; manual edits keep their positions. */
export function generatorStartPattern(pattern: BlgPattern): BlgPattern {
  if (pattern.edits) return pattern;
  const line = currentLine({ ...pattern, shift: 0 });
  const first = line.findIndex((cell) => cell !== null);
  if (first < 0) return pattern;
  const shift = Math.round(pattern.shift);
  const aligned = line.map((_, index) => {
    const source = (((index + first - shift) % line.length) + line.length) % line.length;
    return line[source] ?? null;
  });
  return { ...pattern, edits: fitTies(aligned) };
}

export const GENERATOR_CHORDS = [
  { id: "major", label: "Major", intervals: [0, 4, 7] },
  { id: "minor", label: "Minor", intervals: [0, 3, 7] },
  { id: "maj7", label: "Major 7", intervals: [0, 4, 7, 11] },
  { id: "min7", label: "Minor 7", intervals: [0, 3, 7, 10] },
  { id: "dom7", label: "Dominant 7", intervals: [0, 4, 7, 10] },
  { id: "sus2", label: "Sus 2", intervals: [0, 2, 7] },
  { id: "sus4", label: "Sus 4", intervals: [0, 5, 7] },
  { id: "fifth", label: "Power fifth", intervals: [0, 7] },
  { id: "add9", label: "Add 9", intervals: [0, 4, 7, 14] },
  { id: "sixth", label: "Major 6", intervals: [0, 4, 7, 9] },
  { id: "min6", label: "Minor 6", intervals: [0, 3, 7, 9] },
  { id: "maj9", label: "Major 9", intervals: [0, 4, 7, 11, 14] },
  { id: "min9", label: "Minor 9", intervals: [0, 3, 7, 10, 14] },
  { id: "dom9", label: "Dominant 9", intervals: [0, 4, 7, 10, 14] },
] as const;
export type GeneratorOutput = "notes" | "chords" | "arp";

export interface GeneratorChordPreset {
  id: string;
  label: string;
  group: string;
  chord: string;
  intervals: readonly number[];
  inversion: number;
}

/** Individual chord shapes. Open and shell voicings deliberately omit or spread chord tones. */
export const GENERATOR_CHORD_PRESETS: GeneratorChordPreset[] = [
  {
    id: "major",
    label: "Major triad",
    group: "Triads",
    chord: "major",
    intervals: [0, 4, 7],
    inversion: 0,
  },
  {
    id: "minor",
    label: "Minor triad",
    group: "Triads",
    chord: "minor",
    intervals: [0, 3, 7],
    inversion: 0,
  },
  {
    id: "open-major",
    label: "Open major",
    group: "Triads",
    chord: "major",
    intervals: [0, 7, 16],
    inversion: 0,
  },
  {
    id: "open-minor",
    label: "Open minor",
    group: "Triads",
    chord: "minor",
    intervals: [0, 7, 15],
    inversion: 0,
  },
  {
    id: "maj7",
    label: "Major 7",
    group: "Sevenths",
    chord: "maj7",
    intervals: [0, 4, 7, 11],
    inversion: 0,
  },
  {
    id: "min7",
    label: "Minor 7",
    group: "Sevenths",
    chord: "min7",
    intervals: [0, 3, 7, 10],
    inversion: 0,
  },
  {
    id: "dom7",
    label: "Dominant 7",
    group: "Sevenths",
    chord: "dom7",
    intervals: [0, 4, 7, 10],
    inversion: 0,
  },
  {
    id: "maj7-shell",
    label: "Major 7 shell",
    group: "Sevenths",
    chord: "maj7",
    intervals: [0, 11, 16],
    inversion: 0,
  },
  {
    id: "min7-shell",
    label: "Minor 7 shell",
    group: "Sevenths",
    chord: "min7",
    intervals: [0, 10, 15],
    inversion: 0,
  },
  {
    id: "dom7-shell",
    label: "Dominant 7 shell",
    group: "Sevenths",
    chord: "dom7",
    intervals: [0, 10, 16],
    inversion: 0,
  },
  {
    id: "add9",
    label: "Add 9",
    group: "Sixths & ninths",
    chord: "add9",
    intervals: [0, 4, 7, 14],
    inversion: 0,
  },
  {
    id: "sixth",
    label: "Major 6",
    group: "Sixths & ninths",
    chord: "sixth",
    intervals: [0, 4, 7, 9],
    inversion: 0,
  },
  {
    id: "min6",
    label: "Minor 6",
    group: "Sixths & ninths",
    chord: "min6",
    intervals: [0, 3, 7, 9],
    inversion: 0,
  },
  {
    id: "maj9",
    label: "Major 9",
    group: "Sixths & ninths",
    chord: "maj9",
    intervals: [0, 4, 7, 11, 14],
    inversion: 0,
  },
  {
    id: "min9",
    label: "Minor 9",
    group: "Sixths & ninths",
    chord: "min9",
    intervals: [0, 3, 7, 10, 14],
    inversion: 0,
  },
  {
    id: "dom9",
    label: "Dominant 9",
    group: "Sixths & ninths",
    chord: "dom9",
    intervals: [0, 4, 7, 10, 14],
    inversion: 0,
  },
  {
    id: "spread-min9",
    label: "Spread minor 9",
    group: "Sixths & ninths",
    chord: "min9",
    intervals: [0, 7, 15, 22, 26],
    inversion: 0,
  },
  {
    id: "sus2",
    label: "Sus 2",
    group: "Sus & fifths",
    chord: "sus2",
    intervals: [0, 2, 7],
    inversion: 0,
  },
  {
    id: "sus4",
    label: "Sus 4",
    group: "Sus & fifths",
    chord: "sus4",
    intervals: [0, 5, 7],
    inversion: 0,
  },
  {
    id: "fifth",
    label: "Power fifth",
    group: "Sus & fifths",
    chord: "fifth",
    intervals: [0, 7],
    inversion: 0,
  },
];

/** Chord shapes by style of music, kept apart from the 20 basic shapes above. */
export const GENRE_CHORD_PRESETS: GeneratorChordPreset[] = [
  {
    id: "techno-stab",
    label: "Detroit minor stab",
    group: "Techno & electro",
    chord: "min7",
    intervals: [0, 7, 10, 15],
    inversion: 0,
  },
  {
    id: "techno-min11",
    label: "Minor 11 pad",
    group: "Techno & electro",
    chord: "min9",
    intervals: [0, 7, 10, 15, 17],
    inversion: 0,
  },
  {
    id: "techno-fifths",
    label: "Stacked fifths",
    group: "Techno & electro",
    chord: "fifth",
    intervals: [0, 7, 14],
    inversion: 0,
  },
  {
    id: "electro-madd9",
    label: "Minor add 9",
    group: "Techno & electro",
    chord: "minor",
    intervals: [0, 3, 7, 14],
    inversion: 0,
  },
  {
    id: "rave-major",
    label: "Rave major stab",
    group: "Techno & electro",
    chord: "major",
    intervals: [0, 4, 7, 12],
    inversion: 0,
  },
  {
    id: "techno-sus",
    label: "Sus 4 stab",
    group: "Techno & electro",
    chord: "sus4",
    intervals: [0, 5, 7, 12],
    inversion: 0,
  },
  {
    id: "house-min9",
    label: "House minor 9",
    group: "House & garage",
    chord: "min9",
    intervals: [0, 3, 10, 14],
    inversion: 0,
  },
  {
    id: "house-min11",
    label: "Deep minor 11",
    group: "House & garage",
    chord: "min9",
    intervals: [0, 3, 7, 10, 14, 17],
    inversion: 0,
  },
  {
    id: "house-7sus",
    label: "Organ 7 sus 4",
    group: "House & garage",
    chord: "sus4",
    intervals: [0, 5, 7, 10],
    inversion: 0,
  },
  {
    id: "garage-maj7",
    label: "Garage major 7 open",
    group: "House & garage",
    chord: "maj7",
    intervals: [0, 7, 11, 16],
    inversion: 0,
  },
  {
    id: "gospel-13",
    label: "Dominant 13",
    group: "Gospel & R&B",
    chord: "dom9",
    intervals: [0, 4, 10, 14, 21],
    inversion: 0,
  },
  {
    id: "gospel-maj9s11",
    label: "Major 9 sharp 11",
    group: "Gospel & R&B",
    chord: "maj9",
    intervals: [0, 4, 7, 11, 14, 18],
    inversion: 0,
  },
  {
    id: "rnb-min9-open",
    label: "Minor 9 open",
    group: "Gospel & R&B",
    chord: "min9",
    intervals: [0, 10, 14, 15, 19],
    inversion: 0,
  },
  {
    id: "rnb-69",
    label: "Six nine",
    group: "Gospel & R&B",
    chord: "sixth",
    intervals: [0, 4, 7, 9, 14],
    inversion: 0,
  },
  {
    id: "jazz-7s9",
    label: "Seven sharp 9",
    group: "Jazz & blues",
    chord: "dom7",
    intervals: [0, 4, 10, 15],
    inversion: 0,
  },
  {
    id: "jazz-7b9",
    label: "Seven flat 9",
    group: "Jazz & blues",
    chord: "dom7",
    intervals: [0, 4, 10, 13],
    inversion: 0,
  },
  {
    id: "jazz-half-dim",
    label: "Half diminished",
    group: "Jazz & blues",
    chord: "min7",
    intervals: [0, 3, 6, 10],
    inversion: 0,
  },
  {
    id: "jazz-dim7",
    label: "Diminished 7",
    group: "Jazz & blues",
    chord: "min6",
    intervals: [0, 3, 6, 9],
    inversion: 0,
  },
  {
    id: "jazz-aug",
    label: "Augmented",
    group: "Jazz & blues",
    chord: "major",
    intervals: [0, 4, 8],
    inversion: 0,
  },
  {
    id: "rock-power",
    label: "Power chord + octave",
    group: "Rock & metal",
    chord: "fifth",
    intervals: [0, 7, 12],
    inversion: 0,
  },
  {
    id: "rock-big-power",
    label: "Big power chord",
    group: "Rock & metal",
    chord: "fifth",
    intervals: [0, 7, 12, 19],
    inversion: 0,
  },
  {
    id: "rock-add4",
    label: "Grunge add 4",
    group: "Rock & metal",
    chord: "sus4",
    intervals: [0, 5, 7, 12, 16],
    inversion: 0,
  },
  {
    id: "rock-7s",
    label: "Rock seventh",
    group: "Rock & metal",
    chord: "dom7",
    intervals: [0, 7, 10, 16],
    inversion: 0,
  },
  {
    id: "trap-dark",
    label: "Dark minor flat 6",
    group: "Hip-hop & trap",
    chord: "minor",
    intervals: [0, 3, 7, 8],
    inversion: 0,
  },
  {
    id: "trap-minmaj7",
    label: "Minor major 7",
    group: "Hip-hop & trap",
    chord: "minor",
    intervals: [0, 3, 7, 11],
    inversion: 0,
  },
  {
    id: "boombap-min7",
    label: "Dusty minor 7 low",
    group: "Hip-hop & trap",
    chord: "min7",
    intervals: [0, 10, 15, 19],
    inversion: 0,
  },
  {
    id: "reggae-skank",
    label: "Skank major high",
    group: "Reggae & Latin",
    chord: "major",
    intervals: [12, 16, 19],
    inversion: 0,
  },
  {
    id: "latin-montuno",
    label: "Montuno minor 6",
    group: "Reggae & Latin",
    chord: "min6",
    intervals: [0, 9, 15, 19],
    inversion: 0,
  },
  {
    id: "afro-sus2",
    label: "Afro sus 2 open",
    group: "Reggae & Latin",
    chord: "sus2",
    intervals: [0, 7, 14, 19],
    inversion: 0,
  },
];
export const ALL_CHORD_PRESETS: GeneratorChordPreset[] = [
  ...GENERATOR_CHORD_PRESETS,
  ...GENRE_CHORD_PRESETS,
];

export function generatorChordPreset(id: string | null | undefined) {
  return ALL_CHORD_PRESETS.find((preset) => preset.id === id) ?? null;
}

/** Highest key of the chord builder: two octaves above the root. */
export const CUSTOM_CHORD_SPAN = 24;
export const CUSTOM_CHORD_MAX_NOTES = 8;
const INTERVAL_NAMES = [
  "Root",
  "b2",
  "2",
  "m3",
  "3",
  "4",
  "b5",
  "5",
  "b6",
  "6",
  "b7",
  "7",
  "Oct",
  "b9",
  "9",
  "#9",
  "10",
  "11",
  "#11",
  "12",
  "b13",
  "13",
  "b14",
  "14",
  "2 Oct",
];
export const intervalName = (iv: number) => INTERVAL_NAMES[iv] ?? String(iv);

/** A chord you built: unique whole semitones from the root (always included), lowest first. */
export function cleanCustomChord(intervals: unknown): number[] {
  const list = Array.isArray(intervals) ? intervals : [];
  const set = new Set<number>([0]);
  for (const v of list)
    if (typeof v === "number" && Number.isInteger(v) && v > 0 && v <= CUSTOM_CHORD_SPAN) set.add(v);
  return [...set].sort((a, b) => a - b).slice(0, CUSTOM_CHORD_MAX_NOTES);
}

/** Switch one key of the chord builder on or off; the root stays and the note limit holds. */
export function toggleCustomChordNote(intervals: readonly number[], iv: number): number[] {
  const cur = cleanCustomChord(intervals);
  if (iv === 0) return cur;
  if (cur.includes(iv)) return cur.filter((x) => x !== iv);
  if (cur.length >= CUSTOM_CHORD_MAX_NOTES) return cur;
  return cleanCustomChord([...cur, iv]);
}

export interface MyChord {
  id: string;
  name: string;
  intervals: number[];
}
const MY_CHORDS_KEY = "synclab.generator.my-chords.v1";
const MY_CHORDS_MAX = 100;

/** Strictly parse stored chords, so a damaged or foreign entry can never reach the player. */
export function parseMyChords(raw: unknown): MyChord[] {
  if (!Array.isArray(raw)) return [];
  const out: MyChord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const { id, name, intervals } = item as Record<string, unknown>;
    if (typeof id !== "string" || typeof name !== "string" || !name.trim()) continue;
    const clean = cleanCustomChord(intervals);
    if (clean.length < 2) continue;
    out.push({ id, name: name.trim().slice(0, 40), intervals: clean });
    if (out.length >= MY_CHORDS_MAX) break;
  }
  return out;
}

/** Add a chord under a name; saving the same name again replaces that chord. */
export function withMyChord(
  list: MyChord[],
  name: string,
  intervals: readonly number[],
  id: string,
) {
  const clean = cleanCustomChord(intervals);
  const label = name.trim().slice(0, 40);
  if (!label || clean.length < 2) return list;
  const existing = list.find((c) => c.name.toLowerCase() === label.toLowerCase());
  if (existing)
    return list.map((c) => (c === existing ? { ...c, name: label, intervals: clean } : c));
  return [...list, { id, name: label, intervals: clean }].slice(-MY_CHORDS_MAX);
}

/** Your chords are kept on this device (like your other templates), not inside a song. */
export function loadMyChords(): MyChord[] {
  if (typeof window === "undefined") return [];
  try {
    return parseMyChords(JSON.parse(window.localStorage.getItem(MY_CHORDS_KEY) ?? "[]"));
  } catch {
    return [];
  }
}
export function saveMyChords(list: MyChord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MY_CHORDS_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable: the chord still plays for this visit */
  }
}

export interface GeneratorHarmony {
  output: GeneratorOutput;
  chord: string;
  inversion: number;
  preset: string | null;
  /** A chord built by hand (semitones from the root); used while no preset is chosen. */
  custom?: number[];
  arp: SynthPatch["arp"];
}
export const defaultGeneratorHarmony = (): GeneratorHarmony => ({
  output: "notes",
  chord: "minor",
  inversion: 0,
  preset: null,
  arp: { on: true, rate: 2, direction: "up", octaves: 1, gate: 0.75, rhythm: "", notes: [] },
});
function generatorVoicingPitches(
  root: number,
  intervals: readonly number[],
  inversion: number,
): number[] {
  return intervals
    .map((iv, i) => Math.min(127, Math.max(0, root + iv + (i < inversion ? 12 : 0))))
    .sort((a, b) => a - b);
}

export function generatorChordPitches(root: number, chord: string, inversion: number): number[] {
  const recipe = GENERATOR_CHORDS.find((c) => c.id === chord) ?? GENERATOR_CHORDS[0];
  return generatorVoicingPitches(root, recipe.intervals, inversion);
}

function generatorHarmonyPitches(root: number, harmony: GeneratorHarmony): number[] {
  const preset = generatorChordPreset(harmony.preset);
  if (preset) return generatorVoicingPitches(root, preset.intervals, harmony.inversion);
  if (harmony.custom && harmony.custom.length > 1)
    return generatorVoicingPitches(root, cleanCustomChord(harmony.custom), harmony.inversion);
  return generatorChordPitches(root, harmony.chord, harmony.inversion);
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
      generatorHarmonyPitches(note.pitch, harmony).map((pitch, i) => ({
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
    const hit = arpHit(harmony.arp, generatorHarmonyPitches(root, harmony), tick);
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

/** Melody recipes are written two-bar phrases from the soul library; they load as editable notes. */
export const MELODY_PRESETS: BlgPreset[] = SOUL_MELODIES.map(
  ([id, label, style, bpm, root, octave, shuffle, text]): BlgPreset => ({
    id: `soul-melody-${id}`,
    label,
    genre: `Melodies · ${style}`,
    bpm,
    sound: style === "Detroit Electro" ? "Metro Pluck" : "Poly Synth Stage Piano",
    octave,
    pattern: {
      ...defaultBlgPattern(root),
      steps: 32,
      rate: "1/16" as const,
      minorness: 3,
      shuffle,
    },
    line: phraseLine(text),
  }),
);
export { phraseLine };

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
