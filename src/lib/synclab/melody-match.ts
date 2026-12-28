/**
 * Melody Match: parts written to fit a melody that is already in the song — a voice line,
 * a repeated vocal-sample rhythm, drums, chords, an answering line and an arpeggio.
 * Pure and deterministic (same melody + same seed = same part), so previews, the timeline and
 * tests agree. Nothing here makes sound; the panel turns these into ordinary channels.
 */
import type { Track } from "./types";

export interface MatchNote {
  step: number;
  length: number;
  pitch: number;
  velocity: number;
}
export interface MatchHit {
  step: number;
  kind: string;
  velocity: number;
}
export interface Melody {
  notes: MatchNote[];
  /** loop length in steps (whole bars) */
  steps: number;
}
export interface SongKey {
  /** pitch class of the home note, 0 = C */
  root: number;
  minor: boolean;
}

export const MAX_MATCH_BARS = 16;
const PREVIEW = "PREVIEW · ";
const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
export const keyName = (k: SongKey) => `${NAMES[k.root % 12]} ${k.minor ? "minor" : "major"}`;

/** Deterministic 0..1 from a few numbers (no Math.random, so results repeat). */
export function rand01(...parts: number[]): number {
  let h = 2166136261;
  for (const p of parts) {
    h ^= Math.round(p * 1000) + 0x9e3779b9;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
  }
  return ((h >>> 0) % 100000) / 100000;
}

const isSynth = (t: Track) => t.kind === "instrument" || t.kind === "midi";
export const melodyCandidates = (tracks: Track[]) =>
  tracks.filter((t) => isSynth(t) && (t.notes?.length ?? 0) > 0 && !t.name.startsWith(PREVIEW));

/** The channel to match: the selected synth when it has notes, otherwise the highest-playing one. */
export function pickMelodyTrack(tracks: Track[], selectedId?: string | null): Track | undefined {
  const all = melodyCandidates(tracks);
  const chosen = all.find((t) => t.id === selectedId);
  if (chosen) return chosen;
  const mean = (t: Track) =>
    (t.notes ?? []).reduce((a, n) => a + n.pitch, 0) / Math.max(1, t.notes?.length ?? 0);
  return [...all].sort((a, b) => mean(b) - mean(a))[0];
}

/** The melody's own notes and its length in whole bars (at most MAX_MATCH_BARS). */
export function melodyOf(track: Pick<Track, "notes" | "steps">, barSteps: number): Melody {
  const bar = Math.max(1, barSteps);
  const cap = bar * MAX_MATCH_BARS;
  const notes = (track.notes ?? [])
    .filter((n) => n.step >= 0 && n.step < cap)
    .map((n) => ({
      step: Math.round(n.step),
      length: Math.max(1, Math.round(n.length)),
      pitch: n.pitch,
      velocity: n.velocity,
    }))
    .sort((a, b) => a.step - b.step || b.pitch - a.pitch);
  const end = Math.max(track.steps || 0, ...notes.map((n) => n.step + 1));
  const steps = Math.min(cap, Math.max(bar, Math.ceil(end / bar) * bar));
  return { notes, steps };
}

const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

/** Key by matching how long each note name sounds against major/minor profiles. */
export function detectKey(notes: MatchNote[]): SongKey {
  const w = new Array<number>(12).fill(0);
  for (const n of notes) w[((n.pitch % 12) + 12) % 12]! += n.length;
  if (!notes.length) return { root: 0, minor: true };
  let best: SongKey = { root: 0, minor: false };
  let top = -Infinity;
  for (let root = 0; root < 12; root++)
    for (const minor of [false, true]) {
      const prof = minor ? MINOR : MAJOR;
      let score = 0;
      for (let pc = 0; pc < 12; pc++) score += w[pc]! * prof[(pc - root + 12) % 12]!;
      // The first and lowest notes usually sit on the home note.
      if (notes[0]!.pitch % 12 === root) score *= 1.04;
      if (score > top) {
        top = score;
        best = { root, minor };
      }
    }
  return best;
}

export const scaleOf = (k: SongKey) =>
  (k.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11]).map((s) => (s + k.root) % 12);

/** One three-note chord (as pitch classes, root first) per bar, chosen from the key to fit that bar's melody notes. */
export function barChords(mel: Melody, key: SongKey, barSteps: number): number[][] {
  const scale = scaleOf(key);
  // Scale degrees that make plain major/minor chords, favourites first.
  const degrees = key.minor ? [0, 5, 3, 6, 4, 2] : [0, 3, 4, 5, 1, 2];
  const triads = degrees.map((d) => [scale[d]!, scale[(d + 2) % 7]!, scale[(d + 4) % 7]!]);
  const bars = Math.max(1, Math.round(mel.steps / barSteps));
  const out: number[][] = [];
  for (let b = 0; b < bars; b++) {
    const from = b * barSteps;
    const inBar = mel.notes.filter((n) => n.step >= from && n.step < from + barSteps);
    let best = out[b - 1] ?? triads[0]!;
    let top = 0;
    triads.forEach((tri, i) => {
      let score = 0;
      for (const n of inBar) {
        const at = tri.indexOf(((n.pitch % 12) + 12) % 12);
        if (at >= 0) score += n.length * (at === 0 ? 1.3 : 1) * (n.step === from ? 1.5 : 1);
      }
      score *= 1 - i * 0.03;
      if (score > top) {
        top = score;
        best = tri;
      }
    });
    out.push(best);
  }
  return out;
}

/** Lowest pitch at or above `floor` with pitch class `pc`. */
const above = (pc: number, floor: number) => floor + ((((pc - floor) % 12) + 12) % 12);

export const CHORD_STYLES = [
  "Long chords",
  "Wide chords",
  "Off-beat stabs",
  "Pushed chords",
  "Seventh chords",
  "Pulsing chords",
] as const;
/**
 * Where each chord style strikes in a bar: [step, length]; lengths are capped at the bar.
 * One-step hits are quiet ghost chops, the way a rhythm player's hand keeps time between chords.
 */
const CHORD_HITS: [number, number][][] = [
  [[0, 16]],
  [[0, 16]],
  // House/gospel skank with a ghost chop pushing into the last stab.
  [
    [2, 2],
    [6, 2],
    [10, 2],
    [13, 1],
    [14, 2],
  ],
  // Pushed: every chord lands a 16th early, leaning into the next beat.
  [
    [0, 3],
    [3, 3],
    [6, 4],
    [11, 3],
    [14, 2],
  ],
  [[0, 16]],
  // Clavinet-style comping: chords on the beat, ghost chops in between.
  [
    [0, 2],
    [3, 1],
    [4, 2],
    [7, 1],
    [8, 2],
    [11, 1],
    [12, 2],
    [14, 1],
  ],
];
export const chordStyleName = (seed = 0) => CHORD_STYLES[seed % CHORD_STYLES.length]!;

/** One chord per bar; every seed plays it another way (held, wide, stabs, pushed, sevenths, pulse). */
export function padChords(mel: Melody, key: SongKey, barSteps: number, seed = 0): MatchNote[] {
  const style = seed % CHORD_STYLES.length;
  const scale = scaleOf(key);
  return barChords(mel, key, barSteps).flatMap((tri, b) => {
    const root = above(tri[0]!, 48);
    const third = above(tri[1]!, root);
    const fifth = above(tri[2]!, third);
    let pitches = [root, third, fifth];
    // Wide: the middle note moves up an octave and the root is doubled below.
    if (style === 1) pitches = [root - 12, root, fifth, third + 12];
    // Sevenths: the scale note a seventh above the chord's root joins in.
    if (style === 4) {
      const at = scale.indexOf(tri[0]!);
      if (at >= 0) pitches.push(above(scale[(at + 6) % 7]!, fifth));
    }
    // Stabbed styles carry the seventh on top: the soul chord of house and Detroit techno.
    if (style === 2 || style === 3 || style === 5) {
      const at = scale.indexOf(tri[0]!);
      if (at >= 0) pitches = [third, fifth, above(scale[(at + 6) % 7]!, fifth)];
    }
    const short = style === 2 || style === 3 || style === 5;
    return CHORD_HITS[style]!.filter(([s]) => s < barSteps).flatMap(([s, len]) =>
      pitches.map((pitch) => ({
        step: b * barSteps + s,
        length: Math.max(1, Math.min(len === 16 ? barSteps : len, barSteps - s)),
        pitch,
        velocity: !short ? 0.55 : len === 1 ? 0.4 : s % 4 === 0 ? 0.78 : 0.7,
      })),
    );
  });
}

const ARP_SHAPES = [
  [0, 1, 2, 3],
  [3, 2, 1, 0],
  [0, 1, 2, 3, 2, 1],
  [0, 2, 1, 3],
  [0, 3, 1, 2, 3, 1],
];
// Broken, syncopated 16ths rather than a straight machine-gun run.
const ARP_RHYTHMS = [
  "x.xx.xx.x.xx.x.x",
  "x..x..x.x..x..xx",
  "x.x.xx.xx.x.xxx.",
  "xx.x.xx.xx.x.xx.",
];

/** Broken chords that run through each bar's chord; every seed gives another shape and rhythm. */
export function arpeggio(mel: Melody, key: SongKey, barSteps: number, seed = 0): MatchNote[] {
  const shape = ARP_SHAPES[seed % ARP_SHAPES.length]!;
  const rhythm = ARP_RHYTHMS[Math.floor(seed / ARP_SHAPES.length + seed) % ARP_RHYTHMS.length]!;
  const out: MatchNote[] = [];
  barChords(mel, key, barSteps).forEach((tri, b) => {
    const root = above(tri[0]!, 60);
    const third = above(tri[1]!, root);
    const tones = [root, third, above(tri[2]!, third), root + 12];
    let k = 0;
    for (let s = 0; s < barSteps; s++) {
      if (rhythm[s % rhythm.length] !== "x") continue;
      out.push({
        step: b * barSteps + s,
        length: 1,
        pitch: tones[shape[k % shape.length]!]!,
        // Accent the beat, lean on the 8ths, and let the in-between 16ths sit back.
        velocity: s % 4 === 0 ? 0.84 : s % 2 === 0 ? 0.66 : 0.5,
      });
      k++;
    }
  });
  return out;
}

/** Steps where the melody is sounding. */
function busySteps(mel: Melody): boolean[] {
  const busy = new Array<boolean>(mel.steps).fill(false);
  for (const n of mel.notes)
    for (let s = n.step; s < Math.min(mel.steps, n.step + n.length); s++) busy[s] = true;
  return busy;
}

export const STAB_STYLES = [
  "Off-beat answers",
  "Pushed stabs",
  "Electro needles",
  "Backbeat chops",
  "Broken hits",
  "Turnaround stabs",
] as const;
const STAB_HITS = [
  [2, 6, 10, 14],
  [3, 7, 11, 15],
  [1, 5, 9, 13],
  [4, 12, 14],
  [2, 4, 10, 12],
  [6, 8, 14, 15],
];
export const stabStyleName = (seed = 0) => STAB_STYLES[seed % STAB_STYLES.length]!;

/** Short chord hits, favouring the spaces around the melody rather than holding under it. */
export function stabs(mel: Melody, key: SongKey, barSteps: number, seed = 0): MatchNote[] {
  const style = seed % STAB_STYLES.length;
  const busy = busySteps(mel);
  return barChords(mel, key, barSteps).flatMap((tri, b) => {
    const root = above(tri[0]!, 60);
    const third = above(tri[1]!, root);
    const fifth = above(tri[2]!, third);
    const slots = STAB_HITS[style]!.filter((s) => s < barSteps);
    const answers = slots.filter((s) => !busy[b * barSteps + s]);
    const hits = answers.length >= 2 ? answers : slots;
    return hits.flatMap((s, i) =>
      [root, third, fifth].map((pitch) => ({
        step: b * barSteps + s,
        length: Math.min(style === 2 ? 1 : 2, barSteps - s),
        pitch: style === 5 && i === hits.length - 1 ? pitch + 12 : pitch,
        velocity: s % 4 === 0 ? 0.8 : 0.68,
      })),
    );
  });
}

export const FX_STYLES = [
  "Bar-long rise",
  "Fall into the repeat",
  "Off-beat sparks",
  "Call and response",
  "End-of-loop sweep",
  "Long atmosphere",
] as const;
export const fxStyleName = (seed = 0) => FX_STYLES[seed % FX_STYLES.length]!;

/** Long gestures and short sound-effect hits placed around the melody's bars. */
export function fxPattern(mel: Melody, key: SongKey, barSteps: number, seed = 0): MatchNote[] {
  const style = seed % FX_STYLES.length;
  const chords = barChords(mel, key, barSteps);
  if (style === 5)
    return [
      {
        step: 0,
        length: mel.steps,
        pitch: above(chords[0]![0]!, 48),
        velocity: 0.45,
      },
    ];
  return chords.flatMap((tri, b) => {
    const start = b * barSteps;
    const root = above(tri[0]!, 60);
    const fifth = above(tri[2]!, root);
    if (style === 0) return [{ step: start, length: barSteps, pitch: root, velocity: 0.55 }];
    if (style === 1) {
      const at = Math.floor(barSteps / 2);
      return [{ step: start + at, length: barSteps - at, pitch: fifth + 12, velocity: 0.6 }];
    }
    if (style === 4) {
      if (b !== chords.length - 1) return [];
      const at = Math.floor(barSteps / 2);
      return [{ step: start + at, length: barSteps - at, pitch: root + 12, velocity: 0.65 }];
    }
    const slots = style === 2 ? [3, 11] : [2, 10];
    return slots
      .filter((s) => s < barSteps)
      .flatMap((s, i) => {
        const length = Math.min(2, barSteps - s);
        const pitch = i ? fifth + 12 : root + 12;
        return [{ step: start + s, length, pitch, velocity: i ? 0.6 : 0.72 }];
      });
  });
}

/**
 * Answer-lick rhythms, one bar of 16ths: "x" a note, "X" an accented landing note, "g" a quiet
 * ghost repeat. All of them lean off the beat, the way a soul or funk player answers a singer.
 */
const LICKS = [
  "..x.x..X.g....x.",
  ".x.X..x...xX..g.",
  "...x.xX....x.xX.",
  "..X..x.g..X..xx.",
  "x..x..X...x.gx.X",
  "..xx.X....x.x.X.",
  ".x..xX..g.x...X.",
  "x.x...X..xx..gX.",
  "...X.x.x...xX.g.",
  ".xx..X.g.x..x.X.",
  "..x..xX.x...xgX.",
  "x...x.X.g.xx..X.",
  ".x.x.x.X....x.Xg",
  "..X.g.x..xX...x.",
  "...xx.X..x.g.xX.",
  "x.g..xX...x.x..X",
];

/**
 * A second line that answers in the melody's gaps like a call and response: short five-note
 * (pentatonic) licks that step up and down, land accented on the bar's chord, and come home to
 * the chord's root at the end of every second bar. Stays in the key and in another register.
 */
export function counterMelody(mel: Melody, key: SongKey, barSteps: number, seed = 0): MatchNote[] {
  const busy = busySteps(mel);
  const chords = barChords(mel, key, barSteps);
  const scale = scaleOf(key);
  const five = (key.minor ? [0, 2, 3, 4, 6] : [0, 1, 2, 4, 5]).map((i) => scale[i]!);
  const mean = mel.notes.reduce((a, n) => a + n.pitch, 0) / Math.max(1, mel.notes.length);
  const floor = mean >= 66 ? 52 : 72;
  const ladder: number[] = [];
  for (let p = floor - 3; p <= floor + 17; p++)
    if (five.includes(((p % 12) + 12) % 12)) ladder.push(p);
  const nearest = (pitch: number) =>
    ladder.reduce(
      (best, p, i) => (Math.abs(p - pitch) < Math.abs(ladder[best]! - pitch) ? i : best),
      0,
    );
  const out: MatchNote[] = [];
  let at = nearest(above(chords[0]?.[0] ?? scale[0]!, floor));
  let started = false;
  chords.forEach((tri, b) => {
    const lick = LICKS[(seed + Math.floor(b / 2)) % LICKS.length]!;
    const answer = b % 2 === 1;
    const lastAccent = lick.lastIndexOf("X");
    let inBar = 0;
    for (let s = 0; s < barSteps; s++) {
      const mark = lick[s % lick.length];
      if (mark === "." || mark === undefined) continue;
      const step = b * barSteps + s;
      if (busy[step] && rand01(seed, step, 7) > 0.12) continue;
      let pitch: number;
      let velocity: number;
      if (mark === "g") {
        if (!started) continue;
        pitch = out[out.length - 1]!.pitch;
        velocity = 0.4;
      } else if (mark === "X") {
        // Land on the chord; the answering bar comes home to its root.
        const tone = answer && s === lastAccent ? 0 : Math.floor(rand01(seed, step, 3) * 3);
        pitch = above(tri[tone]!, floor);
        at = nearest(pitch);
        velocity = 0.92;
      } else {
        // Step along the five-note scale, falling a little more often than rising.
        const dir = rand01(seed, step, 5) < 0.56 ? -1 : 1;
        const jump = rand01(seed, step, 13) < 0.15 ? 2 : 1;
        at = Math.max(0, Math.min(ladder.length - 1, at + dir * jump));
        if (!started) at = nearest(above(tri[0]!, floor));
        pitch = ladder[at]!;
        velocity = s % 2 === 0 ? 0.72 : 0.62;
      }
      started = true;
      out.push({ step, length: 1, pitch, velocity });
      inBar++;
    }
    // Never leave a bar empty: answer off the beat with the chord's own notes.
    if (!inBar)
      [3, 10].forEach((s, i) => {
        if (s < barSteps)
          out.push({
            step: b * barSteps + s,
            length: 1,
            pitch: above(tri[i === 0 ? 0 : 2]!, floor),
            velocity: i ? 0.85 : 0.68,
          });
      });
  });
  // Every answer leans on at least one note, even when the melody covered the landing spots.
  if (out.length && !out.some((n) => n.velocity > 0.9)) {
    const lead = out.reduce((best, n) => (n.velocity > best.velocity ? n : best));
    lead.velocity = 0.92;
  }
  // Notes ring until the next one (accents a little longer), ghosts stay clipped.
  out.forEach((n, i) => {
    const room = Math.min(out[i + 1]?.step ?? mel.steps, mel.steps) - n.step;
    const want = n.velocity < 0.5 ? 1 : n.velocity > 0.9 ? 3 : 2;
    n.length = Math.max(1, Math.min(want, room));
  });
  return out;
}

export const DRUM_STYLES = [
  { id: "ghettotech", label: "Ghetto tech" },
  { id: "electro", label: "Electro" },
  { id: "house", label: "House" },
  { id: "breaks", label: "Breakbeat" },
  { id: "halftime", label: "Half-time" },
  { id: "techno", label: "Techno" },
  { id: "miamibass", label: "Miami bass" },
  { id: "juke", label: "Juke / footwork" },
  { id: "boombap", label: "Boom bap" },
  { id: "trap", label: "Trap" },
  { id: "funk", label: "Funk" },
  { id: "disco", label: "Disco" },
  { id: "dnb", label: "Drum & bass" },
  { id: "garage", label: "UK garage" },
  { id: "reggaeton", label: "Reggaeton" },
  { id: "afrobeat", label: "Afrobeat" },
] as const;
export type DrumStyleId = (typeof DRUM_STYLES)[number]["id"];

const BEATS: Record<DrumStyleId, Record<string, string[]>> = {
  ghettotech: {
    kick: ["x...x...x...x...", "x...x...x..xx...", "x...x..xx...x.x."],
    clap: ["....x.......x...", "....x.......x..x"],
    hat: ["xxxxxxxxxxxxxxxx", "x.xxx.xxx.xxx.xx"],
    openhat: ["..x...x...x...x."],
  },
  electro: {
    kick: ["x..x..x...x.....", "x.....x..x..x...", "x..x......x..x.."],
    snare: ["....x.......x...", "....x..g....x.g."],
    hat: ["x.x.x.x.x.x.x.x.", "xxx.xxx.xxx.xxx."],
    openhat: ["..............x.", "......x......."],
  },
  house: {
    kick: ["x...x...x...x...", "x...x...x...x..x"],
    clap: ["....x.......x..."],
    hat: ["..x...x...x...x.", ".xx..xx..xx..xx."],
    openhat: ["..x...x...x...x."],
    ride: ["................", "x.x.x.x.x.x.x.x."],
  },
  breaks: {
    kick: ["x.........x.....", "x..x......x.....", "x.....x...x....."],
    snare: ["....x..g.g..x...", "....x..x.x..x.g."],
    hat: ["x.x.x.x.x.x.x.x.", "x.xxx.x.x.xxx.x."],
    openhat: ["......x.........", "..............x."],
  },
  halftime: {
    kick: ["x......x..x.....", "x.....x......x..", "x..x......x....."],
    snare: ["........x.......", "..g.....x..g..x."],
    hat: ["x.x.x.x.x.x.xxxx", "xxx.x.x.xxx.x.xx"],
    openhat: ["....x...........", "............x..."],
  },
  techno: {
    kick: ["x...x...x...x...", "x...x...x...x.x."],
    clap: ["....x.......x..."],
    hat: ["..xx..xx..xx..xx", "x.x.x.x.x.x.x.x."],
    openhat: ["..x...x...x...x."],
    ride: ["................", "x.x.x.x.x.x.x.x."],
    perc: ["..x..x....x..x..", "................"],
  },
  miamibass: {
    kick: ["x.....x...x.....", "x..x..x.....x...", "x.....x..x..x..."],
    snare: ["....x.......x..."],
    clap: ["....x.......x...", "....x.......x.xx"],
    hat: ["xxxxxxxxxxxxxxxx", "x.xxx.xxx.xxx.xx"],
    perc: ["..x...x...x...x.", "................"],
  },
  juke: {
    kick: ["x..x..x.x..x..x.", "x..x..x...x..x..", "x.x..x..x.x..x.."],
    clap: ["....x.......x...", "..........x....."],
    hat: ["..x...x...x...x.", "x.x.x.x.x.x.x.x."],
    perc: ["...x.....x.x....", "................"],
  },
  boombap: {
    kick: ["x.....x...x.....", "x......x..x.....", "x..x......xx...."],
    snare: ["....x..g....x...", "....x..x.g..x..."],
    hat: ["x.x.x.x.x.x.x.x.", "x.x.x.xxx.x.x.x."],
    openhat: ["................", "......x........."],
  },
  trap: {
    kick: ["x.........x.....", "x......x..x.....", "x.....x......x.."],
    clap: ["........x......."],
    hat: ["x.x.x.x.x.xxx.x.", "x.xxx.x.x.x.xxxx", "xxx.x.x.xxxxx.x."],
    openhat: ["......x.........", "..............x."],
  },
  funk: {
    kick: ["x..x......x..x..", "x.....x..xx.....", "x..x...x..x....."],
    snare: ["....x..g.g..x..g", "..g.x..x.g..x...", "....x..g....x.gx"],
    hat: ["xxxxxxxxxxxxxxxx", "x.x.x.x.x.x.x.x."],
    openhat: ["......x.......x.", "..............x."],
  },
  disco: {
    kick: ["x...x...x...x..."],
    snare: ["....x.......x...", "....x..g....x.xx"],
    clap: ["....x.......x..."],
    hat: ["x.x.x.x.x.x.x.x.", "xx.xxx.xxx.xxx.x"],
    openhat: ["..x...x...x...x."],
  },
  dnb: {
    kick: ["x.........x.....", "x.....x...x.....", "x........xx....."],
    snare: ["....x.......x...", "....x..x....x...", "....x.....x.x..."],
    hat: ["x.xxx.x.x.xxx.x.", "x.x.x.x.x.x.x.x."],
    ride: ["................", "x...x...x...x..."],
  },
  garage: {
    kick: ["x.........x.....", "x......x..x.....", "x.....x...x..x.."],
    snare: ["....x.......x...", "....x.......x..x"],
    hat: ["..x...x...x...x.", "x.xx..x.x.xx..x."],
    openhat: ["..x.......x.....", "................"],
    perc: ["...x.....x......", "................"],
  },
  reggaeton: {
    kick: ["x...x...x...x..."],
    snare: ["...x..x....x..x.", "...x..x....x..xx"],
    hat: ["x.x.x.x.x.x.x.x.", "xxxxxxxxxxxxxxxx"],
    perc: ["................", "..x.......x....."],
  },
  afrobeat: {
    kick: ["x.....x...x.....", "x..x..x...x..x..", "x.....x.x.x....."],
    clap: ["....x.......x...", "......x.......x."],
    hat: ["x.xxx.xxx.xxx.xx", "x.x.x.x.x.x.x.x."],
    perc: ["x..x..x...x.x...", "..x..x....x..x.."],
    openhat: ["......x.......x.", "................"],
  },
};

/**
 * A drum beat in the chosen style that plays around the melody: a side drum marks the melody's
 * off-beat notes, toms answer where the melody rests, and the last bar ends with a roll.
 */
export function drumPattern(
  mel: Melody,
  barSteps: number,
  style: DrumStyleId = "ghettotech",
  seed = 0,
): MatchHit[] {
  const lanes = BEATS[style];
  const busy = busySteps(mel);
  const bars = Math.max(1, Math.round(mel.steps / barSteps));
  const hits: MatchHit[] = [];
  const put = (step: number, kind: string, velocity: number) => {
    if (step < 0 || step >= mel.steps) return;
    if (!hits.some((h) => h.step === step && h.kind === kind)) hits.push({ step, kind, velocity });
  };
  Object.entries(lanes).forEach(([kind, options], lane) => {
    const row = options[(seed + lane * (seed % 2)) % options.length]!;
    for (let b = 0; b < bars; b++)
      for (let s = 0; s < barSteps; s++) {
        const mark = row[s % row.length];
        // "g" is a ghost note: the quiet in-between taps a drummer plays around the backbeat.
        if (mark === "g") put(b * barSteps + s, kind, 0.3);
        else if (mark === "x")
          put(
            b * barSteps + s,
            kind,
            kind === "hat" ? (s % 4 === 2 ? 0.75 : s % 2 ? 0.4 : 0.6) : s % 4 === 0 ? 0.95 : 0.8,
          );
      }
  });
  // Follow the melody: mark the notes that land off the beat.
  const onsets = [...new Set(mel.notes.map((n) => n.step))].filter((s) => s % 4 !== 0);
  onsets.forEach((s) => {
    if (rand01(seed, s, 21) < 0.6) put(s, "rim", 0.6);
  });
  // Answer the melody: toms where it rests.
  for (let s = 2; s < mel.steps; s += 2)
    if (!busy[s] && !busy[s - 1] && s % 4 !== 0 && rand01(seed, s, 31) < 0.22) put(s, "tom", 0.7);
  // Roll into the repeat.
  const rollKind = lanes["snare"] ? "snare" : "clap";
  const rollLen = seed % 2 ? 4 : 2;
  for (let s = mel.steps - rollLen; s < mel.steps; s++)
    put(s, rollKind, 0.55 + (0.35 * (s - (mel.steps - rollLen))) / rollLen);
  if (bars >= 4) put((bars - 1) * barSteps, "crash", 0.7);
  return hits.sort((a, b) => a.step - b.step);
}

/** The melody as one voice can sing it: a single line in a singing range with no tiny notes. */
export function vocalLine(mel: Melody, low = 48, high = 67): MatchNote[] {
  const top = new Map<number, MatchNote>();
  for (const n of mel.notes) {
    const cur = top.get(n.step);
    if (!cur || n.pitch > cur.pitch) top.set(n.step, n);
  }
  const line = [...top.values()].sort((a, b) => a.step - b.step);
  if (!line.length) return [];
  const sorted = line.map((n) => n.pitch).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)]!;
  const shift = Math.round(((low + high) / 2 - median) / 12) * 12;
  return line.map((n, i) => {
    let pitch = n.pitch + shift;
    while (pitch < low) pitch += 12;
    while (pitch > high) pitch -= 12;
    const next = line[i + 1]?.step ?? mel.steps;
    // Short notes are held up to the next one so the voice sings instead of stuttering.
    const length = Math.max(1, Math.min(next - n.step, Math.max(n.length, Math.min(4, 2))));
    return { step: n.step, length, pitch, velocity: n.velocity };
  });
}

export interface ChopHit {
  step: number;
  /** steps until the sample is cut off (by the next hit or the end) */
  length: number;
}
const CHOP_RHYTHMS = [
  "x...x...x...x.xx",
  "x..x..x.x..x..x.",
  "x.x.....x.x...xx",
  "xx..xx..x...x...",
  "x...x..xx...xxxx",
  "x.......x...x.x.",
];

/** Ghetto-tech style repeats: the vocal sample restarts on a short rhythm and stutters at the turn. */
export function chopPattern(steps: number, barSteps: number, seed = 0): ChopHit[] {
  const bars = Math.max(1, Math.round(steps / barSteps));
  const at: number[] = [];
  for (let b = 0; b < bars; b++) {
    const turn = b % 2 === 1 || bars === 1;
    const row = CHOP_RHYTHMS[(seed + (turn ? 1 : 0) * (1 + (seed % 3))) % CHOP_RHYTHMS.length]!;
    for (let s = 0; s < barSteps; s++) {
      const last = turn && s >= barSteps - 4 && seed % 2 === 0;
      if (row[s % row.length] === "x" || last) at.push(b * barSteps + s);
    }
  }
  return at.map((step, i) => ({ step, length: (at[i + 1] ?? steps) - step }));
}

/** Short clean call-outs for people who don't know what to say. */
export const CHANT_IDEAS = [
  "Work it",
  "Move your body",
  "Shake it",
  "Detroit",
  "Let me see you move",
  "Bounce",
  "Feel the bass",
  "Get on the floor",
  "Don't stop",
  "Turn it up",
  "Everybody jump",
  "Faster",
];

/** The drum sounds a beat can use, in the order they are listed under the display. */
export const DRUM_SOUNDS = [
  { kind: "kick", label: "Kick" },
  { kind: "snare", label: "Snare" },
  { kind: "clap", label: "Clap" },
  { kind: "rim", label: "Rim shot" },
  { kind: "hat", label: "Closed hat" },
  { kind: "openhat", label: "Open hat" },
  { kind: "ride", label: "Ride" },
  { kind: "crash", label: "Crash" },
  { kind: "tom", label: "Tom" },
  { kind: "perc", label: "Percussion" },
] as const;

/** The beat split into its sounds: one entry per sound the beat uses, with that sound's hits. */
export function drumSounds(hits: MatchHit[]): { kind: string; label: string; hits: MatchHit[] }[] {
  const known = DRUM_SOUNDS.map((s) => ({
    ...s,
    hits: hits.filter((h) => h.kind === s.kind),
  }));
  const other = [...new Set(hits.map((h) => h.kind))]
    .filter((kind) => !DRUM_SOUNDS.some((s) => s.kind === kind))
    .map((kind) => ({ kind, label: kind, hits: hits.filter((h) => h.kind === kind) }));
  return [...known, ...other].filter((s) => s.hits.length > 0);
}

/** The beat without the sounds that are switched off. */
export const withoutSounds = (hits: MatchHit[], off: readonly string[]): MatchHit[] =>
  hits.filter((h) => !off.includes(h.kind));

/**
 * Which part of the spoken words each melody note sings, as [from, to] seconds. The words are
 * shared out in order; when there are more notes than pieces of at least `minSeconds`, the words
 * start again, so a short phrase is repeated over a long melody rather than cut into clicks.
 */
export function wordWindows(seconds: number, notes: number, minSeconds = 0.16): [number, number][] {
  if (!(seconds > 0) || notes < 1) return [];
  const pieces = Math.max(1, Math.min(notes, Math.floor(seconds / minSeconds)));
  const size = seconds / pieces;
  return Array.from({ length: notes }, (_, i) => {
    const k = i % pieces;
    return [k * size, (k + 1) * size] as [number, number];
  });
}
