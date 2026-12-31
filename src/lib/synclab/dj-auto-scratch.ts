/**
 * Automatic scratch DJ: classic hip hop scratches described as what the two hands do — where the
 * record hand has moved the record and when the fader hand has the sound open — and rendered
 * offline from any sample. One render feeds the DJ Decks preview and the clip added to the song,
 * so what you hear is exactly what lands on the timeline.
 */
export type ScratchKind =
  | "rest"
  | "play"
  | "baby"
  | "forward"
  | "backward"
  | "chirp"
  | "stab"
  | "transformer"
  | "tear"
  | "scribble"
  | "flare"
  | "orbit"
  | "crab"
  | "drag"
  | "military"
  | "laser";

export interface ScratchMove {
  name: string;
  hint: string;
  /** record hand: [time 0…1 through the slot, record position in strokes from the sample start] */
  hand: [number, number][];
  /** smooth = the hand eases in and out of each stroke; otherwise it moves at a steady speed */
  smooth: boolean;
  /** fader hand: the parts of the slot (0…1) where the sound is open */
  open: [number, number][];
}

const ALL: [number, number][] = [[0, 1]];
const gates = (from: number, to: number, count: number, duty: number): [number, number][] =>
  Array.from({ length: count }, (_, i) => {
    const w = (to - from) / count;
    return [from + i * w, from + i * w + w * duty] as [number, number];
  });

export const SCRATCH_MOVES: Record<ScratchKind, ScratchMove> = {
  rest: { name: "Rest", hint: "Silence.", hand: [[0, 0], [1, 0]], smooth: false, open: [] },
  play: {
    name: "Let it play",
    hint: "Lets the sample play forward.",
    hand: [[0, 0], [1, 2]],
    smooth: false,
    open: [[0, 0.97]],
  },
  baby: {
    name: "Baby",
    hint: "Forward and back, fader open.",
    hand: [[0, 0], [0.5, 1], [1, 0]],
    smooth: true,
    open: ALL,
  },
  forward: {
    name: "Forward",
    hint: "Plays forward, pulls back silently.",
    hand: [[0, 0], [0.6, 1.2], [1, 0]],
    smooth: false,
    open: [[0, 0.58]],
  },
  backward: {
    name: "Backward",
    hint: "Pushes silently, sounds on the pull back.",
    hand: [[0, 0], [0.4, 1.2], [1, 0]],
    smooth: false,
    open: [[0.42, 1]],
  },
  chirp: {
    name: "Chirp",
    hint: "Fader closes on the push, opens on the pull.",
    hand: [[0, 0], [0.5, 1], [1, 0]],
    smooth: true,
    open: [[0, 0.36], [0.64, 1]],
  },
  stab: {
    name: "Stab",
    hint: "One short, sharp forward cut.",
    hand: [[0, 0], [0.22, 0.9], [1, 0]],
    smooth: false,
    open: [[0, 0.2]],
  },
  transformer: {
    name: "Transformer",
    hint: "Slow drag chopped by the fader.",
    hand: [[0, 0], [0.5, 1], [1, 0]],
    smooth: false,
    open: gates(0, 1, 8, 0.5),
  },
  tear: {
    name: "Tear",
    hint: "Forward in two pushes, one pull back.",
    hand: [[0, 0], [0.22, 0.5], [0.34, 0.5], [0.56, 1], [1, 0]],
    smooth: true,
    open: ALL,
  },
  scribble: {
    name: "Scribble",
    hint: "Tiny, very fast back-and-forth.",
    hand: Array.from({ length: 17 }, (_, i) => [i / 16, i % 2 ? 0.22 : 0] as [number, number]),
    smooth: true,
    open: ALL,
  },
  flare: {
    name: "Flare",
    hint: "One fader click in each stroke.",
    hand: [[0, 0], [0.5, 1], [1, 0]],
    smooth: true,
    open: [[0, 0.21], [0.29, 0.71], [0.79, 1]],
  },
  orbit: {
    name: "Orbit",
    hint: "Two fader clicks in each stroke.",
    hand: [[0, 0], [0.5, 1], [1, 0]],
    smooth: true,
    open: [[0, 0.13], [0.2, 0.3], [0.37, 0.63], [0.7, 0.8], [0.87, 1]],
  },
  crab: {
    name: "Crab",
    hint: "Four quick finger taps on each stroke.",
    hand: [[0, 0], [0.5, 1], [1, 0]],
    smooth: false,
    open: [...gates(0, 0.5, 4, 0.6), ...gates(0.5, 1, 4, 0.6)],
  },
  drag: {
    name: "Drag",
    hint: "Slow, low drag forward and back.",
    hand: [[0, 0], [0.5, 0.4], [1, 0]],
    smooth: true,
    open: ALL,
  },
  military: {
    name: "Military",
    hint: "Marching rhythm: long, short-short.",
    hand: [[0, 0], [0.25, 1], [0.5, 0], [0.625, 0.6], [0.75, 0], [0.875, 0.6], [1, 0]],
    smooth: true,
    open: ALL,
  },
  laser: {
    name: "Laser",
    hint: "Speeds up into a rising zap.",
    hand: [[0, 0], [0.15, 0.08], [0.3, 0.3], [0.45, 0.75], [0.6, 1.5], [1, 0]],
    smooth: false,
    open: [[0, 0.59]],
  },
};

/** Every scratch the Auto DJ knows, in palette order. */
export const SCRATCH_KINDS = Object.keys(SCRATCH_MOVES) as ScratchKind[];

/** Record position (strokes from the sample start) at time u (0…1) through a slot. */
export function handAt(kind: ScratchKind, u: number): number {
  const pts = SCRATCH_MOVES[kind].hand;
  const smooth = SCRATCH_MOVES[kind].smooth;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!,
      b = pts[i]!;
    if (u <= b[0] || i === pts.length - 1) {
      const span = b[0] - a[0];
      let f = span > 0 ? Math.min(1, Math.max(0, (u - a[0]) / span)) : 1;
      if (smooth) f = 0.5 - 0.5 * Math.cos(Math.PI * f);
      return a[1] + (b[1] - a[1]) * f;
    }
  }
  return 0;
}

/** Whether the fader hand has the sound open at time u (0…1) through a slot. */
export function faderOpen(kind: ScratchKind, u: number): boolean {
  for (const [a, b] of SCRATCH_MOVES[kind].open) if (u >= a && u < b) return true;
  return false;
}

export type ScratchStyle = "classic" | "battle" | "smooth" | "choppy";
export const SCRATCH_STYLES: { id: ScratchStyle; name: string }[] = [
  { id: "classic", name: "Classic" },
  { id: "battle", name: "Battle" },
  { id: "smooth", name: "Smooth" },
  { id: "choppy", name: "Choppy" },
];
const WEIGHTS: Record<ScratchStyle, Partial<Record<ScratchKind, number>>> = {
  classic: { baby: 5, forward: 4, chirp: 3, stab: 2, tear: 2, backward: 1, rest: 2, transformer: 1 },
  battle: { flare: 4, orbit: 3, crab: 4, chirp: 3, scribble: 2, transformer: 2, laser: 1, stab: 2, tear: 2 },
  smooth: { baby: 4, drag: 3, tear: 3, forward: 3, military: 2, rest: 2, flare: 1 },
  choppy: { transformer: 4, stab: 4, crab: 3, chirp: 3, rest: 3, forward: 2, backward: 1 },
};

function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * The Auto DJ's routine: one scratch per slot. Bars answer each other (A B A C) like a DJ's
 * phrase, and the last slot lets the sample play out. The same seed always gives the same routine.
 */
export function autoRoutine(
  style: ScratchStyle,
  bars: number,
  slotsPerBeat: number,
  seed: number,
  beatsPerBar = 4,
): ScratchKind[] {
  const rand = rng(seed);
  const table = Object.entries(WEIGHTS[style]) as [ScratchKind, number][];
  const total = table.reduce((s, [, w]) => s + w, 0);
  const pick = (): ScratchKind => {
    let x = rand() * total;
    for (const [k, w] of table) if ((x -= w) < 0) return k;
    return "baby";
  };
  const perBar = Math.max(1, Math.round(beatsPerBar * slotsPerBeat));
  const bar = (): ScratchKind[] => {
    const b = Array.from({ length: perBar }, pick);
    if (b[0] === "rest") b[0] = "baby"; // a phrase starts with sound
    return b;
  };
  const a = bar(),
    b = bar();
  const out: ScratchKind[] = [];
  for (let i = 0; i < bars; i++) out.push(...(i % 4 === 0 || i % 4 === 2 ? a : i % 4 === 1 ? b : bar()));
  if (out.length) out[out.length - 1] = "play";
  return out;
}

export interface ScratchRoutine {
  slots: ScratchKind[];
  /** 1 = one scratch per beat, 2 = per half beat, 4 = per quarter beat */
  slotsPerBeat: number;
  bpm: number;
  /** hand speed: 1 plays the sample near its own pitch, lower is deeper, higher is sharper */
  speed: number;
  /** where in the sample (seconds) the record is cued */
  start: number;
}

export const slotSeconds = (r: Pick<ScratchRoutine, "bpm" | "slotsPerBeat">) =>
  60 / Math.max(20, r.bpm) / Math.max(1, r.slotsPerBeat);
export const routineSeconds = (r: ScratchRoutine) => r.slots.length * slotSeconds(r);

/** Renders the routine from the sample. Deterministic; the fader edge is smoothed so cuts never click. */
export function renderScratch(
  channels: Float32Array[],
  sampleRate: number,
  r: ScratchRoutine,
): { left: Float32Array; right: Float32Array; sampleRate: number } {
  const slot = slotSeconds(r);
  const slotFrames = Math.max(1, Math.round(slot * sampleRate));
  const frames = slotFrames * r.slots.length;
  const left = new Float32Array(frames),
    right = new Float32Array(frames);
  const srcL = channels[0],
    srcR = channels[1] ?? channels[0];
  if (!srcL || !srcR || !srcL.length) return { left, right, sampleRate };
  const last = srcL.length - 1;
  const stroke = slot * Math.max(0.1, r.speed) * 0.5 * sampleRate; // frames in one stroke
  const cue = Math.max(0, Math.min(last, r.start * sampleRate));
  const smooth = 1 - Math.exp(-1 / (0.0015 * sampleRate));
  let gain = 0;
  for (let s = 0; s < r.slots.length; s++) {
    const kind = r.slots[s] ?? "rest";
    const base = s * slotFrames;
    for (let i = 0; i < slotFrames; i++) {
      const u = i / slotFrames;
      gain += ((faderOpen(kind, u) ? 1 : 0) - gain) * smooth;
      if (gain < 1e-4) continue;
      const pos = cue + handAt(kind, u) * stroke;
      if (pos < 0 || pos >= last) continue;
      const k = Math.floor(pos),
        f = pos - k;
      left[base + i] = ((srcL[k] ?? 0) * (1 - f) + (srcL[k + 1] ?? 0) * f) * gain;
      right[base + i] = ((srcR[k] ?? 0) * (1 - f) + (srcR[k + 1] ?? 0) * f) * gain;
    }
  }
  return { left, right, sampleRate };
}

/** Keeps the scratches already chosen when the routine gets longer or shorter. */
export function resizeSlots(slots: ScratchKind[], length: number): ScratchKind[] {
  if (!slots.length) return Array.from({ length }, () => "baby" as ScratchKind);
  return Array.from({ length }, (_, i) => slots[i % slots.length] ?? "rest");
}
