import type { PluginInstance, PluginKind } from "./types";

/**
 * What each effect looks like as a piece of studio gear. Presentation only: the chassis decides
 * the unit's size, the finish its faceplate, the knob its control style, and the screen whether
 * it carries a response graph, a live scope, both or neither. No two devices share the same
 * chassis + finish + knob (tested), so every unit reads as its own box.
 */
export const GEAR_CHASSIS = ["1u", "2u", "3u", "half", "desk", "lunch"] as const;
export type GearChassis = (typeof GEAR_CHASSIS)[number];
export const GEAR_FINISHES = [
  "black",
  "graphite",
  "silver",
  "champagne",
  "cream",
  "milgrey",
  "navy",
  "sky",
  "oxblood",
  "olive",
  "orange",
  "teal",
  "purple",
  "white",
  "walnut",
  "gold",
] as const;
export type GearFinish = (typeof GEAR_FINISHES)[number];
export const GEAR_KNOBS = [
  "fluted",
  "chicken",
  "bakelite",
  "alu",
  "davies",
  "ivory",
  "soft",
  "brass",
] as const;
export type GearKnob = (typeof GEAR_KNOBS)[number];
export type GearScreen = "none" | "graph" | "scope" | "both";

export interface GearSpec {
  chassis: GearChassis;
  finish: GearFinish;
  knob: GearKnob;
  screen: GearScreen;
}

type Row = [GearChassis, GearFinish, GearKnob, GearScreen];
/** Keyed by effect kind; "delay:echo" is the Tape Echo, which shares the delay kind. */
const GEAR: Record<string, Row> = {
  // EQ & filter
  eq: ["2u", "navy", "alu", "graph"],
  paraeq: ["3u", "graphite", "soft", "graph"],
  preq: ["3u", "champagne", "davies", "graph"],
  filter: ["desk", "walnut", "bakelite", "graph"],
  vintagefilter: ["desk", "cream", "chicken", "none"],
  autofilter: ["2u", "orange", "davies", "graph"],
  resonator: ["2u", "purple", "soft", "graph"],
  // Dynamics
  compressor: ["2u", "milgrey", "chicken", "none"],
  studiocomp: ["3u", "silver", "bakelite", "graph"],
  limiter: ["1u", "black", "alu", "none"],
  truepeak: ["2u", "graphite", "alu", "none"],
  maximizer: ["2u", "gold", "soft", "graph"],
  gate: ["1u", "oxblood", "davies", "none"],
  expander: ["1u", "olive", "alu", "none"],
  deesser: ["1u", "sky", "soft", "none"],
  transient: ["half", "orange", "fluted", "scope"],
  channelstrip: ["3u", "milgrey", "davies", "graph"],
  multiband: ["3u", "navy", "soft", "graph"],
  // Distortion & saturation
  drive: ["half", "cream", "bakelite", "none"],
  mbsat: ["3u", "oxblood", "brass", "graph"],
  tapecassette: ["desk", "silver", "ivory", "graph"],
  bitcrusher: ["desk", "teal", "soft", "scope"],
  demolition: ["2u", "olive", "chicken", "scope"],
  distmatrix: ["3u", "black", "fluted", "both"],
  retro: ["desk", "champagne", "ivory", "scope"],
  // Delay & reverb
  delay: ["2u", "silver", "davies", "graph"],
  "delay:echo": ["3u", "olive", "ivory", "graph"],
  tapedelay: ["3u", "black", "chicken", "none"],
  analogecho: ["half", "walnut", "ivory", "graph"],
  reverb: ["3u", "champagne", "alu", "graph"],
  openair: ["3u", "white", "soft", "graph"],
  ambience: ["half", "teal", "bakelite", "none"],
  // Multi-effect
  sixfx: ["3u", "purple", "fluted", "scope"],
  // Modulation
  chorus: ["half", "sky", "ivory", "none"],
  stereochorus: ["2u", "sky", "alu", "graph"],
  flanger: ["half", "purple", "alu", "none"],
  stereoflanger: ["2u", "purple", "fluted", "graph"],
  phaser: ["half", "orange", "chicken", "none"],
  stereophaser: ["2u", "teal", "davies", "graph"],
  tremolo: ["lunch", "cream", "brass", "none"],
  modulator: ["2u", "teal", "fluted", "scope"],
  modfx: ["3u", "graphite", "fluted", "both"],
  ensemble: ["2u", "walnut", "ivory", "none"],
  unison: ["2u", "navy", "soft", "scope"],
  // Pitch & voice
  vocoder: ["3u", "purple", "soft", "both"],
  pitchvoice: ["2u", "white", "soft", "scope"],
  vocaltune: ["2u", "black", "soft", "none"],
  voicefx: ["2u", "gold", "davies", "graph"],
  scalechord: ["desk", "white", "davies", "graph"],
  // Stereo
  width: ["lunch", "silver", "alu", "none"],
  autopan: ["lunch", "teal", "davies", "none"],
  imager: ["2u", "black", "davies", "scope"],
  splitter: ["2u", "graphite", "davies", "graph"],
  // Rhythm & gate
  stepfilter: ["3u", "silver", "fluted", "graph"],
  filterstep: ["3u", "orange", "soft", "graph"],
  replicator: ["2u", "oxblood", "soft", "graph"],
  trigate: ["3u", "olive", "davies", "scope"],
  sidechain: ["half", "black", "soft", "graph"],
  // Utility
  gain: ["lunch", "black", "bakelite", "none"],
  vumeter: ["half", "champagne", "bakelite", "none"],
  tuner: ["1u", "graphite", "soft", "none"],
  tonegen: ["half", "milgrey", "davies", "graph"],
};
const FALLBACK: Row = ["2u", "graphite", "fluted", "graph"];

export const gearKey = (plugin: Pick<PluginInstance, "kind" | "name">) =>
  plugin.kind === "delay" && plugin.name.toLowerCase().includes("echo")
    ? "delay:echo"
    : plugin.kind;

export function gearSpec(plugin: Pick<PluginInstance, "kind" | "name">): GearSpec {
  const [chassis, finish, knob, screen] = GEAR[gearKey(plugin)] ?? FALLBACK;
  return { chassis, finish, knob, screen };
}
export const GEAR_KEYS = Object.keys(GEAR);
export const gearHasSpec = (kind: PluginKind) => kind in GEAR;

/** Knob diameter in the full rack/window view: slim units carry small knobs, big ones large. */
export const gearKnobSize = (chassis: GearChassis, lead: boolean) =>
  ({
    "1u": 36,
    "2u": lead ? 50 : 42,
    "3u": lead ? 58 : 46,
    half: 46,
    desk: lead ? 60 : 48,
    lunch: 44,
  })[chassis];

/** Widest each chassis is drawn in the rack and in effect windows. */
const CHASSIS_WIDTH: Record<GearChassis, number> = {
  "1u": 900,
  "2u": 800,
  "3u": 940,
  half: 660,
  desk: 840,
  lunch: 430,
};
export const GEAR_FIT_MIN = 380;
/**
 * How wide a unit's face has to be for its controls. A device with only a few knobs is a small
 * box instead of a full-width panel with empty metal between the knobs; one with many keeps its
 * chassis width. `controls` is the number of knobs and menus on the face.
 */
export function gearFitWidth(chassis: GearChassis, controls: number): number {
  const full = CHASSIS_WIDTH[chassis];
  // A 1U unit is already one slim row and a module one narrow strip.
  if (chassis === "lunch" || chassis === "1u") return full;
  return Math.max(GEAR_FIT_MIN, Math.min(full, 170 + Math.max(1, controls) * 86));
}
/** Stompboxes are small boxes however few or many knobs they carry. */
export const PEDAL_FIT_WIDTH = 620;
/** Below this width the name plate takes its own row so it never squeezes into a column. */
export const GEAR_NARROW = 640;
/** Knobs and menus on a unit's face (step faders sit in their own row). */
export const gearControlCount = (plugin: Pick<PluginInstance, "params">) =>
  plugin.params.filter((p) => !/^s\d+$/.test(p.id)).length;
