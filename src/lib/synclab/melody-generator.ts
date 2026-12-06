import {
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

/** One step per token: "." rests, a number is semitones above the root, "7_4" holds for 4 steps. */
export function phraseLine(text: string): (BlgCell | null)[] {
  const line: (BlgCell | null)[] = [];
  for (const token of text.trim().split(/\s+/)) {
    if (token === ".") {
      line.push(null);
      continue;
    }
    const [iv, len] = token.split("_").map(Number);
    const steps = Math.max(1, len ?? 1);
    const start = line.length;
    line.push({
      iv: iv ?? 0,
      vel: start % 4 === 0 ? 0.9 : 0.72,
      len: steps,
      lane: start % 4 === 0 ? "on" : "off",
      tie: false,
    });
    for (let i = 1; i < steps; i++) line.push(null);
  }
  return line;
}

/**
 * Original two-bar phrases written in the Detroit electro, techno and ghetto tech idioms:
 * machine-tight 16ths, minor and phrygian riffs, octave jumps and stabs. They load as editable
 * notes, so every one can be reshaped by hand.
 */
const DETROIT_PHRASES: [string, string, string, number, number, number, string][] = [
  [
    "electro-sequence",
    "Techno City Sequence",
    "Detroit Electro",
    128,
    9,
    4,
    "0 . 12 0 . 0 10 . 0 . 12 0 . 7 . 10 0 . 12 0 . 0 10 . 3 . 15 3 . 5 7 .",
  ],
  [
    "electro-signal",
    "Open Channel",
    "Detroit Electro",
    126,
    2,
    4,
    "0_2 . 3 . 5_2 . . 7 . 5 . 3_2 . 0_2 . 3 . 5_2 . . 10 . 7 . 5_2 .",
  ],
  [
    "electro-arp",
    "Night Drive Arp",
    "Detroit Electro",
    130,
    9,
    4,
    "0 7 12 7 0 7 12 15 0 7 12 7 0 7 10 7 -4 3 8 3 -4 3 8 12 -2 5 10 5 -2 5 10 14",
  ],
  [
    "electro-android",
    "Android Phrygian",
    "Detroit Electro",
    132,
    4,
    4,
    "0 0 1 0 . 0 1 3 0 0 1 0 . 7 5 1 0 0 1 0 . 0 1 3 5 . 3 . 1 . 0 .",
  ],
  [
    "electro-robot-funk",
    "Robot Funk",
    "Detroit Electro",
    124,
    7,
    4,
    "0 . . 0 . 3 . 0 . 10 . 12 . . 7 . 0 . . 0 . 3 . 5 . 7 . 5 . 3 . -2",
  ],
  [
    "electro-orbit",
    "Orbit Lead",
    "Detroit Electro",
    128,
    0,
    5,
    "12_3 . 10_2 . 7_3 . 5_2 . 3_2 12_3 . 10_2 . 15_3 . 14_2 . 12_2",
  ],
  [
    "electro-future",
    "Future Shock Bleeps",
    "Detroit Electro",
    134,
    5,
    5,
    "0 . 7 . 0 12 . 7 0 . 7 . 3 15 . 10 0 . 7 . 0 12 . 7 5 . 12 . 8 . 7 5",
  ],
  ["techno-strings", "Motor City Strings", "Detroit Techno", 126, 9, 4, "7_8 8_8 10_8 7_4 5_4"],
  [
    "techno-stabs",
    "Hi-Tech Stabs",
    "Detroit Techno",
    130,
    2,
    4,
    ". . 0 . . 0 . . 0 . . 0 . 0 . . . . 3 . . 3 . . 3 . . 5 . 3 . .",
  ],
  [
    "techno-three-four",
    "Three Against Four",
    "Detroit Techno",
    128,
    5,
    4,
    "0 . 7 0 . 7 0 . 7 0 . 7 0 . 10 . 0 . 7 0 . 7 0 . 7 0 . 7 3 . 5 .",
  ],
  [
    "techno-warehouse",
    "Warehouse Hypnosis",
    "Detroit Techno",
    132,
    7,
    4,
    "0 12 . 0 . 12 0 . 0 12 . 0 . 10 0 . 0 12 . 0 . 12 0 . 0 15 . 0 . 14 12 .",
  ],
  [
    "techno-ninth",
    "Minor Ninth Pulse",
    "Detroit Techno",
    126,
    0,
    4,
    "0 3 7 10 14 10 7 3 0 3 7 10 14 10 7 3 -2 2 5 8 12 8 5 2 -2 2 5 8 12 8 5 2",
  ],
  [
    "techno-bells",
    "Belleville Bells",
    "Detroit Techno",
    124,
    9,
    5,
    "12 . . 7 . . 10 . 12 . . 7 . 3 5 . 12 . . 7 . . 10 . 15 . . 14 . 12 10 .",
  ],
  [
    "techno-river",
    "Riverfront Drift",
    "Detroit Techno",
    122,
    4,
    4,
    "0_3 . 7_2 . 10_3 . 7_2 . 5_2 0_3 . 7_2 . 12_3 . 10_2 . 7_2",
  ],
  [
    "ghetto-bounce",
    "Booty Bounce",
    "Ghetto Tech",
    156,
    0,
    4,
    "0 0 . 0 . 0 0 . 3 3 . 3 . 0 . . 0 0 . 0 . 0 0 . 5 5 . 3 . 0 . .",
  ],
  [
    "ghetto-riff",
    "Eight Mile Riff",
    "Ghetto Tech",
    158,
    4,
    4,
    "0 . 1 . 0 . 1 3 0 . 1 . 0 . -2 . 0 . 1 . 0 . 1 3 5 . 3 . 1 . 0 .",
  ],
  [
    "ghetto-jit",
    "Jit Stabs",
    "Ghetto Tech",
    152,
    7,
    4,
    "0 . . 0 . . 0 . 7 . . 7 . . 5 . 0 . . 0 . . 0 . 10 . . 10 . 7 5 .",
  ],
  [
    "ghetto-siren",
    "Fast Lane Siren",
    "Ghetto Tech",
    160,
    9,
    5,
    "12 10 12 10 12 10 7 . 12 10 12 10 12 15 12 . 12 10 12 10 12 10 7 . 5 7 5 7 10 7 5 .",
  ],
  [
    "ghetto-juke",
    "Juke Call",
    "Ghetto Tech",
    155,
    2,
    4,
    "0 . 0 12 . 0 . 12 0 . 0 12 . 10 7 . 0 . 0 12 . 0 . 12 3 . 3 15 . 12 10 .",
  ],
  [
    "ghetto-bleeps",
    "West Side Bleeps",
    "Ghetto Tech",
    150,
    5,
    4,
    "24 . . 19 . . 24 . . 19 . 22 . . 19 . 24 . . 19 . . 24 . 27 . 24 . 22 . 19 .",
  ],
  [
    "ghetto-hands",
    "Hands Up Hook",
    "Ghetto Tech",
    154,
    0,
    4,
    "12 . 12 . 10 . 7 7 . 7 10 . 12 . . . 12 . 12 . 10 . 7 7 . 5 7 . 3 . 0 .",
  ],
];
export const DETROIT_MELODY_PRESETS: BlgPreset[] = DETROIT_PHRASES.map(
  ([id, label, style, bpm, root, octave, text]) => {
    const base = defaultBlgPattern(root);
    return {
      id: `detroit-melody-${id}`,
      label,
      genre: `Melodies · ${style}`,
      bpm,
      sound: "Poly Synth Stage Piano",
      octave,
      pattern: { ...base, steps: 32, rate: "1/16" as const, minorness: 3 },
      line: phraseLine(text),
    };
  },
);
MELODY_PRESETS.push(...DETROIT_MELODY_PRESETS);

/**
 * Original two-bar phrases in other styles (house, hip-hop, soul, funk, synthwave, trance,
 * Latin & Afro, lo-fi & jazz, rock & pop). Same format as the Detroit phrases: 32 steps each.
 */
export const GENRE_PHRASES: [string, string, string, number, number, number, string][] = [
  [
    "house-organ",
    "Chicago Organ Stab",
    "House",
    124,
    0,
    4,
    "0 . . 0 . . 3 . 0 . . 0 . 7 . . 0 . . 0 . . 3 . 5 . . 5 . 3 . .",
  ],
  [
    "house-piano",
    "Piano House Lift",
    "House",
    126,
    0,
    4,
    "0 . 4 . 7 . 4 . 0 . 4 . 7 . 12 . -3 . 0 . 4 . 0 . -3 . 0 . 4 . 9 .",
  ],
  [
    "house-deep",
    "Deep House Keys",
    "House",
    120,
    9,
    4,
    "7 . . 10 . . 7 . . 5 . . 3 . . . 7 . . 10 . . 12 . . 10 . . 7 . . .",
  ],
  [
    "hiphop-boombap",
    "Boom Bap Keys",
    "Hip-Hop & Trap",
    90,
    2,
    4,
    "0 . . . 3 . . 5 . . 3 . 0 . . . -2 . . . 3 . . 5 . . 7 . 5 . 3 .",
  ],
  [
    "hiphop-bells",
    "Trap Bells",
    "Hip-Hop & Trap",
    140,
    1,
    5,
    "12 . . 12 . . 15 . 12 . . 10 . . 7 . 12 . . 12 . . 15 . 17 . . 15 . 12 . .",
  ],
  [
    "hiphop-dark",
    "Dark Trap Keys",
    "Hip-Hop & Trap",
    144,
    6,
    4,
    "0 . 1 . 0 . . . 7 . 8 . 7 . . . 0 . 1 . 0 . . . 5 . 3 . 1 . 0 .",
  ],
  [
    "soul-run",
    "Slow Jam Run",
    "R&B & Soul",
    72,
    5,
    4,
    "0 . 2 . 4 . 7 . 9 . 7 . 4 . . . 0 . 2 . 4 . 7 . 11 . 9 . 7 . . .",
  ],
  [
    "soul-answer",
    "Motown Answer",
    "R&B & Soul",
    112,
    7,
    4,
    "7 . 9 . 7 . 4 . 0 . . . . . 4 . 7 . 9 . 7 . 4 . 2 . . . . . 0 .",
  ],
  [
    "soul-lean",
    "Neo Soul Lean",
    "R&B & Soul",
    84,
    3,
    4,
    "0 . . 3 . 7 . 10 . . 14 . 10 . . . -2 . . 2 . 5 . 9 . . 12 . 9 . . .",
  ],
  [
    "funk-clav",
    "Clav Scratch",
    "Funk",
    104,
    4,
    4,
    "0 0 . 0 . 3 . 0 . 0 5 . 3 . 0 . 0 0 . 0 . 3 . 0 . 7 5 . 3 . -2 .",
  ],
  [
    "funk-worm",
    "Funk Worm",
    "Funk",
    100,
    2,
    4,
    "12 . 10 12 . 7 . 10 . 12 . . 15 . 12 . 12 . 10 12 . 7 . 10 . 5 . . 7 . 3 .",
  ],
  [
    "funk-horns",
    "Horn Hits",
    "Funk",
    108,
    9,
    4,
    "0 . . . . . 7 7 . 7 . . . . . . 0 . . . . . 10 10 . 7 . 5 . . . .",
  ],
  [
    "wave-arp",
    "Neon Arp",
    "Synthwave",
    100,
    9,
    4,
    "0 7 12 7 0 7 12 7 -4 3 8 3 -4 3 8 3 -2 5 10 5 -2 5 10 5 -5 2 7 2 -5 2 7 2",
  ],
  [
    "wave-drive",
    "Night Drive Lead",
    "Synthwave",
    96,
    4,
    4,
    "12 . . . 10 . 7 . . . 5 . 7 . . . 12 . . . 14 . 15 . . . 14 . 10 . . .",
  ],
  [
    "wave-arcade",
    "Arcade Hook",
    "Synthwave",
    118,
    0,
    4,
    "0 . 12 . 7 . 12 . 3 . 15 . 10 . 15 . 5 . 17 . 12 . 17 . 7 . 19 . 14 . 12 .",
  ],
  [
    "trance-pluck",
    "Uplift Pluck",
    "Trance",
    138,
    9,
    4,
    "0 . 7 . 12 . 7 . 0 . 7 . 15 . 7 . 0 . 7 . 14 . 7 . 0 . 7 . 12 . 10 .",
  ],
  [
    "trance-gate",
    "Gate Runner",
    "Trance",
    136,
    6,
    4,
    "0 0 0 . 0 0 0 . 3 3 3 . 3 3 3 . 5 5 5 . 5 5 5 . 7 7 7 . 10 10 7 .",
  ],
  [
    "trance-sunrise",
    "Sunrise Lead",
    "Trance",
    134,
    2,
    5,
    "7 . . 7 . . 8 . 7 . . 5 . . 3 . 7 . . 7 . . 8 . 10 . . 8 . . 7 .",
  ],
  [
    "latin-montuno",
    "Montuno Piano",
    "Latin & Afro",
    96,
    0,
    4,
    "0 . 4 7 . 4 . 7 . 4 7 . 4 . 0 . 2 . 5 9 . 5 . 9 . 5 9 . 5 . 2 .",
  ],
  [
    "latin-afro",
    "Afrobeat Guitar Line",
    "Latin & Afro",
    108,
    7,
    4,
    "7 . 9 . . 7 . 4 . 7 . . 4 . 2 . 7 . 9 . . 7 . 4 . 2 . . 4 . 0 .",
  ],
  [
    "latin-dembow",
    "Dembow Hook",
    "Latin & Afro",
    94,
    11,
    4,
    "0 . . 3 . . 5 . 0 . . 3 . . 7 . 0 . . 3 . . 5 . 8 . . 7 . . 5 .",
  ],
  [
    "lofi-lullaby",
    "Lo-Fi Lullaby",
    "Lo-Fi & Jazz",
    78,
    5,
    4,
    "4 . . . 7 . . . 11 . . 9 . . 7 . 4 . . . 7 . . . 2 . . 4 . . 0 .",
  ],
  [
    "lofi-blue",
    "Blue Note Lick",
    "Lo-Fi & Jazz",
    88,
    0,
    4,
    "0 . 3 . 5 6 7 . 10 . 7 . 5 . 3 . 0 . 3 . 5 6 7 . 12 . 10 . 7 . . .",
  ],
  [
    "lofi-rhodes",
    "Late Night Keys",
    "Lo-Fi & Jazz",
    82,
    10,
    4,
    "0 . . 4 . . 7 . . 11 . . 7 . . . -1 . . 2 . . 5 . . 9 . . 5 . . .",
  ],
  [
    "rock-riff",
    "Stadium Riff",
    "Rock & Pop",
    120,
    4,
    4,
    "0 . 0 . 3 . 0 . 5 . 0 . 6 5 3 . 0 . 0 . 3 . 0 . 5 . 7 . 5 3 0 .",
  ],
  [
    "rock-pop",
    "Pop Hook",
    "Rock & Pop",
    116,
    0,
    4,
    "4 . 4 . 2 . 0 . 4 . 7 . . . . . 5 . 5 . 4 . 2 . 4 . 0 . . . . .",
  ],
  [
    "rock-ballad",
    "Power Ballad",
    "Rock & Pop",
    70,
    7,
    4,
    "0 . . . 7 . . . 5 . . . 4 . 2 . 0 . . . 7 . . . 9 . . . 7 . 5 .",
  ],
];
MELODY_PRESETS.push(
  ...GENRE_PHRASES.map(([id, label, style, bpm, root, octave, text]): BlgPreset => ({
    id: `genre-melody-${id}`,
    label,
    genre: `Melodies · ${style}`,
    bpm,
    sound: "Poly Synth Stage Piano",
    octave,
    pattern: { ...defaultBlgPattern(root), steps: 32, rate: "1/16" as const, minorness: 0 },
    line: phraseLine(text),
  })),
);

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
