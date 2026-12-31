/**
 * Ready-made settings for Melody Match's preset menus (pure, tested). A preset only sets the
 * controls already on the panel, so loading one and turning the knobs are the same thing.
 */
import { MELODY_PRESETS } from "./melody-generator";
import { blgNotes } from "./bassline-player";
import { arpeggio, detectKey, type DrumStyleId, type Melody } from "./melody-match";
import { DETROIT_ARPS } from "./arp-pattern";
import type { VoiceControls, VoiceStyleId } from "./melody-match-render";
import { SYNTH_PRESETS, applyPreset } from "./presets";
import type { DrumKitId, SynthPatch } from "./types";

export interface MatchPreset<T> {
  id: string;
  name: string;
  data: T;
}
export type SynthPart = "chords" | "answer" | "arp" | "stabs" | "fx" | "bass" | "lead";
/** The sound and shape of one added synth part. */
export interface SynthSet {
  sound: string;
  octave: number;
  /** filter cutoff in Hz */
  cutoff: number;
  attack: number;
  release: number;
  resonance: number;
  decay: number;
  sustain: number;
  /** how far the filter envelope opens the filter, Hz */
  envAmount: number;
  drive: number;
  /** unison detune in cents */
  detune: number;
  glide: number;
  chorus: number;
  delay: number;
  reverb: number;
  /** the sound's own volume, 0..1.5 */
  level: number;
}
export type SynthControl = Exclude<keyof SynthSet, "sound">;
export type VoiceSet = VoiceControls & { voice: VoiceStyleId };
export interface DrumSet {
  kits?: Record<string, DrumKitId>;
  style: DrumStyleId;
  /** which version of the style's beat ("Another one" count) */
  seed: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Brightness knob position 0..1 for 60 Hz..18 kHz. */
export const cutoffPos = (hz: number) => Math.log(hz / 60) / Math.log(300);
export const cutoffHz = (pos: number) => 60 * Math.pow(300, pos);

/** Which sound engine a sound plays through; each one answers to different controls. */
type Engine = "synth" | "granular" | "guitar" | "modular";
const ALL_CONTROLS: readonly SynthControl[] = [
  "octave",
  "level",
  "cutoff",
  "resonance",
  "envAmount",
  "drive",
  "attack",
  "decay",
  "sustain",
  "release",
  "detune",
  "glide",
  "chorus",
  "delay",
  "reverb",
];
const ENGINE_CONTROLS: Record<Engine, readonly SynthControl[]> = {
  synth: ALL_CONTROLS,
  granular: ["octave", "level", "cutoff", "resonance", "attack", "release"],
  guitar: ["octave", "cutoff", "drive", "sustain", "release"],
  modular: ["octave"],
};
const made = new Map<string, { engine: Engine; set: SynthSet }>();
function soundInfo(sound: string) {
  const hit = made.get(sound);
  if (hit) return hit;
  const p = applyPreset(sound);
  const engine: Engine = p.granular
    ? "granular"
    : p.guitar
      ? "guitar"
      : p.modular
        ? "modular"
        : "synth";
  const set: SynthSet = {
    sound,
    octave: 0,
    cutoff: clamp(p.granular?.cutoff ?? (p.guitar ? cutoffHz(p.guitar.tone) : p.cutoff), 60, 18000),
    attack: clamp(p.granular?.attack ?? p.amp.attack, 0, 2),
    release: clamp(p.granular?.release ?? p.guitar?.release ?? p.amp.release, 0.02, 4),
    resonance: clamp(p.granular?.resonance ?? p.resonance, 0, 28),
    decay: clamp(p.amp.decay, 0.01, 3),
    sustain: clamp(p.guitar?.sustain ?? p.amp.sustain, 0, 1),
    envAmount: clamp(p.filterEnv.amount, -6000, 6000),
    drive: clamp(p.guitar?.drive ?? p.drive, 0, 1),
    detune: clamp(p.unison.detune, 0, 60),
    glide: clamp(p.glide, 0, 0.5),
    chorus: clamp(p.fx.chorus, 0, 1),
    delay: clamp(p.fx.delay, 0, 1),
    reverb: clamp(p.fx.reverb, 0, 1),
    level: clamp(p.granular?.level ?? p.master?.level ?? 1, 0, 1.5),
  };
  const info = { engine, set };
  made.set(sound, info);
  return info;
}
/** A sound exactly as it was made: the knobs start from the sound's own values. */
export const synthSet = (sound: string): SynthSet => ({ ...soundInfo(sound).set });
/** The knobs this sound answers to (its engine decides), so no knob is shown that does nothing. */
export const synthControls = (sound: string): readonly SynthControl[] =>
  ENGINE_CONTROLS[soundInfo(sound).engine];
/** Settings saved before a control existed take that control from the sound itself. */
export const fillSynthSet = (data: Partial<SynthSet> & { sound: string }): SynthSet => ({
  ...synthSet(data.sound),
  ...data,
});
/** The playable sound for a part: the chosen sound with the panel's knobs applied. */
export function matchPatch(set: SynthSet): SynthPatch {
  const p = applyPreset(set.sound);
  // Melody Match writes the part's rhythm as notes. A sound preset's own arpeggiator must not
  // re-sequence those notes, or choosing a sound can change the heard speed of the part.
  p.arp = { ...p.arp, on: false };
  if (p.modular) return p;
  if (p.granular)
    return {
      ...p,
      granular: {
        ...p.granular,
        cutoff: clamp(set.cutoff, 80, 18000),
        resonance: clamp(set.resonance, 0.1, 18),
        attack: Math.max(0.002, set.attack),
        release: set.release,
        level: set.level,
      },
    };
  if (p.guitar)
    return {
      ...p,
      guitar: {
        ...p.guitar,
        tone: clamp(cutoffPos(set.cutoff), 0, 1),
        sustain: set.sustain,
        drive: set.drive,
        release: clamp(set.release, 0.03, 2),
      },
    };
  // Detune is only heard with more than one voice: turning it up switches the second one on.
  const voices =
    Math.abs(set.detune - p.unison.detune) > 1e-6 ? Math.max(2, p.unison.voices) : p.unison.voices;
  return {
    ...p,
    cutoff: set.cutoff,
    resonance: set.resonance,
    drive: set.drive,
    glide: set.glide,
    amp: { attack: set.attack, decay: set.decay, sustain: set.sustain, release: set.release },
    filterEnv: { ...p.filterEnv, amount: set.envAmount },
    unison: { ...p.unison, voices, detune: set.detune },
    fx: { ...p.fx, chorus: set.chorus, delay: set.delay, reverb: set.reverb },
    master: { level: set.level, tune: p.master?.tune ?? 0 },
  };
}

/** Every synth sound in the app, grouped by its category, with a part's own kinds of sound first. */
const SKIP_CATEGORY = /Template/;
export function allSounds(first: readonly string[] = []): { category: string; names: string[] }[] {
  const groups = new Map<string, string[]>();
  for (const cat of first) groups.set(cat, []);
  for (const p of SYNTH_PRESETS) {
    if (SKIP_CATEGORY.test(p.category)) continue;
    const list = groups.get(p.category) ?? [];
    if (!list.includes(p.name)) list.push(p.name);
    groups.set(p.category, list);
  }
  return [...groups]
    .filter(([, names]) => names.length)
    .map(([category, names]) => ({ category, names }));
}

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
type SynthRow = [
  name: string,
  sound: string,
  octave?: number,
  bright?: number,
  attack?: number,
  release?: number,
];
/** bright multiplies the sound's own brightness; attack/release replace its own when given. */
const synths = (rows: SynthRow[]): MatchPreset<SynthSet>[] =>
  rows.map(([name, sound, octave = 0, bright = 1, attack, release]) => {
    const base = synthSet(sound);
    return {
      id: slug(name),
      name,
      data: {
        ...base,
        octave,
        cutoff: clamp(base.cutoff * bright, 60, 18000),
        ...(attack !== undefined ? { attack } : {}),
        ...(release !== undefined ? { release } : {}),
      },
    };
  });

export const SYNTH_MATCH_PRESETS: Record<SynthPart, MatchPreset<SynthSet>[]> = {
  chords: synths([
    ["Warehouse Pad", "Warehouse Pad"],
    ["Detroit Chord Stab", "SYNCE 4 Detroit Chord Stab"],
    ["Motor City Strings", "SYNCE 4 Motor City Strings"],
    ["Slow Glass Swell", "Glass Pad", 0, 0.8, 0.6, 2.5],
    ["Dark Low Drone", "Dark Drone", -1, 0.6],
    ["Rhodes Soul Chords", "Rhodes Soul"],
    ["Gospel Organ", "Gospel Organ"],
    ["Dub Echo Stab", "SYNCE 4 Dub Echo Stab"],
    ["Juno Chorus Pad", "Juno Style Chorus Pad"],
    ["Bright Horn Section", "Horn Section", 1, 1.3],
    ["Muted House Stab", "SYNCE 4 Muted House Stab", 0, 0.7],
    ["Choir Air", "Choir Air", 0, 1, 0.3, 2],
    ["Dark Lab Pad", "Dark Lab Pad"],
    ["Midnight Choir Pad", "Midnight Choir Pad"],
    ["Cold Storage Pad", "Cold Storage Pad"],
    ["Black Glass Pad", "Black Glass Pad"],
    ["Underground Swell", "Underground Swell Pad"],
    ["Night Shift Pad", "Night Shift Pad"],
    ["Deep Dark Drone Pad", "Dark Drone Pad", 0, 0.8],
    ["Submerged Dark Pad", "Submerge Pad", -1, 0.6, 1.2, 3],
  ]),
  answer: synths([
    ["Bell Pluck", "Bell Pluck"],
    ["Whistle Lead", "Whistle Lead", 1],
    ["Glide Mono Lead", "Mono Glide Lead"],
    ["Soft Flute", "Breathy Flute"],
    ["Low Square Caller", "Square Caller", -1, 0.8],
    ["Kalimba", "Kalimba"],
    ["Music Box High", "Music Box", 1],
    ["Vocal Lead", "Vocal Lead"],
    ["Funk Lead", "ARP Odyssey Style Funk Lead"],
    ["Soft Sax", "Soft Sax", -1],
    ["Dark Mono Lead", "Dark Mono Lead", 0, 0.7],
    ["Clav Funk", "Clav Funk"],
  ]),
  arp: synths([
    ["Metro Pluck", "Metro Pluck"],
    ["Night Arp", "Night Arp"],
    ["Motor City Sequence", "Motor City Sequence"],
    ["Sparkle High", "Sparkle Arp", 1, 1.3],
    ["Low Driving 16ths", "Driving 16ths", -1],
    ["Glass Arp", "Glass Arp"],
    ["Chip Arp", "Chip Arp"],
    ["Bubble Arp", "Bubble Arp"],
    ["Short Marimba", "Marimba Pluck", 0, 1, 0.001, 0.12],
    ["Berlin School", "Berlin School"],
    ["Metallic Ping", "Metallic Ping", 1],
    ["Muted Stepper", "Cass Corridor Stepper", 0, 0.6],
  ]),
  stabs: synths([
    ["Detroit Chord Stab", "SYNCE 4 Detroit Chord Stab"],
    ["Warehouse Stab", "SYNCE 4 Warehouse Stab"],
    ["Brass Punch", "SYNCE 4 Brass Punch Stab"],
    ["Electro Needle", "SYNCE 4 Electro Needle Stab"],
    ["Muted House Stab", "SYNCE 4 Muted House Stab"],
    ["Dub Echo Stab", "SYNCE 4 Dub Echo Stab"],
    ["Detroit Stab", "Detroit Stab"],
    ["Brass Stab", "Brass Stab"],
    ["Rave Stab", "Rave Stab"],
    ["Poly Synth Stab", "Poly Synth Stab"],
    ["Acid Stab", "TD-3 Stab"],
    ["Hoover Hit", "Hoover Rave", 0, 0.9, 0.001, 0.18],
  ]),
  fx: synths([
    ["Riser FX", "Riser FX"],
    ["Downlifter", "Downlifter"],
    ["Sci-Fi Sweep", "Sci-Fi Sweep"],
    ["Noise Wash", "Noise Wash"],
    ["Siren Alarm", "Siren Alarm"],
    ["Factory Impact", "Assembly Line", 0, 0.7, 0.001, 0.12],
    ["Robot Zap", "Vocoder Bot", 1, 1.4, 0.001, 0.12],
    ["Hoover Sweep", "Hoover Rave", 0, 0.8, 0.8, 1.8],
    ["Rave Impact", "Rave Stab", 0, 1.2],
    ["Digital Drop", "Chiptune Blip", -1, 0.7, 0.001, 0.4],
    ["Electro Bleep", "Electro Bleep", 1],
    ["Submerged Atmosphere", "Submerge Pad", -1, 0.7, 1.5, 3],
  ]),
  bass: synths([
    ["Electro Tech Bass", "Electro Tech Bass"],
    ["Techno City Bass", "Techno City Bass"],
    ["Robot Funk Bass", "Robot Funk Bass"],
    ["Machine Sub Pluck", "Machine Sub Pluck"],
    ["Cyber Glide Bass", "Cyber Glide Bass"],
    ["Ghetto Tech Bass", "Ghetto Tech Bass"],
    ["Deep Sub", "Sub Pressure"],
    ["Round Funk Bass", "Round Bass"],
    ["Analog Mono Bass", "Analog Mono Bass"],
    ["Punch Bass", "Punch Bass"],
    ["Dark Tech Bass", "Electro Tech Bass", 0, 0.6],
    ["Sine Thump", "Sine Thump Bass"],
  ]),
  lead: synths([
    ["Cybotron Lead", "Cybotron Lead"],
    ["Electro Bleep", "Electro Bleep"],
    ["Dark Mono Lead", "Dark Mono Lead"],
    ["Funk Lead", "ARP Odyssey Style Funk Lead"],
    ["Glide Mono Lead", "Mono Glide Lead"],
    ["Bell Pluck", "Bell Pluck"],
    ["Talkbox Vox", "Talkbox Vox"],
    ["Clav Funk", "Clav Funk"],
    ["Rhodes Soul", "Rhodes Soul"],
    ["Whistle Lead High", "Whistle Lead", 1],
    ["Square Caller", "Square Caller"],
    ["Vocal Lead", "Vocal Lead"],
  ]),
};

const voices = (
  rows: [
    name: string,
    voice: VoiceStyleId,
    octave: number,
    bright: number,
    vibrato: number,
    breath: number,
  ][],
): MatchPreset<VoiceSet>[] =>
  rows.map(([name, voice, octave, bright, vibrato, breath]) => ({
    id: slug(name),
    name,
    data: { voice, octave, bright, vibrato, breath },
  }));
export const VOICE_MATCH_PRESETS = voices([
  ["Clear Singer", "ah", 0, 1, 0.5, 0.5],
  ["Soft Choir Oo", "oo", 0, 0.7, 0.3, 0.8],
  ["High Soprano", "ee", 1, 1, 0.7, 0.3],
  ["Low Tenor", "oh", -1, 0.8, 0.4, 0.4],
  ["Dark Hum", "oo", -1, 0.45, 0.2, 0.6],
  ["Shaky Diva", "ah", 0, 0.9, 1, 0.5],
  ["Airy Whisper", "ah", 0, 0.75, 0.1, 1],
  ["Straight Tone", "ee", 0, 0.85, 0, 0.2],
  ["Robot", "robot", 0, 1, 0.5, 0.5],
  ["Deep Robot", "robot", -1, 0.7, 0.5, 0.5],
  ["Tin Robot", "robot", 1, 0.55, 0.5, 0.5],
  ["Muffled Robot", "robot", 0, 0.35, 0.5, 0.5],
]);

const drums = (rows: [name: string, style: DrumStyleId, seed: number][]): MatchPreset<DrumSet>[] =>
  rows.map(([name, style, seed]) => ({ id: slug(name), name, data: { style, seed, kits: {} } }));
export const DRUM_MATCH_PRESETS = drums([
  ["Detroit Booty", "ghettotech", 0],
  ["Booty Roll", "ghettotech", 1],
  ["Fast Hands", "ghettotech", 2],
  ["Electro Strut", "electro", 0],
  ["Robot Break", "electro", 1],
  ["Deep House", "house", 0],
  ["Jacking House", "house", 1],
  ["Warehouse Techno", "techno", 0],
  ["Ride Out Techno", "techno", 1],
  ["Bass Boom", "miamibass", 0],
  ["Footwork Skip", "juke", 0],
  ["Footwork Stutter", "juke", 2],
  ["Dusty Boom Bap", "boombap", 0],
  ["Swung Boom Bap", "boombap", 1],
  ["Trap Hats", "trap", 0],
  ["Trap Rolls", "trap", 1],
  ["Tight Funk", "funk", 0],
  ["Ghost Note Funk", "funk", 1],
  ["Mirror Ball", "disco", 0],
  ["Jungle Roller", "dnb", 0],
  ["2-Step Skip", "garage", 0],
  ["Dembow", "reggaeton", 0],
  ["Lagos Groove", "afrobeat", 0],
  ["Broken Beat", "breaks", 0],
  ["Slow Motion", "halftime", 0],
]);

/** Whether two settings are the same (numbers within a hair, so knob rounding doesn't matter). */
export function sameSettings(a: object, b: object): boolean {
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const keys = Object.keys(x);
  if (keys.length !== Object.keys(y).length) return false;
  return keys.every((k) => {
    const p = x[k];
    const q = y[k];
    if (typeof p === "number" && typeof q === "number")
      return Math.abs(p - q) <= 1e-6 * Math.max(1, Math.abs(p), Math.abs(q));
    if (p && q && typeof p === "object" && typeof q === "object") return sameSettings(p, q);
    return p === q;
  });
}

export const MATCH_STARTERS = [
  ...MELODY_PRESETS,
  ...DETROIT_ARPS.map((p) => ({ id: `arp:${p.id}`, label: `Arpeggio · ${p.label}` })),
];
/** Existing original, played-feel recipes become ordinary editable notes, in the current meter. */
export function matchStarter(id: string, barSteps: number): Melody {
  const arpIndex = DETROIT_ARPS.findIndex((p) => `arp:${p.id}` === id);
  if (arpIndex >= 0) {
    const melody = matchStarter(MELODY_PRESETS[0]?.id ?? "", barSteps);
    return { ...melody, notes: arpeggio(melody, detectKey(melody.notes), Math.max(1, barSteps), arpIndex) };
  }
  const recipe = MELODY_PRESETS.find((p) => p.id === id) ?? MELODY_PRESETS[0];
  if (!recipe) throw new Error("No melody recipes available");
  const steps = Math.max(1, barSteps) * 2;
  return {
    steps,
    notes: blgNotes(
      { ...recipe.pattern, edits: recipe.line ?? null },
      { bars: 2, barSteps: Math.max(1, barSteps), octave: recipe.octave },
    ),
  };
}
