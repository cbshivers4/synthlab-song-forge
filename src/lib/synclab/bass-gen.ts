/** Rule-based bassline generator (music theory, not AI). Steps are sixteenth notes. */
import type { MidiNote, Track } from "./types";

export type BassStyle =
  | "roots"
  | "octave"
  | "walking"
  | "808"
  | "funk"
  | "detroit"
  | "electro"
  | "house"
  | "trance"
  | "ghettotech";
export const BASS_STYLES: { id: BassStyle; label: string; hint: string }[] = [
  { id: "roots", label: "Roots", hint: "One long root note per chord." },
  { id: "octave", label: "Octave bounce", hint: "Disco/house root–octave eighths." },
  { id: "walking", label: "Walking", hint: "Quarter notes stepping toward the next chord." },
  { id: "808", label: "808 trap", hint: "Long subs with syncopated re-hits." },
  { id: "funk", label: "Funk", hint: "Syncopated sixteenths with fifths and octaves." },
  {
    id: "detroit",
    label: "Detroit techno",
    hint: "Rolling off-beat sixteenths that sit between the kicks.",
  },
  {
    id: "electro",
    label: "Electro",
    hint: "Syncopated 808-style line with octave and seventh jumps.",
  },
  {
    id: "house",
    label: "House",
    hint: "Off-beat bass on the 'and' of every beat with a fifth pickup.",
  },
  { id: "trance", label: "Trance", hint: "Galloping 16ths on the three off-steps of each beat." },
  {
    id: "ghettotech",
    label: "Ghetto tech",
    hint: "Fast booty-bass bounce with long subs and quick re-hits.",
  },
];

/** Genre starting points: pattern, sound, key, progression and the usual tempo. */
/** One riff note inside a 16-step bar: [step, length, semitones above the bar's root, velocity]. */
export type RiffNote = [number, number, number, number];

/**
 * Genre starting points. Each has its own two-bar riff (bar A, then answer bar B) so every
 * template plays a different bass melody, not just a different rhythm. Intervals follow the key.
 */
export const BASS_TEMPLATES: {
  id: string;
  label: string;
  style: BassStyle;
  sound: string;
  octave: number;
  tonic: number;
  minor: boolean;
  prog: string;
  bpm: number;
  riff: [RiffNote[], RiffNote[]];
}[] = [
  {
    id: "detroit-techno",
    label: "Detroit Techno",
    style: "detroit",
    sound: "Techno Drone Bass",
    octave: 1,
    tonic: 5,
    minor: true,
    prog: "1-1-1-1",
    bpm: 132,
    riff: [
      [
        [2, 1, 0, 0.9],
        [3, 1, 12, 0.7],
        [6, 1, 0, 0.9],
        [7, 1, 10, 0.7],
        [10, 1, 0, 0.9],
        [11, 1, 12, 0.7],
        [14, 1, 7, 0.85],
        [15, 1, 3, 0.7],
      ],
      [
        [2, 1, 0, 0.9],
        [3, 1, 12, 0.7],
        [6, 1, 3, 0.9],
        [7, 1, 5, 0.75],
        [10, 1, 7, 0.9],
        [11, 1, 10, 0.75],
        [14, 2, 12, 0.85],
      ],
    ],
  },
  {
    id: "electro",
    label: "Electro",
    style: "electro",
    sound: "Sub Bass",
    octave: 1,
    tonic: 0,
    minor: true,
    prog: "1-6-4-5",
    bpm: 126,
    riff: [
      [
        [0, 3, 0, 1],
        [3, 1, 0, 0.75],
        [4, 2, 12, 0.85],
        [7, 1, 10, 0.7],
        [10, 2, 7, 0.85],
        [13, 1, 5, 0.7],
        [14, 2, 3, 0.8],
      ],
      [
        [0, 3, 0, 1],
        [3, 1, 0, 0.75],
        [6, 2, 3, 0.85],
        [8, 2, 5, 0.85],
        [10, 1, 7, 0.75],
        [12, 4, 10, 0.85],
      ],
    ],
  },
  {
    id: "house",
    label: "House",
    style: "house",
    sound: "Round Bass",
    octave: 1,
    tonic: 9,
    minor: true,
    prog: "1-6-4-5",
    bpm: 124,
    riff: [
      [
        [2, 2, 0, 0.9],
        [6, 2, 0, 0.85],
        [9, 1, 12, 0.7],
        [10, 2, 0, 0.9],
        [14, 2, 7, 0.85],
      ],
      [
        [2, 2, 0, 0.9],
        [6, 2, 3, 0.85],
        [10, 2, 5, 0.9],
        [13, 1, 7, 0.7],
        [14, 2, 10, 0.85],
      ],
    ],
  },
  {
    id: "trance",
    label: "Trance",
    style: "trance",
    sound: "Reese Bass",
    octave: 1,
    tonic: 9,
    minor: true,
    prog: "6-4-1-5",
    bpm: 138,
    riff: [
      [
        [1, 1, 0, 0.8],
        [2, 1, 0, 0.7],
        [3, 1, 12, 0.75],
        [5, 1, 0, 0.8],
        [6, 1, 0, 0.7],
        [7, 1, 12, 0.75],
        [9, 1, 0, 0.8],
        [10, 1, 0, 0.7],
        [11, 1, 12, 0.75],
        [13, 1, 7, 0.8],
        [14, 1, 7, 0.7],
        [15, 1, 12, 0.75],
      ],
      [
        [1, 1, 0, 0.8],
        [2, 1, 0, 0.7],
        [3, 1, 12, 0.75],
        [5, 1, 3, 0.8],
        [6, 1, 3, 0.7],
        [7, 1, 15, 0.75],
        [9, 1, 5, 0.8],
        [10, 1, 5, 0.7],
        [11, 1, 17, 0.75],
        [13, 1, 7, 0.8],
        [14, 1, 7, 0.7],
        [15, 1, 19, 0.75],
      ],
    ],
  },
  {
    id: "ghetto-tech",
    label: "Ghetto Tech",
    style: "ghettotech",
    sound: "Ghetto Tech Bass",
    octave: 1,
    tonic: 7,
    minor: true,
    prog: "1-1-1-1",
    bpm: 150,
    riff: [
      [
        [0, 3, 0, 1],
        [3, 1, 0, 0.8],
        [4, 1, 12, 0.85],
        [6, 2, 0, 0.9],
        [8, 3, 0, 1],
        [11, 1, 0, 0.8],
        [12, 2, 10, 0.85],
        [14, 2, 12, 0.85],
      ],
      [
        [0, 3, 0, 1],
        [3, 1, 3, 0.8],
        [4, 2, 5, 0.85],
        [6, 2, 7, 0.9],
        [8, 3, 0, 1],
        [11, 1, 7, 0.8],
        [12, 1, 10, 0.85],
        [13, 1, 12, 0.8],
        [14, 2, 15, 0.85],
      ],
    ],
  },
];

/** A template's riff over the chord roots: bar A on even bars, answer bar B on odd bars, fitted to the bar length. */
export function riffBass(
  roots: number[],
  riff: [RiffNote[], RiffNote[]],
  barSteps: number,
  octave = 1,
): MidiNote[] {
  const base = 12 * (octave + 1);
  const out: MidiNote[] = [];
  let k = 0;
  roots.forEach((pc, b) => {
    const s0 = b * barSteps;
    for (const [s, l, iv, v] of riff[b % 2]!) {
      if (s >= barSteps) continue;
      out.push({
        id: `bass-${Date.now()}-${k++}`,
        step: s0 + s,
        length: Math.min(l, barSteps - s),
        pitch: base + pc + iv,
        velocity: v,
      });
    }
  });
  return out;
}

export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
export const PROGRESSIONS: { id: string; label: string; degrees: number[] }[] = [
  { id: "1-5-6-4", label: "I – V – vi – IV", degrees: [0, 4, 5, 3] },
  { id: "1-6-4-5", label: "I – vi – IV – V", degrees: [0, 5, 3, 4] },
  { id: "1-4-5-1", label: "I – IV – V – I", degrees: [0, 3, 4, 0] },
  { id: "6-4-1-5", label: "vi – IV – I – V", degrees: [5, 3, 0, 4] },
  { id: "1-1-1-1", label: "One-chord groove", degrees: [0, 0, 0, 0] },
];

/** Root pitch class for each bar from progression in a key. */
export function rootsFromKey(tonic: number, minor: boolean, degrees: number[], bars: number) {
  const scale = minor ? MINOR : MAJOR;
  return Array.from(
    { length: bars },
    (_, b) => (tonic + scale[degrees[b % degrees.length]!]!) % 12,
  );
}

/** Root per bar from the lowest note sounding in each bar of the song's note tracks. */
export function rootsFromTracks(
  tracks: Track[],
  bars: number,
  barSteps: number,
): (number | null)[] {
  return Array.from({ length: bars }, (_, b) => {
    let low: number | null = null;
    for (const t of tracks) {
      if (t.kind !== "instrument" || t.muted || !t.notes?.length || /bass/i.test(t.name)) continue;
      const len = Math.max(1, t.steps || barSteps);
      for (const n of t.notes) {
        const s = n.step % len;
        for (let rep = 0; rep * len < bars * barSteps; rep++) {
          const at = s + rep * len;
          if (
            at < (b + 1) * barSteps &&
            at + n.length > b * barSteps &&
            (low === null || n.pitch < low)
          )
            low = n.pitch;
        }
      }
    }
    return low === null ? null : low % 12;
  });
}

export function generateBass(
  roots: number[],
  style: BassStyle,
  barSteps: number,
  octave = 1,
): MidiNote[] {
  const base = 12 * (octave + 1); // octave 1 → C1 = 24
  const out: MidiNote[] = [];
  let k = 0;
  const add = (step: number, length: number, pitch: number, velocity = 0.85) =>
    out.push({ id: `bass-${Date.now()}-${k++}`, step, length, pitch, velocity });
  roots.forEach((pc, b) => {
    const r = base + pc;
    const s0 = b * barSteps;
    const next = base + roots[(b + 1) % roots.length]!;
    if (style === "roots") add(s0, barSteps, r);
    if (style === "octave")
      for (let s = 0; s < barSteps; s += 2)
        add(s0 + s, 2, s % 4 === 0 ? r : r + 12, s % 4 === 0 ? 0.9 : 0.7);
    if (style === "walking") {
      const beats = Math.max(1, Math.round(barSteps / 4));
      const pts = [r, r + 4, r + 7, next > r ? next - 1 : next + 1];
      for (let i = 0; i < beats; i++)
        add(s0 + i * 4, 4, pts[Math.min(i, 3)]!, i === 0 ? 0.9 : 0.75);
    }
    if (style === "808") {
      add(s0, 6, r, 1);
      add(s0 + 7, 3, r, 0.8);
      if (barSteps >= 16) {
        add(s0 + 10, 6, b % 2 ? r + 12 : r, 0.9);
      }
    }
    const groove = (pat: [number, number, number, number?][]) =>
      pat
        .filter(([s]) => s < barSteps)
        .forEach(([s, l, iv, v]) => add(s0 + s, Math.min(l, barSteps - s), r + iv, v ?? 0.8));
    if (style === "detroit") {
      const pat: [number, number, number, number?][] = [];
      for (let beat = 0; beat * 4 < barSteps; beat++)
        pat.push([beat * 4 + 2, 1, 0, 0.9], [beat * 4 + 3, 1, beat === 3 ? 12 : 0, 0.7]);
      groove(pat);
    }
    if (style === "electro")
      groove([
        [0, 2, 0, 1],
        [3, 1, 0, 0.75],
        [6, 1, 12, 0.85],
        [8, 2, 0, 0.9],
        [10, 1, 10, 0.75],
        [12, 1, 7, 0.8],
        [14, 2, 12, 0.85],
      ]);
    if (style === "house")
      groove([
        [2, 2, 0, 0.9],
        [6, 2, 0, 0.85],
        [10, 2, 0, 0.9],
        [13, 1, 12, 0.7],
        [14, 2, 7, 0.8],
      ]);
    if (style === "trance") {
      const pat: [number, number, number, number?][] = [];
      for (let beat = 0; beat * 4 < barSteps; beat++)
        pat.push([beat * 4 + 1, 1, 0, 0.75], [beat * 4 + 2, 1, 0, 0.9], [beat * 4 + 3, 1, 0, 0.75]);
      groove(pat);
    }
    if (style === "ghettotech")
      groove([
        [0, 3, 0, 1],
        [3, 1, 0, 0.8],
        [6, 2, 0, 0.9],
        [10, 1, 12, 0.8],
        [11, 1, 0, 0.85],
        [14, 2, 10, 0.8],
      ]);
    if (style === "funk") {
      const pat: [number, number, number][] = [
        [0, 2, 0],
        [3, 1, 12],
        [6, 2, 7],
        [8, 1, 0],
        [10, 1, 0],
        [11, 2, 12],
        [14, 2, 10],
      ];
      pat
        .filter(([s]) => s < barSteps)
        .forEach(([s, l, iv], i) => add(s0 + s, l, r + iv, i === 0 ? 0.95 : 0.75));
    }
  });
  return out;
}

/** Clean, headroom-safe version of a bass preset for generated basslines. Root causes of the
 *  distortion it removes: the always-on voice saturation stage (6x gain into a soft clipper),
 *  preset oscillators pitched 1-2 octaves below the written note (C1 notes sounding at 8-16 Hz,
 *  which speakers can only reproduce as distorted harmonics), drive/distortion/bitcrush,
 *  hot resonance, stacked unison voices and instant attacks/releases that click. */
export function cleanBassPatch(
  p: import("./types").SynthPatch,
  /** Tech basses keep their quick filter snap (the electro "zap"); everything else stays as clean. */
  tech = false,
): import("./types").SynthPatch {
  const q: import("./types").SynthPatch = JSON.parse(JSON.stringify(p));
  q.clean = true;
  q.drive = 0;
  // A resonant peak on a bass reads as buzz/grit: keep the filter smooth (Q ≈ 0.7–1).
  q.resonance = Math.min(q.resonance, 1);
  if (q.filter2) q.filter2 = { ...q.filter2, resonance: Math.min(q.filter2.resonance, 1) };
  // Saw/square partials above ~1 kHz are what sounds "distorted" on a bass: keep the tone round,
  // and stop the filter envelope or LFOs from sweeping it back open.
  const bright = q.oscillators.some((o) => o.on && (o.wave === "sawtooth" || o.wave === "square"));
  q.cutoff = Math.min(q.cutoff, bright ? 650 : 1200);
  q.filterEnv = tech
    ? // A short sweep that is closed again within a quarter second: punch without lasting buzz.
      {
        ...q.filterEnv,
        amount: Math.min(q.filterEnv.amount, 1700),
        decay: Math.min(q.filterEnv.decay, 0.25),
        sustain: Math.min(q.filterEnv.sustain, 0.15),
      }
    : { ...q.filterEnv, amount: Math.min(q.filterEnv.amount, bright ? 300 : 600) }; // Hz of sweep
  q.lfos = q.lfos.map((l) =>
    l.destination === "pitch" || l.destination === "filter" ? { ...l, amount: l.amount * 0.3 } : l,
  );
  q.analog = Math.min(q.analog ?? 0, 0.05);
  q.noise = 0;
  q.unison = { ...q.unison, voices: 1, detune: 0 };
  q.voiceMode = "mono";
  q.fx = {
    ...q.fx,
    distortion: 0,
    saturation: 0,
    bitcrush: 0,
    chorus: 0,
    flanger: 0,
    phaser: 0,
    delay: 0,
    reverb: Math.min(q.fx.reverb, 0.05),
  };
  q.amp = {
    ...q.amp,
    attack: Math.max(0.003, q.amp.attack),
    release: Math.max(0.03, q.amp.release),
  };
  const on = q.oscillators.filter((o) => o.on);
  // The generator already writes notes in the bass register its Octave menu names, so lift the
  // preset's own sub-octave offset (keeping the oscillators' spacing) to sound at that pitch.
  const lowest = on.length ? Math.min(...on.map((o) => o.octave)) : 0;
  if (lowest < 0) q.oscillators = q.oscillators.map((o) => ({ ...o, octave: o.octave - lowest }));
  const sum = on.reduce((s, o) => s + o.level, 0);
  if (sum > 0.7)
    q.oscillators = q.oscillators.map((o) => (o.on ? { ...o, level: (o.level * 0.7) / sum } : o));
  return q;
}

/** Small repeatable random generator so the same variation number always gives the same bassline. */
function seeded(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rhythm cells (in 16th steps) used to break long held notes into a new groove. */
const RHYTHM_CELLS: number[][] = [
  [4, 4, 4, 4],
  [6, 2, 6, 2],
  [3, 3, 2, 3, 3, 2],
  [8, 4, 4],
  [2, 2, 4, 2, 2, 4],
  [4, 2, 2, 4, 4],
  [6, 6, 4],
  [3, 1, 2, 2, 3, 1, 4],
];

const shape = (list: MidiNote[]) => list.map((n) => `${n.step}:${n.length}:${n.pitch}`).join(",");

/**
 * Regenerate: a new take on the same bassline. Variation 0 returns the notes unchanged; every other
 * variation number gives a different line (the same number always gives the same line).
 * Each bar keeps its first (root) note; long held notes can be broken into a new rhythm, other notes
 * may move to the octave, fifth or the key's third, and short ghost notes can fill one-step gaps.
 * Notes never leave their bar or overlap.
 */
export function varyBass(
  notes: MidiNote[],
  variation: number,
  minor: boolean,
  barSteps: number,
): MidiNote[] {
  if (!variation || notes.length === 0) return notes;
  const rnd = seeded(variation);
  const third = minor ? 3 : 4;
  const moves = [0, 7, 12, third, minor ? 10 : 9];
  const sorted = [...notes].sort((a, b) => a.step - b.step);
  const rootOf = new Map<number, number>();
  for (const n of sorted) {
    const bar = Math.floor(n.step / barSteps);
    if (!rootOf.has(bar)) rootOf.set(bar, n.pitch);
  }
  const bars = Math.max(1, rootOf.size);
  // Sparse lines (one held note per bar) always get a new rhythm, otherwise most held notes do.
  const splitChance = sorted.length <= bars ? 1 : 0.6;
  let k = 0;
  const split: MidiNote[] = [];
  for (const n of sorted) {
    if (n.length < 4 || rnd() >= splitChance) {
      split.push({ ...n });
      continue;
    }
    const root = rootOf.get(Math.floor(n.step / barSteps))!;
    const cell = RHYTHM_CELLS[Math.floor(rnd() * RHYTHM_CELLS.length)]!;
    let at = 0;
    for (let i = 0; at < n.length; i = (i + 1) % cell.length) {
      const len = Math.min(cell[i]!, n.length - at);
      const pitch =
        at === 0
          ? n.pitch
          : rnd() < 0.5
            ? root + moves[Math.floor(rnd() * moves.length)]!
            : n.pitch;
      split.push({
        id: `${n.id}-v${variation}-${k++}`,
        step: n.step + at,
        length: len,
        pitch,
        velocity: at === 0 ? n.velocity : 0.7 + rnd() * 0.15,
      });
      at += len;
    }
  }
  const out: MidiNote[] = split.map((n) => {
    const bar = Math.floor(n.step / barSteps);
    const root = rootOf.get(bar)!;
    if (
      n.step === bar * barSteps ||
      n.step === split.find((m) => Math.floor(m.step / barSteps) === bar)!.step
    )
      return n;
    if (rnd() < 0.4)
      return {
        ...n,
        pitch: root + moves[Math.floor(rnd() * moves.length)]!,
        velocity: Math.min(1, Math.max(0.5, n.velocity + (rnd() - 0.5) * 0.2)),
      };
    return n;
  });
  const taken = new Set<number>();
  for (const n of out) for (let s = n.step; s < n.step + n.length; s++) taken.add(s);
  for (const n of [...out]) {
    const s = n.step + n.length;
    const bar = Math.floor(n.step / barSteps);
    if (Math.floor(s / barSteps) !== bar || taken.has(s) || rnd() >= 0.2) continue;
    taken.add(s);
    out.push({
      id: `${n.id}-ghost-${variation}-${k++}`,
      step: s,
      length: 1,
      pitch: rootOf.get(bar)!,
      velocity: 0.55,
    });
  }
  out.sort((a, b) => a.step - b.step);
  // Never hand back the same line: nudge one later note to another chord tone.
  if (shape(out) === shape(sorted)) {
    const later = out.filter(
      (n) =>
        n.step % barSteps !== 0 &&
        n.step !==
          out.find((m) => Math.floor(m.step / barSteps) === Math.floor(n.step / barSteps))!.step,
    );
    const pick = later[variation % Math.max(1, later.length)];
    if (pick) {
      const root = rootOf.get(Math.floor(pick.step / barSteps))!;
      const options = moves.map((m) => root + m).filter((p) => p !== pick.pitch);
      pick.pitch = options[variation % options.length]!;
    } else {
      const longest = out.reduce((a, b) => (b.length > a.length ? b : a));
      if (longest.length >= 2) {
        const half = Math.floor(longest.length / 2);
        longest.length -= half;
        out.push({
          id: `${longest.id}-v${variation}-${k++}`,
          step: longest.step + longest.length,
          length: half,
          pitch: longest.pitch + 7,
          velocity: 0.7,
        });
        out.sort((a, b) => a.step - b.step);
      }
    }
  }
  return out;
}
