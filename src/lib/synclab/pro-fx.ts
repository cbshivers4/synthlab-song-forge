import type { PluginInstance, PluginParam } from "./types";
import { fxReadings, isOfflineContext, onDispose, type FxHelpers } from "./fx-dsp";
import {
  COMP_DEFAULTS,
  DYNAMICS_COMP,
  DYNAMICS_LIMIT,
  LIMIT_DEFAULTS,
  dynamicsReady,
  ensureDynamics,
} from "./dynamics-core";

/**
 * Studio-grade devices: Precision Equalizer, Studio Compressor, True Peak Limiter, Multiband
 * Saturator, Vintage Tape Delay and Vintage Filter. Each builds a real signal path between one
 * input and one output node (insert size 2). The compressor and limiter run sample by sample in
 * an audio worklet (dynamics-core.ts); the others are built from oversampled Web Audio nodes.
 */
export const PRO_KINDS = [
  "preq",
  "studiocomp",
  "truepeak",
  "mbsat",
  "tapedelay",
  "vintagefilter",
] as const;
export type ProKind = (typeof PRO_KINDS)[number];
export const isProKind = (kind: string): kind is ProKind =>
  (PRO_KINDS as readonly string[]).includes(kind);
/** Kinds that need the dynamics worklet loaded before an offline render. */
export const usesDynamicsWorklet = (kind: string) => kind === "studiocomp" || kind === "truepeak";

export const PRO_DEVICES: [name: string, kind: ProKind][] = [
  ["Precision Equalizer", "preq"],
  ["Studio Compressor", "studiocomp"],
  ["True Peak Limiter", "truepeak"],
  ["Multiband Saturator", "mbsat"],
  ["Vintage Tape Delay", "tapedelay"],
  ["Vintage Filter", "vintagefilter"],
];

/** Tape delay: which of the three playback heads are on. */
export const TAPE_HEADS: readonly (readonly [number, number, number])[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [1, 1, 0],
  [0, 1, 1],
  [1, 0, 1],
  [1, 1, 1],
];
/** Tape delay: head 1 time in 16th steps for each Time Mode (0 = free, set by the Time knob). */
export const TAPE_SYNC_STEPS = [0, 1, 4 / 3, 2, 3, 4, 6] as const;

export const PRO_CHOICES: Record<string, readonly string[]> = {
  "preq:lcslope": ["12 dB", "24 dB"],
  "studiocomp:character": ["Clean", "Opto", "FET", "Vari-Mu"],
  "studiocomp:auto": ["Off", "On"],
  "truepeak:character": ["Transparent", "Punchy", "Loud"],
  "mbsat:style": ["Tape", "Tube", "Transistor", "Fold"],
  "tapedelay:heads": ["1", "2", "3", "1+2", "2+3", "1+3", "1+2+3"],
  "tapedelay:timemode": ["Free", "1/16", "1/8T", "1/8", "1/8 Dot", "1/4", "1/4 Dot"],
  "vintagefilter:model": ["Low 24", "Low 12", "Band", "High 24"],
  "vintagefilter:lfoshape": ["Sine", "Triangle", "Square", "Saw"],
};
export const PRO_WHOLE: string[] = [];

const p = (
  id: string,
  name: string,
  value: number,
  min: number,
  max: number,
  unit?: string,
): PluginParam => ({ id, name, value, min, max, ...(unit ? { unit } : {}) });

export const PRO_PARAMS: Record<ProKind, () => PluginParam[]> = {
  preq: () => [
    p("lsgain", "Low Shelf", 0, -18, 18, "dB"),
    p("b1gain", "Low Mid", 0, -18, 18, "dB"),
    p("b2gain", "Mid", 0, -18, 18, "dB"),
    p("b3gain", "High Mid", 0, -18, 18, "dB"),
    p("hsgain", "High Shelf", 0, -18, 18, "dB"),
    p("lowcut", "Low Cut", 20, 20, 600, "Hz"),
    p("highcut", "High Cut", 20000, 2000, 20000, "Hz"),
    p("output", "Output", 0, -18, 12, "dB"),
    p("lcslope", "Low Cut Slope", 0, 0, 1),
    p("lsfreq", "Low Shelf Freq", 100, 30, 450, "Hz"),
    p("b1freq", "Low Mid Freq", 250, 40, 1000, "Hz"),
    p("b1q", "Low Mid Width", 1, 0.3, 8, "Q"),
    p("b2freq", "Mid Freq", 1000, 200, 6000, "Hz"),
    p("b2q", "Mid Width", 1, 0.3, 8, "Q"),
    p("b3freq", "High Mid Freq", 3500, 1000, 16000, "Hz"),
    p("b3q", "High Mid Width", 1, 0.3, 8, "Q"),
    p("hsfreq", "High Shelf Freq", 8000, 2000, 18000, "Hz"),
  ],
  studiocomp: () => [
    p("threshold", "Threshold", COMP_DEFAULTS["threshold"]!, -60, 0, "dB"),
    p("ratio", "Ratio", 4, 1, 20, ":1"),
    p("attack", "Attack", 10, 0.05, 200, "ms"),
    p("release", "Release", 120, 10, 2000, "ms"),
    p("knee", "Knee", 6, 0, 24, "dB"),
    p("makeup", "Makeup", 0, 0, 24, "dB"),
    p("mix", "Mix", 1, 0, 1),
    p("output", "Output", 0, -18, 12, "dB"),
    p("character", "Character", 0, 0, 3),
    p("schp", "Detector Low Cut", 20, 20, 500, "Hz"),
    p("lookahead", "Look Ahead", 0, 0, 10, "ms"),
    p("auto", "Auto Gain", 0, 0, 1),
  ],
  truepeak: () => [
    p("gain", "Input Gain", 0, 0, 24, "dB"),
    p("ceiling", "Ceiling", LIMIT_DEFAULTS["ceiling"]!, -12, 0, "dBTP"),
    p("release", "Release", 120, 10, 1000, "ms"),
    p("lookahead", "Look Ahead", 5, 1, 10, "ms"),
    p("character", "Character", 0, 0, 2),
    p("output", "Output Trim", 0, -24, 0, "dB"),
  ],
  mbsat: () => [
    p("driveLow", "Low Drive", 6, 0, 30, "dB"),
    p("driveMid", "Mid Drive", 6, 0, 30, "dB"),
    p("driveHigh", "High Drive", 3, 0, 30, "dB"),
    p("style", "Style", 0, 0, 3),
    p("split1", "Low Split", 180, 60, 1000, "Hz"),
    p("split2", "High Split", 3200, 1000, 12000, "Hz"),
    p("mix", "Mix", 1, 0, 1),
    p("output", "Output", 0, -18, 6, "dB"),
    p("levelLow", "Low Level", 0, -18, 6, "dB"),
    p("levelMid", "Mid Level", 0, -18, 6, "dB"),
    p("levelHigh", "High Level", 0, -18, 6, "dB"),
  ],
  tapedelay: () => [
    p("heads", "Heads", 0, 0, 6),
    p("time", "Repeat Rate", 300, 40, 800, "ms"),
    p("feedback", "Intensity", 0.45, 0, 1.1),
    p("drive", "Record Level", 0.3, 0, 1),
    p("wobble", "Wow & Flutter", 0.25, 0, 1),
    p("bass", "Bass", 0, -12, 12, "dB"),
    p("treble", "Treble", 0, -12, 12, "dB"),
    p("mix", "Echo Level", 0.35, 0, 1),
    p("age", "Tape Age", 0.3, 0, 1),
    p("spread", "Spread", 0.5, 0, 1),
    p("timemode", "Time Mode", 0, 0, 6),
    p("output", "Output", 0, -18, 6, "dB"),
  ],
  vintagefilter: () => [
    p("cutoff", "Cutoff", 1200, 30, 16000, "Hz"),
    p("resonance", "Resonance", 0.35, 0, 1),
    p("drive", "Drive", 0.25, 0, 1),
    p("env", "Envelope", 0, -1, 1),
    p("lfodepth", "LFO Depth", 0, 0, 1),
    p("lforate", "LFO Rate", 0.5, 0.05, 20, "Hz"),
    p("model", "Model", 0, 0, 3),
    p("output", "Output", 0, -18, 6, "dB"),
    p("envspeed", "Envelope Speed", 60, 5, 500, "ms"),
    p("lfoshape", "LFO Shape", 0, 0, 3),
    p("mix", "Mix", 1, 0, 1),
  ],
};

/** Front-panel sections, in order, for the devices whose panels are grouped like the real thing. */
export const PRO_SECTIONS: Record<ProKind, [title: string, ids: string[]][]> = {
  preq: [
    ["LOW CUT", ["lowcut", "lcslope"]],
    ["LOW SHELF", ["lsgain", "lsfreq"]],
    ["LOW MID", ["b1gain", "b1freq", "b1q"]],
    ["MID", ["b2gain", "b2freq", "b2q"]],
    ["HIGH MID", ["b3gain", "b3freq", "b3q"]],
    ["HIGH SHELF", ["hsgain", "hsfreq"]],
    ["HIGH CUT", ["highcut"]],
    ["OUT", ["output"]],
  ],
  studiocomp: [
    ["DETECTOR", ["schp", "lookahead", "character"]],
    ["COMPRESSION", ["threshold", "ratio", "knee"]],
    ["TIMING", ["attack", "release"]],
    ["OUTPUT", ["auto", "makeup", "mix", "output"]],
  ],
  truepeak: [
    ["DRIVE", ["gain"]],
    ["LIMIT", ["ceiling", "release", "lookahead", "character"]],
    ["OUT", ["output"]],
  ],
  mbsat: [
    ["LOW BAND", ["driveLow", "levelLow"]],
    ["SPLIT", ["split1"]],
    ["MID BAND", ["driveMid", "levelMid"]],
    ["SPLIT", ["split2"]],
    ["HIGH BAND", ["driveHigh", "levelHigh"]],
    ["MASTER", ["style", "mix", "output"]],
  ],
  tapedelay: [
    ["TAPE", ["drive", "age", "wobble"]],
    ["HEADS", ["heads", "timemode", "time", "feedback"]],
    ["TONE", ["bass", "treble", "spread"]],
    ["OUTPUT", ["mix", "output"]],
  ],
  vintagefilter: [
    ["FILTER", ["model", "cutoff", "resonance", "drive"]],
    ["ENVELOPE", ["env", "envspeed"]],
    ["LFO", ["lfoshape", "lforate", "lfodepth"]],
    ["OUTPUT", ["mix", "output"]],
  ],
};

type R = [string, Record<string, number>];
export const PRO_RECIPES: Record<ProKind, R[]> = {
  preq: [
    ["Vocal Presence", { lowcut: 90, b1gain: -3, b1freq: 300, b3gain: 4, b3freq: 4200, hsgain: 3 }],
    [
      "Kick Punch",
      { lsgain: 5, lsfreq: 60, b1gain: -5, b1freq: 380, b1q: 1.6, b3gain: 4, b3freq: 3500 },
    ],
    [
      "Bass Weight",
      { lowcut: 32, lcslope: 1, lsgain: 4, lsfreq: 80, b2gain: 3, b2freq: 750, highcut: 6000 },
    ],
    [
      "Snare Crack",
      {
        lowcut: 110,
        b1gain: 3,
        b1freq: 200,
        b2gain: -4,
        b2freq: 600,
        b3gain: 5,
        b3freq: 5200,
        b3q: 1.4,
      },
    ],
    ["Air Lift", { hsgain: 6, hsfreq: 12000, b3gain: -1.5, b3freq: 3000 }],
    ["Mud Removal", { lowcut: 60, b1gain: -7, b1freq: 280, b1q: 1.3 }],
    ["Telephone", { lowcut: 420, lcslope: 1, highcut: 3200, b2gain: 6, b2freq: 1500, b2q: 0.8 }],
    [
      "Smile Curve",
      { lsgain: 6, lsfreq: 110, b2gain: -5, b2freq: 900, b2q: 0.5, hsgain: 6, hsfreq: 9000 },
    ],
    ["Warm Tilt", { lsgain: 3.5, lsfreq: 250, hsgain: -4, hsfreq: 5000 }],
    ["Bright Tilt", { lsgain: -4, lsfreq: 250, hsgain: 4, hsfreq: 5000 }],
    ["Harsh Tamer", { b3gain: -6, b3freq: 2900, b3q: 2.5, hsgain: -2, hsfreq: 10000 }],
    ["Sub Rumble Cut", { lowcut: 45, lcslope: 1 }],
    ["Guitar Mid Push", { lowcut: 100, b2gain: 5, b2freq: 1400, b2q: 0.9, highcut: 9000 }],
    [
      "Master Sheen",
      { lowcut: 28, lsgain: 1.5, lsfreq: 70, b1gain: -1, b1freq: 320, hsgain: 2, hsfreq: 14000 },
    ],
  ],
  studiocomp: [
    [
      "Vocal Leveler",
      { threshold: -24, ratio: 3, attack: 8, release: 180, knee: 12, character: 1, auto: 1 },
    ],
    [
      "Drum Bus Glue",
      { threshold: -16, ratio: 4, attack: 30, release: 100, knee: 4, schp: 90, makeup: 3 },
    ],
    [
      "Snare Smack",
      { threshold: -22, ratio: 6, attack: 18, release: 60, knee: 0, character: 2, makeup: 5 },
    ],
    [
      "Bass Control",
      { threshold: -20, ratio: 5, attack: 20, release: 250, knee: 8, character: 1, makeup: 4 },
    ],
    [
      "Parallel Crush",
      {
        threshold: -40,
        ratio: 20,
        attack: 0.3,
        release: 80,
        knee: 0,
        character: 2,
        mix: 0.4,
        makeup: 12,
      },
    ],
    [
      "Mix Bus Gentle",
      {
        threshold: -12,
        ratio: 2,
        attack: 30,
        release: 300,
        knee: 18,
        schp: 120,
        character: 3,
        makeup: 1.5,
      },
    ],
    [
      "Fast Peak Catcher",
      { threshold: -10, ratio: 12, attack: 0.1, release: 40, knee: 2, lookahead: 3 },
    ],
    [
      "Slow Squeeze",
      { threshold: -28, ratio: 2.5, attack: 80, release: 900, knee: 20, character: 3, auto: 1 },
    ],
    ["Kick Shaper", { threshold: -18, ratio: 5, attack: 45, release: 70, knee: 2, makeup: 4 }],
    [
      "Room Pumper",
      { threshold: -34, ratio: 10, attack: 2, release: 220, knee: 6, character: 2, makeup: 10 },
    ],
    [
      "Acoustic Guitar Even",
      {
        threshold: -22,
        ratio: 3.5,
        attack: 12,
        release: 140,
        knee: 10,
        character: 1,
        schp: 80,
        makeup: 3,
      },
    ],
    [
      "Vintage Glue",
      { threshold: -20, ratio: 4, attack: 25, release: 500, knee: 14, character: 3, makeup: 4 },
    ],
    [
      "Bright Piano Tamer",
      { threshold: -15, ratio: 3, attack: 4, release: 90, knee: 8, schp: 200, makeup: 2 },
    ],
    [
      "Brick Wall Squash",
      { threshold: -30, ratio: 20, attack: 0.05, release: 30, knee: 0, lookahead: 5, makeup: 14 },
    ],
  ],
  truepeak: [
    ["Streaming Master", { ceiling: -1, gain: 3, release: 150 }],
    ["Loud Club Master", { ceiling: -0.3, gain: 9, release: 80, character: 2 }],
    ["Gentle Safety", { ceiling: -0.5, gain: 0, release: 300, lookahead: 8 }],
    ["Punchy Drums", { ceiling: -1, gain: 6, release: 40, lookahead: 2, character: 1 }],
    ["Podcast Voice", { ceiling: -2, gain: 8, release: 250, lookahead: 6 }],
    ["Broadcast Safe", { ceiling: -3, gain: 4, release: 200 }],
    ["Maximum Loud", { ceiling: -0.1, gain: 14, release: 60, lookahead: 4, character: 2 }],
    ["Slow And Smooth", { ceiling: -1, gain: 5, release: 800, lookahead: 10 }],
    ["Tight And Fast", { ceiling: -1, gain: 5, release: 15, lookahead: 1.5, character: 1 }],
    ["Bass Heavy Master", { ceiling: -0.8, gain: 7, release: 400, lookahead: 9 }],
    ["Vinyl Prep", { ceiling: -4, gain: 2, release: 350, lookahead: 7 }],
    ["Demo Boost", { ceiling: -1.5, gain: 11, release: 110, lookahead: 5 }],
    ["Headroom Keeper", { ceiling: -6, gain: 0, release: 180, output: 0 }],
    [
      "Crushed Lo-Fi",
      { ceiling: -1, gain: 22, release: 10, lookahead: 1, character: 2, output: -3 },
    ],
  ],
  mbsat: [
    ["Warm Tape Glue", { driveLow: 8, driveMid: 6, driveHigh: 3 }],
    [
      "Tube Vocal Shine",
      {
        style: 1,
        driveLow: 0,
        driveMid: 9,
        driveHigh: 12,
        split1: 250,
        split2: 4500,
        levelHigh: -2,
      },
    ],
    ["Fat Low End", { driveLow: 18, driveMid: 2, driveHigh: 0, split1: 140, levelLow: -3 }],
    [
      "Crispy Tops",
      { style: 2, driveLow: 0, driveMid: 0, driveHigh: 20, split2: 5000, levelHigh: -6 },
    ],
    [
      "Mid Growl",
      {
        style: 1,
        driveLow: 2,
        driveMid: 22,
        driveHigh: 2,
        split1: 300,
        split2: 2500,
        levelMid: -6,
      },
    ],
    [
      "Transistor Bite",
      { style: 2, driveLow: 6, driveMid: 16, driveHigh: 10, levelMid: -4, levelHigh: -3 },
    ],
    [
      "Folded Bass Synth",
      { style: 3, driveLow: 14, driveMid: 10, driveHigh: 0, split1: 220, levelLow: -3 },
    ],
    [
      "Folded Sparkle",
      { style: 3, driveLow: 0, driveMid: 4, driveHigh: 16, split2: 2800, levelHigh: -5 },
    ],
    [
      "Drum Bus Smash",
      {
        style: 2,
        driveLow: 12,
        driveMid: 14,
        driveHigh: 12,
        levelLow: -3,
        levelMid: -4,
        levelHigh: -4,
        mix: 0.6,
      },
    ],
    [
      "Clean Low Dirty High",
      {
        style: 1,
        driveLow: 0,
        driveMid: 8,
        driveHigh: 24,
        split1: 400,
        split2: 2200,
        levelHigh: -8,
      },
    ],
    [
      "Total Destruction",
      {
        style: 3,
        driveLow: 30,
        driveMid: 30,
        driveHigh: 30,
        levelLow: -8,
        levelMid: -8,
        levelHigh: -10,
      },
    ],
    ["Subtle Parallel", { driveLow: 14, driveMid: 14, driveHigh: 10, mix: 0.3 }],
    [
      "Narrow Mid Radio",
      {
        style: 2,
        driveLow: 0,
        driveMid: 26,
        driveHigh: 0,
        split1: 700,
        split2: 2000,
        levelLow: -12,
        levelHigh: -12,
        levelMid: -6,
      },
    ],
    [
      "Tube Master Warmth",
      { style: 1, driveLow: 4, driveMid: 3, driveHigh: 2, split1: 120, split2: 6000 },
    ],
  ],
  tapedelay: [
    ["Slapback Rockabilly", { heads: 0, time: 110, feedback: 0.15, mix: 0.4, wobble: 0.1 }],
    [
      "Dub Chamber",
      { heads: 6, time: 380, feedback: 0.8, bass: 4, treble: -6, age: 0.6, mix: 0.45 },
    ],
    [
      "Ambient Wash",
      { heads: 6, time: 520, feedback: 0.7, wobble: 0.5, treble: -4, spread: 1, mix: 0.5 },
    ],
    ["Dotted Eighth Lead", { heads: 0, timemode: 4, feedback: 0.4, mix: 0.3, spread: 0.3 }],
    ["Quarter Note Throw", { heads: 0, timemode: 5, feedback: 0.55, treble: -3, mix: 0.4 }],
    ["Ping Pong Heads", { heads: 3, time: 240, feedback: 0.5, spread: 1, mix: 0.35 }],
    ["Self Oscillation", { heads: 4, time: 200, feedback: 1.08, drive: 0.6, mix: 0.3, age: 0.4 }],
    ["Worn Out Machine", { heads: 0, time: 330, feedback: 0.55, age: 1, wobble: 0.9, mix: 0.4 }],
    [
      "Bright Digital-ish",
      { heads: 0, time: 280, feedback: 0.35, age: 0, wobble: 0, treble: 6, drive: 0 },
    ],
    ["Galloping Rhythm", { heads: 5, time: 150, feedback: 0.35, spread: 0.8, mix: 0.4 }],
    ["Sixteenth Shimmer", { heads: 3, timemode: 1, feedback: 0.6, treble: 3, bass: -6, mix: 0.3 }],
    [
      "Long Dark Tail",
      { heads: 2, time: 260, feedback: 0.75, treble: -10, bass: 3, age: 0.8, mix: 0.4 },
    ],
    ["Saturated Slap", { heads: 0, time: 85, feedback: 0.3, drive: 1, mix: 0.5, wobble: 0.15 }],
    ["Thin Vocal Echo", { heads: 1, time: 190, feedback: 0.3, bass: -12, treble: 2, mix: 0.25 }],
  ],
  vintagefilter: [
    ["Warm Low Pass", { cutoff: 900, resonance: 0.2, drive: 0.3 }],
    ["Acid Squelch", { cutoff: 350, resonance: 0.85, env: 0.7, envspeed: 25, drive: 0.5 }],
    ["Auto Wah Funk", { model: 2, cutoff: 500, resonance: 0.6, env: 0.6, envspeed: 40 }],
    ["Slow Sweep", { cutoff: 700, resonance: 0.5, lfodepth: 0.7, lforate: 0.12 }],
    [
      "Wobble Bass",
      { cutoff: 300, resonance: 0.65, lfodepth: 0.8, lforate: 4, lfoshape: 1, drive: 0.5 },
    ],
    ["Square Gate Filter", { cutoff: 600, resonance: 0.4, lfodepth: 1, lforate: 6, lfoshape: 2 }],
    ["Rising Saw Sweep", { cutoff: 400, resonance: 0.55, lfodepth: 0.9, lforate: 1, lfoshape: 3 }],
    ["Thin High Pass", { model: 3, cutoff: 800, resonance: 0.3 }],
    ["Screaming Resonance", { cutoff: 1500, resonance: 1, drive: 0.7, output: -6 }],
    ["Ducking Envelope", { cutoff: 4000, resonance: 0.4, env: -0.8, envspeed: 80 }],
    ["Gentle Twelve", { model: 1, cutoff: 3000, resonance: 0.15, drive: 0.1 }],
    ["Band Pass Radio", { model: 2, cutoff: 1400, resonance: 0.45, drive: 0.6 }],
    ["Overdriven Ladder", { cutoff: 2200, resonance: 0.3, drive: 1, output: -4 }],
    [
      "High Pass Riser",
      { model: 3, cutoff: 150, resonance: 0.6, lfodepth: 0.9, lforate: 0.08, lfoshape: 3 },
    ],
  ],
};

// ── Pure helpers (tested, shared with the screens) ─────────────────────────────
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const pick = <T>(list: readonly T[], v: number): T =>
  list[clamp(Math.round(v), 0, list.length - 1)] as T;
const BW = -3.0103; // Web Audio low/high-pass Q is in dB; this is the flat (Butterworth) setting.
const BW4 = [-5.33, 2.33] as const; // the two sections of a flat 24 dB/octave filter
const db = (d: number) => Math.pow(10, d / 20);

type BqType = "lowpass" | "highpass" | "bandpass" | "peaking" | "lowshelf" | "highshelf";
/** Exact level change (dB) of one Web Audio filter section at frequency f. */
export function biquadDb(
  type: BqType,
  f0: number,
  gainDb: number,
  q: number,
  f: number,
  sr = 48000,
): number {
  const w0 = (2 * Math.PI * clamp(f0, 1, sr / 2 - 1)) / sr;
  const cs = Math.cos(w0),
    sn = Math.sin(w0);
  const A = Math.pow(10, gainDb / 40);
  let b0 = 1,
    b1 = 0,
    b2 = 0,
    a0 = 1,
    a1 = 0,
    a2 = 0;
  if (type === "lowpass" || type === "highpass") {
    const al = sn / (2 * Math.pow(10, q / 20));
    if (type === "lowpass") {
      b0 = (1 - cs) / 2;
      b1 = 1 - cs;
      b2 = b0;
    } else {
      b0 = (1 + cs) / 2;
      b1 = -(1 + cs);
      b2 = b0;
    }
    a0 = 1 + al;
    a1 = -2 * cs;
    a2 = 1 - al;
  } else if (type === "bandpass") {
    const al = sn / (2 * Math.max(0.0001, q));
    b0 = al;
    b1 = 0;
    b2 = -al;
    a0 = 1 + al;
    a1 = -2 * cs;
    a2 = 1 - al;
  } else if (type === "peaking") {
    const al = sn / (2 * Math.max(0.0001, q));
    b0 = 1 + al * A;
    b1 = -2 * cs;
    b2 = 1 - al * A;
    a0 = 1 + al / A;
    a1 = -2 * cs;
    a2 = 1 - al / A;
  } else {
    const k = 2 * Math.sqrt(A) * (sn / 2) * Math.SQRT2;
    const s = type === "lowshelf" ? 1 : -1;
    b0 = A * (A + 1 - s * (A - 1) * cs + k);
    b1 = s * 2 * A * (A - 1 - s * (A + 1) * cs);
    b2 = A * (A + 1 - s * (A - 1) * cs - k);
    a0 = A + 1 + s * (A - 1) * cs + k;
    a1 = -s * 2 * (A - 1 + s * (A + 1) * cs);
    a2 = A + 1 + s * (A - 1) * cs - k;
  }
  const w = (2 * Math.PI * clamp(f, 1, sr / 2 - 1)) / sr;
  const c1 = Math.cos(w),
    s1 = Math.sin(w),
    c2 = Math.cos(2 * w),
    s2 = Math.sin(2 * w);
  const nr = b0 + b1 * c1 + b2 * c2,
    ni = -(b1 * s1 + b2 * s2);
  const dr = a0 + a1 * c1 + a2 * c2,
    di = -(a1 * s1 + a2 * s2);
  return 10 * Math.log10(Math.max(1e-12, (nr * nr + ni * ni) / (dr * dr + di * di)));
}

type Get = (id: string) => number;
/** Precision Equalizer: the level change (dB) at frequency f for the current settings. */
export function preqDb(g: Get, f: number): number {
  const steep = Math.round(g("lcslope")) === 1;
  return (
    (steep
      ? biquadDb("highpass", g("lowcut"), 0, BW4[0], f) +
        biquadDb("highpass", g("lowcut"), 0, BW4[1], f)
      : biquadDb("highpass", g("lowcut"), 0, BW, f)) +
    biquadDb("lowshelf", g("lsfreq"), g("lsgain"), 1, f) +
    biquadDb("peaking", g("b1freq"), g("b1gain"), g("b1q"), f) +
    biquadDb("peaking", g("b2freq"), g("b2gain"), g("b2q"), f) +
    biquadDb("peaking", g("b3freq"), g("b3gain"), g("b3q"), f) +
    biquadDb("highshelf", g("hsfreq"), g("hsgain"), 1, f) +
    (g("highcut") >= 19900 ? 0 : biquadDb("lowpass", g("highcut"), 0, BW, f)) +
    g("output")
  );
}

/** Multiband Saturator: what a style does to a sample at a drive (dB). No drive leaves it alone. */
export function saturate(style: number, driveDb: number, x: number): number {
  const k = db(driveDb);
  const u = x * k;
  let y: number;
  switch (Math.round(style)) {
    case 1: // Tube: the two halves bend differently, which adds even harmonics
      y = u >= 0 ? Math.tanh(u) : Math.tanh(1.7 * u) / 1.7;
      break;
    case 2: // Transistor: stays straight, then flattens sharply
      y = u / Math.pow(1 + Math.pow(Math.abs(u), 6), 1 / 6);
      break;
    case 3: // Fold: past the top the wave turns back on itself
      y = Math.sin((Math.PI / 2) * u);
      break;
    default: // Tape: smooth and slightly lopsided
      y = Math.tanh(u + 0.12 * u * u);
  }
  const blend = clamp(driveDb / 3, 0, 1);
  // Loudness is pulled back as drive goes up, so Drive changes the tone more than the level.
  return (x + (y - x) * blend) * Math.pow(k, -0.45 * blend);
}

/** Vintage Tape Delay: time of each of the three heads in seconds. */
export function tapeHeadTimes(timeMs: number, mode: number, bpm: number): [number, number, number] {
  const steps = pick(TAPE_SYNC_STEPS, mode);
  const t = clamp(steps > 0 ? (steps * 60) / Math.max(1, bpm) / 4 : timeMs / 1000, 0.02, 1.3);
  return [t, t * 2, t * 3];
}
/** Vintage Tape Delay: top of the echo's frequency range for a Tape Age. */
export const tapeTop = (age: number) => 9500 * Math.pow(0.22, clamp(age, 0, 1));

/** Vintage Filter: resonance knob (0..1) as a peak height. */
export const filterPeak = (res: number) => 0.7 * Math.pow(40, clamp(res, 0, 1));
/** Vintage Filter: the ringing peak is pulled back so turning Resonance up does not jump the level. */
export const resTrim = (res: number) => 1 / (1 + 6 * Math.pow(clamp(res, 0, 1), 3));
/** Vintage Filter: level change (dB) at frequency f with the cutoff where it is now. */
export function vintageFilterDb(g: Get, f: number): number {
  const model = Math.round(g("model"));
  const peak = filterPeak(g("resonance"));
  const qDb = 20 * Math.log10(peak);
  const c = g("cutoff");
  if (model === 2) return biquadDb("bandpass", c, 0, peak, f);
  if (model === 1) return biquadDb("lowpass", c, 0, qDb, f);
  const type = model === 3 ? "highpass" : "lowpass";
  return biquadDb(type, c, 0, BW4[0], f) + biquadDb(type, c, 0, qDb, f);
}

/** Studio Compressor: output level (dB) for an input level, before makeup. */
export function compCurve(inDb: number, threshold: number, ratio: number, knee: number): number {
  const over = inDb - threshold,
    slope = 1 / Math.max(1, ratio) - 1;
  if (knee > 0 && 2 * Math.abs(over) <= knee)
    return inDb + (slope * (over + knee / 2) ** 2) / (2 * knee);
  return over > 0 ? inDb + slope * over : inDb;
}

// ── DSP ─────────────────────────────────────────────────────────────────────────
const glide = (param: AudioParam, v: number, t: number, tc = 0.015) =>
  param.setTargetAtTime(v, t, tc);
const curve = (fn: (x: number) => number, n = 4096) => {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = fn((i / (n - 1)) * 2 - 1);
  return c;
};

export function buildProFx(
  ctx: BaseAudioContext,
  pl: PluginInstance,
  h: FxHelpers,
): { input: GainNode; output: GainNode } {
  const kind = pl.kind as ProKind;
  const input = ctx.createGain(),
    output = ctx.createGain(),
    wet = ctx.createGain(),
    dry = ctx.createGain();
  input.connect(dry);
  dry.connect(output);
  wet.connect(output);
  dry.gain.value = 0;
  const offline = isOfflineContext(ctx);

  // Newest knob values, so one control's update can read its neighbours.
  const now = new Map<string, number>();
  const val = (id: string, fallback: number) => now.get(id) ?? h.val(id, fallback);
  const handlers = new Map<string, ((v: number, t: number) => void)[]>();
  const on = (ids: string | string[], fn: (v: number, t: number) => void) => {
    for (const id of typeof ids === "string" ? [ids] : ids) {
      const list = handlers.get(id) ?? [];
      list.push(fn);
      handlers.set(id, list);
    }
  };
  const wire = () => {
    for (const [id, list] of handlers)
      h.live(id, (v, t) => {
        now.set(id, v);
        for (const fn of list) fn(v, t);
      });
  };
  const sources: AudioScheduledSourceNode[] = [];
  const cleanups: (() => void)[] = [];
  onDispose(output, () => {
    for (const s of sources) {
      try {
        s.stop();
      } catch {
        /* not started */
      }
    }
    for (const c of cleanups) c();
  });
  const t0 = ctx.currentTime + 0.005;
  const gain = (v = 1) => {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  };
  const nyq = ctx.sampleRate / 2 - 100;
  const bq = (type: BiquadFilterType, f: number, q = BW, g = 0) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = clamp(f, 5, nyq);
    b.Q.value = q;
    b.gain.value = g;
    return b;
  };
  const chain = (...nodes: AudioNode[]) => {
    for (let i = 0; i < nodes.length - 1; i++) nodes[i]!.connect(nodes[i + 1]!);
    return nodes[nodes.length - 1]!;
  };
  const level = (fallback = 0) => {
    output.gain.value = db(val("output", fallback));
    on("output", (v, t) => glide(output.gain, db(v), t));
  };
  const mix = (fallback: number) => {
    const set = (m: number, t?: number) => {
      const w = Math.sin((m * Math.PI) / 2),
        d = Math.cos((m * Math.PI) / 2);
      if (t === undefined) {
        wet.gain.value = w;
        dry.gain.value = d;
      } else {
        glide(wet.gain, w, t);
        glide(dry.gain, d, t);
      }
    };
    set(val("mix", fallback));
    on("mix", (v, t) => set(v, t));
  };

  /** Compressor and limiter: the tested core in a worklet; clean pass-through until it has loaded. */
  const worklet = (name: string, defaults: Record<string, number>) => {
    if (!dynamicsReady(ctx)) {
      input.connect(output);
      wet.gain.value = 0;
      ensureDynamics(ctx)
        .then(() => h.rebuild?.())
        .catch(() => {
          /* browser without AudioWorklet: stays a clean pass-through */
        });
      return;
    }
    const ids = Object.keys(defaults);
    const params: Record<string, number> = {};
    for (const id of ids) params[id] = val(id, defaults[id]!);
    const node = new AudioWorkletNode(ctx, name, {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      channelCount: 2,
      channelCountMode: "explicit",
      channelInterpretation: "speakers",
      processorOptions: { params, report: !offline },
    });
    input.connect(node);
    node.connect(wet);
    if (!offline) {
      let last = [0, -120];
      const read = () => last;
      node.port.onmessage = (e) => {
        last = e.data as number[];
      };
      fxReadings.set(pl.id, read);
      cleanups.push(() => {
        if (fxReadings.get(pl.id) === read) fxReadings.delete(pl.id);
      });
    }
    cleanups.push(() => node.port.postMessage({ type: "stop" }));
    for (const id of ids) on(id, (v) => node.port.postMessage({ type: "set", id, value: v }));
  };

  switch (kind) {
    case "studiocomp":
      worklet(DYNAMICS_COMP, COMP_DEFAULTS);
      break;
    case "truepeak":
      worklet(DYNAMICS_LIMIT, LIMIT_DEFAULTS);
      break;
    case "preq": {
      const steep = () => Math.round(val("lcslope", 0)) === 1;
      const hp1 = bq("highpass", val("lowcut", 20), steep() ? BW4[0] : BW);
      const hp2 = bq("highpass", steep() ? val("lowcut", 20) : 5, steep() ? BW4[1] : BW);
      const ls = bq("lowshelf", val("lsfreq", 100), 1, val("lsgain", 0));
      const bells = [1, 2, 3].map((i) =>
        bq(
          "peaking",
          val(`b${i}freq`, [250, 1000, 3500][i - 1]!),
          val(`b${i}q`, 1),
          val(`b${i}gain`, 0),
        ),
      );
      const hs = bq("highshelf", val("hsfreq", 8000), 1, val("hsgain", 0));
      const top = () => (val("highcut", 20000) >= 19900 ? nyq : val("highcut", 20000));
      const lp = bq("lowpass", top());
      chain(input, hp1, hp2, ls, ...bells, hs, lp, wet);
      const cut = (t: number) => {
        glide(hp1.frequency, val("lowcut", 20), t);
        glide(hp2.frequency, steep() ? val("lowcut", 20) : 5, t);
        glide(hp1.Q, steep() ? BW4[0] : BW, t);
        glide(hp2.Q, steep() ? BW4[1] : BW, t);
      };
      on(["lowcut", "lcslope"], (_v, t) => cut(t));
      on("lsfreq", (v, t) => glide(ls.frequency, v, t));
      on("lsgain", (v, t) => glide(ls.gain, v, t));
      bells.forEach((b, i) => {
        on(`b${i + 1}freq`, (v, t) => glide(b.frequency, clamp(v, 5, nyq), t));
        on(`b${i + 1}gain`, (v, t) => glide(b.gain, v, t));
        on(`b${i + 1}q`, (v, t) => glide(b.Q, v, t));
      });
      on("hsfreq", (v, t) => glide(hs.frequency, clamp(v, 5, nyq), t));
      on("hsgain", (v, t) => glide(hs.gain, v, t));
      on("highcut", (_v, t) => glide(lp.frequency, clamp(top(), 5, nyq), t));
      level();
      break;
    }
    case "mbsat": {
      // Two 24 dB/octave crossovers; the low band passes an all-pass at the upper split so the
      // three bands add back to the original when nothing is driven.
      const f1 = () => val("split1", 180),
        f2 = () => Math.max(val("split2", 3200), f1() * 1.5);
      const lowLp = [bq("lowpass", f1()), bq("lowpass", f1())];
      const restHp = [bq("highpass", f1()), bq("highpass", f1())];
      const lowAp = bq("allpass", f2(), Math.SQRT1_2);
      const midLp = [bq("lowpass", f2()), bq("lowpass", f2())];
      const highHp = [bq("highpass", f2()), bq("highpass", f2())];
      const rest = chain(input, ...restHp);
      const bandIn = [chain(input, ...lowLp, lowAp), chain(rest, ...midLp), chain(rest, ...highHp)];
      const names = ["Low", "Mid", "High"] as const;
      const defaults = [6, 6, 3];
      const shapers = bandIn.map((src, i) => {
        const sh = ctx.createWaveShaper();
        sh.oversample = "4x";
        const dc = bq("highpass", 12);
        const lvl = gain(db(val(`level${names[i]}`, 0)));
        chain(src, sh, dc, lvl, wet);
        on(`level${names[i]}`, (v, t) => glide(lvl.gain, db(v), t));
        return sh;
      });
      const shape = (i: number) => {
        const d = val(`drive${names[i]}`, defaults[i]!),
          s = val("style", 0);
        shapers[i]!.curve = curve((x) => saturate(s, d, x));
      };
      [0, 1, 2].forEach((i) => {
        shape(i);
        on(`drive${names[i]}`, () => shape(i));
      });
      on("style", () => [0, 1, 2].forEach(shape));
      const splits = (t: number) => {
        for (const n of [...lowLp, ...restHp]) glide(n.frequency, f1(), t);
        for (const n of [lowAp, ...midLp, ...highHp]) glide(n.frequency, clamp(f2(), 5, nyq), t);
      };
      on(["split1", "split2"], (_v, t) => splits(t));
      mix(1);
      level();
      break;
    }
    case "tapedelay": {
      const bpm = () => (h.clock ? h.clock().bpm : 120);
      const times = () => tapeHeadTimes(val("time", 300), val("timemode", 0), bpm());
      const pre = ctx.createWaveShaper();
      pre.oversample = "2x";
      const setPre = () => {
        const k = 1 + val("drive", 0.3) * 7;
        pre.curve = curve((x) => Math.tanh(k * (x + 0.06 * x * x)) / Math.tanh(k));
      };
      setPre();
      const rec = gain();
      // Each pass over the tape squashes a little more; this also keeps runaway feedback musical.
      const tape = ctx.createWaveShaper();
      tape.oversample = "2x";
      tape.curve = curve((x) => Math.tanh(x * 1.6) / 1.6);
      const bass = bq("lowshelf", 180, 1, val("bass", 0)),
        treble = bq("highshelf", 2800, 1, val("treble", 0));
      const hp = bq("highpass", 55),
        lp = bq("lowpass", tapeTop(val("age", 0.3)));
      const mono = gain(0.8);
      mono.channelCount = 1;
      mono.channelCountMode = "explicit";
      input.connect(mono);
      chain(mono, pre, rec, tape, bass, treble, hp, lp);
      const fb = gain(val("feedback", 0.45));
      fb.connect(rec);
      const wobbleAmt = () => val("wobble", 0.25) * (1 + val("age", 0.3));
      const oscs = [
        [0.43, 0.0022],
        [5.7, 0.00018],
      ].map(([hz, depth]) => {
        const o = ctx.createOscillator();
        o.frequency.value = hz!;
        const g = gain(depth! * wobbleAmt());
        o.connect(g);
        o.start(t0);
        sources.push(o);
        return { g, depth: depth! };
      });
      const PANS = [-0.85, 0.85, 0];
      const heads = times().map((t, i) => {
        const d = ctx.createDelay(4.2);
        d.delayTime.value = t;
        // The further head sees the same speed drift over a longer stretch of tape.
        for (const o of oscs) {
          const depth = gain(i + 1);
          o.g.connect(depth);
          depth.connect(d.delayTime);
        }
        const on01 = pick(TAPE_HEADS, val("heads", 0))[i]!;
        const g = gain(on01);
        const pan = ctx.createStereoPanner();
        pan.pan.value = PANS[i]! * val("spread", 0.5);
        lp.connect(d);
        d.connect(g);
        g.connect(fb);
        g.connect(pan);
        pan.connect(wet);
        return { d, g, pan };
      });
      const retime = (t: number) =>
        times().forEach((s, i) => glide(heads[i]!.d.delayTime, s, t, 0.08));
      on(["time", "timemode"], (_v, t) => retime(t));
      if (h.onClock) cleanups.push(h.onClock((c) => retime(Math.max(c.time, ctx.currentTime))));
      on("heads", (v, t) => heads.forEach((hd, i) => glide(hd.g.gain, pick(TAPE_HEADS, v)[i]!, t)));
      on("feedback", (v, t) => glide(fb.gain, v, t));
      on("drive", () => setPre());
      on("bass", (v, t) => glide(bass.gain, v, t));
      on("treble", (v, t) => glide(treble.gain, v, t));
      on("spread", (v, t) => heads.forEach((hd, i) => glide(hd.pan.pan, PANS[i]! * v, t)));
      on(["wobble", "age"], (_v, t) => {
        for (const o of oscs) glide(o.g.gain, o.depth * wobbleAmt(), t, 0.05);
        glide(lp.frequency, tapeTop(val("age", 0.3)), t);
      });
      // Echo Level adds the repeats on top of the untouched sound, like the hardware.
      dry.gain.value = 1;
      wet.gain.value = val("mix", 0.35) * 1.4;
      on("mix", (v, t) => glide(wet.gain, v * 1.4, t));
      level();
      break;
    }
    case "vintagefilter": {
      const model = () => Math.round(val("model", 0));
      const drive = ctx.createWaveShaper();
      drive.oversample = "4x";
      const setDrive = () => {
        const k = 1 + val("drive", 0.25) * 9;
        drive.curve = curve(
          (x) =>
            (Math.tanh(k * (x + 0.05 * x * x)) / Math.tanh(k)) * (1 - 0.3 * val("drive", 0.25)),
        );
      };
      setDrive();
      const f1 = ctx.createBiquadFilter(),
        f2 = ctx.createBiquadFilter();
      const shape = (t?: number) => {
        const m = model(),
          peak = filterPeak(val("resonance", 0.35));
        f1.type = m === 0 ? "lowpass" : m === 3 ? "highpass" : "peaking";
        f2.type = m === 2 ? "bandpass" : m === 3 ? "highpass" : "lowpass";
        const q1 = m === 0 || m === 3 ? BW4[0] : 1,
          q2 = m === 2 ? peak : 20 * Math.log10(peak);
        if (t === undefined) {
          f1.Q.value = q1;
          f2.Q.value = q2;
        } else {
          glide(f1.Q, q1, t);
          glide(f2.Q, q2, t);
        }
      };
      shape();
      f1.frequency.value = f2.frequency.value = clamp(val("cutoff", 1200), 10, nyq);
      const trim = gain(resTrim(val("resonance", 0.35)));
      chain(input, drive, f1, f2, trim, wet);
      // Envelope follower: the level of the sound itself opens (or closes) the filter.
      const sum = gain();
      sum.channelCount = 1;
      sum.channelCountMode = "explicit";
      const abs = ctx.createWaveShaper();
      abs.curve = curve((x) => Math.abs(x));
      const smooth = (ms: number) => clamp(1000 / (2 * Math.PI * ms), 0.2, 200);
      const env1 = bq("lowpass", smooth(val("envspeed", 60))),
        env2 = bq("lowpass", smooth(val("envspeed", 60)));
      const lift = gain(3);
      const top = ctx.createWaveShaper();
      top.curve = curve((x) => clamp(x, 0, 1));
      const envAmt = gain(val("env", 0) * 6000);
      chain(input, sum, abs, env1, env2, lift, top, envAmt);
      const lfo = ctx.createOscillator();
      const LFOS: OscillatorType[] = ["sine", "triangle", "square", "sawtooth"];
      lfo.type = pick(LFOS, val("lfoshape", 0));
      lfo.frequency.value = val("lforate", 0.5);
      const lfoAmt = gain(val("lfodepth", 0) * 3000);
      lfo.connect(lfoAmt);
      lfo.start(t0);
      sources.push(lfo);
      for (const f of [f1, f2]) {
        envAmt.connect(f.detune);
        lfoAmt.connect(f.detune);
      }
      on("cutoff", (v, t) => {
        for (const f of [f1, f2]) glide(f.frequency, clamp(v, 10, nyq), t);
      });
      on(["resonance", "model"], (_v, t) => {
        shape(t);
        glide(trim.gain, resTrim(val("resonance", 0.35)), t);
      });
      on("drive", () => setDrive());
      on("env", (v, t) => glide(envAmt.gain, v * 6000, t));
      on("envspeed", (v, t) => {
        glide(env1.frequency, smooth(v), t);
        glide(env2.frequency, smooth(v), t);
      });
      on("lfoshape", (v) => {
        lfo.type = pick(LFOS, v);
      });
      on("lforate", (v, t) => glide(lfo.frequency, v, t));
      on("lfodepth", (v, t) => glide(lfoAmt.gain, v * 3000, t));
      mix(1);
      level();
      break;
    }
  }
  if (kind === "preq" || kind === "studiocomp" || kind === "truepeak") {
    // Always fully processed: these have no dry path of their own (the compressor mixes inside).
    if (wet.gain.value !== 0) wet.gain.value = 1;
  }
  wire();
  return { input, output };
}
