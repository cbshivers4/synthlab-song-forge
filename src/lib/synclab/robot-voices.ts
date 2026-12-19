/**
 * Ready-made voices for the Robot Voice Generator. Each one is only a set of the generator's own
 * controls, so loading a voice and turning the knobs yourself always agree.
 */
import {
  DEFAULT_ROBOT_VOICE,
  ROBOT_CHORDS,
  ROBOT_MELODIES,
  ROBOT_RANGES,
  ROBOT_WAVES,
  normalizeRobotVoice,
  type RobotVoice,
} from "./robot-speech";

export interface RobotVoicePreset {
  id: string;
  name: string;
  group: string;
  voice: RobotVoice;
}

const group = (name: string, list: [string, Partial<RobotVoice>][]): RobotVoicePreset[] =>
  list.map(([label, v]) => ({
    id: label.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    name: label,
    group: name,
    voice: normalizeRobotVoice({ ...DEFAULT_ROBOT_VOICE, ...v }),
  }));

export const ROBOT_VOICES: RobotVoicePreset[] = [
  ...group("Talking chips", [
    ["Speech Chip", { note: 45, grit: 0.3 }],
    ["Calculator", { note: 57, size: 1.15, grit: 0.5, speed: 1.1 }],
    ["Learning Toy", { note: 52, size: 1.22, grit: 0.6, bright: 0.7 }],
    ["Operator", { note: 48, bright: 0.75 }],
    ["Announcer", { wave: "saw", note: 43, size: 0.95, melody: "fall" }],
    ["Station Master", { wave: "square", note: 40, speed: 0.9 }],
    ["Number Station", { note: 50, speed: 0.78, grit: 0.2, bright: 0.45 }],
    ["Arcade Cabinet", { wave: "square", note: 60, grit: 0.7, speed: 1.2 }],
    ["Clean Android", { wave: "saw", note: 47, bright: 0.8 }],
  ]),
  ...group("Vocoder chords", [
    ["Minor Choir", { wave: "saw", chord: "minor", note: 52, bright: 0.8 }],
    ["Major Choir", { wave: "saw", chord: "major", note: 52, bright: 0.8 }],
    ["Octave Machine", { wave: "saw", chord: "octave", note: 45, bright: 0.85 }],
    ["Fifth Machine", { wave: "saw", chord: "fifth", note: 47, bright: 0.8 }],
    ["Seventh Signal", { wave: "saw", chord: "min7", note: 50, bright: 0.75 }],
    ["Sus Robot", { wave: "saw", chord: "sus", note: 50, bright: 0.8 }],
    ["Wide Wall", { wave: "saw", chord: "wide", note: 48, bright: 0.9 }],
    ["Sub Chord", { wave: "saw", chord: "sub", note: 45, bright: 0.7 }],
    ["Hollow Choir", { wave: "square", chord: "minor", note: 55, bright: 0.7 }],
    ["Glass Choir", { wave: "saw", chord: "major", note: 64, size: 1.2, bright: 1 }],
    ["Night Drive Chord", { wave: "saw", chord: "min7", note: 45, vibrato: 0.3, speed: 0.9 }],
    ["Pulse Choir", { wave: "pulse", chord: "minor", note: 50, bright: 0.85 }],
  ]),
  ...group("Deep machines", [
    ["Mainframe", { wave: "saw", note: 33, size: 0.78, speed: 0.85 }],
    ["Giant", { note: 28, size: 0.68, speed: 0.8, bright: 0.7 }],
    ["Overlord", { wave: "saw", note: 31, size: 0.75, ring: 0.35 }],
    ["Basement", { wave: "square", chord: "sub", note: 38, size: 0.8 }],
    ["Sub Commander", { wave: "saw", chord: "sub", note: 36, size: 0.85, metal: 0.3 }],
    ["Reactor", { note: 30, size: 0.72, metal: 0.55, speed: 0.9 }],
    ["Bass Voice", { wave: "saw", note: 36, size: 0.9, bright: 0.5 }],
  ]),
  ...group("Small robots", [
    ["Pocket Droid", { note: 64, size: 1.3, speed: 1.2 }],
    ["Toy Robot", { wave: "square", note: 67, size: 1.4, speed: 1.3 }],
    ["Helper Bot", { wave: "saw", note: 60, size: 1.2, melody: "question" }],
    ["Chirp", { note: 72, size: 1.45, speed: 1.4, vibrato: 0.3 }],
    ["Kid Android", { wave: "saw", note: 62, size: 1.3, melody: "up" }],
    ["Tiny Choir", { wave: "saw", chord: "major", note: 69, size: 1.4, speed: 1.15 }],
  ]),
  ...group("Aliens & strange", [
    ["Ring Trooper", { note: 45, ring: 0.8 }],
    ["Tin Commander", { note: 43, ring: 0.5, metal: 0.4 }],
    ["Whisper Ghost", { wave: "noise", bright: 0.9 }],
    ["Dark Whisper", { wave: "noise", size: 0.75, metal: 0.3, speed: 0.85 }],
    ["Metal Tube", { wave: "saw", note: 45, metal: 0.8 }],
    ["Saucer", { wave: "saw", note: 55, vibrato: 0.9, melody: "rise" }],
    ["Insect", { wave: "square", note: 69, size: 1.45, ring: 0.4, speed: 1.3 }],
    ["Wobble Android", { note: 50, vibrato: 1 }],
    ["Hive Mind", { wave: "saw", chord: "wide", note: 40, ring: 0.3, metal: 0.25 }],
  ]),
  ...group("Melodic", [
    ["Falling Android", { wave: "saw", note: 50, melody: "fall" }],
    ["Rising Signal", { wave: "saw", note: 45, melody: "rise" }],
    ["Climber", { wave: "saw", note: 45, melody: "up", bright: 0.8 }],
    ["Descender", { wave: "saw", note: 45, melody: "down", bright: 0.8 }],
    ["Scale Singer", { wave: "saw", note: 48, melody: "steps" }],
    ["Octave Jumper", { note: 45, melody: "jump" }],
    ["Chant", { wave: "saw", chord: "fifth", note: 45, melody: "two" }],
    ["Riff Speaker", { note: 45, melody: "electro", bright: 0.75 }],
    ["Riff Choir", { wave: "saw", chord: "octave", note: 45, melody: "electro", bright: 0.85 }],
  ]),
  ...group("Broken & lo-fi", [
    ["Low Battery", { note: 40, speed: 0.7, grit: 0.5, melody: "fall" }],
    ["Crushed", { wave: "saw", note: 48, grit: 1 }],
    ["Old Tape Robot", { note: 47, grit: 0.4, vibrato: 0.4, bright: 0.4 }],
    ["Glitch Unit", { wave: "square", note: 52, grit: 0.8, ring: 0.3 }],
    ["Fast Forward", { note: 57, speed: 1.9, size: 1.2 }],
    ["Slow Motion", { wave: "saw", note: 40, speed: 0.55, size: 0.85 }],
    ["Telephone Robot", { note: 50, grit: 0.35, bright: 0.25, size: 1.1 }],
  ]),
];

export const ROBOT_VOICE_GROUPS = [...new Set(ROBOT_VOICES.map((v) => v.group))];
export const robotVoiceById = (id: string) => ROBOT_VOICES.find((v) => v.id === id);

/** A new voice from a number: the same number always gives the same voice. */
export function randomRobotVoice(seed: number): RobotVoice {
  let s = (Math.floor(seed) >>> 0) * 2654435761 + 1013904223;
  const next = () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0x100000000;
  };
  const pick = <T>(list: readonly T[]) => list[Math.floor(next() * list.length)] as T;
  const between = (key: keyof typeof ROBOT_RANGES, lo = 0, hi = 1) => {
    const [a, b] = ROBOT_RANGES[key];
    return a + (b - a) * (lo + (hi - lo) * next());
  };
  // Effects are left off more often than on, so most new voices stay easy to understand.
  const sometimes = (key: keyof typeof ROBOT_RANGES, chance: number) =>
    next() < chance ? between(key, 0.2, 0.9) : 0;
  return normalizeRobotVoice({
    wave: pick(ROBOT_WAVES.filter((w) => w.id !== "noise")).id,
    chord: pick(ROBOT_CHORDS).id,
    melody: pick(ROBOT_MELODIES).id,
    note: 33 + Math.floor(next() * 36),
    size: between("size", 0.15, 0.85),
    speed: between("speed", 0.2, 0.55),
    bright: between("bright", 0.4, 1),
    vibrato: sometimes("vibrato", 0.25),
    metal: sometimes("metal", 0.25),
    ring: sometimes("ring", 0.15),
    grit: sometimes("grit", 0.3),
  });
}

const NOTES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
/** 45 → "A2". */
export const robotNoteName = (midi: number) =>
  `${NOTES[((Math.round(midi) % 12) + 12) % 12]}${Math.floor(Math.round(midi) / 12) - 1}`;

/** Seconds per grid slot for "words on the beat" (0 = natural speech timing). */
export const ROBOT_GRIDS = [
  { id: "free", label: "Natural speech", beats: 0 },
  { id: "16", label: "Each word on a 1/16 step", beats: 0.25 },
  { id: "8", label: "Each word on a 1/8 step", beats: 0.5 },
  { id: "4", label: "One word per beat", beats: 1 },
] as const;
export type RobotGridId = (typeof ROBOT_GRIDS)[number]["id"];
export const robotGridSeconds = (id: RobotGridId, bpm: number) =>
  (ROBOT_GRIDS.find((g) => g.id === id)?.beats ?? 0) * (60 / Math.min(300, Math.max(30, bpm)));
