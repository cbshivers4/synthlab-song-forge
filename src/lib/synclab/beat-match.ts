/**
 * Melody Match from a beat: a bassline and a lead melody written around a drum beat's kicks and
 * backbeats. Pure and deterministic like melody-match.ts (same beat + same seed = same part).
 * Lines are original phrases named by style, never copies of records.
 */
import {
  MAX_MATCH_BARS,
  barChords,
  melodyCandidates,
  pickMelodyTrack,
  rand01,
  scaleOf,
  type MatchHit,
  type MatchNote,
  type Melody,
  type SongKey,
} from "./melody-match";
import type { Track } from "./types";

const PREVIEW = "PREVIEW · ";
/** A beat always gives at least this many bars, so the second half can answer the first. */
export const MIN_BEAT_BARS = 4;

export interface Beat {
  kick: boolean[];
  /** snare or clap: the backbeat */
  snare: boolean[];
  steps: number;
}

const hasHits = (t: Track) => (t.pads ?? []).some((p) => (p.steps ?? []).some((v) => v > 0));
/** Drum channels with a beat on them that a bassline and melody can be written from. */
export const beatCandidates = (tracks: Track[]) =>
  tracks.filter((t) => t.kind === "drum" && !t.name.startsWith(PREVIEW) && hasHits(t));

/**
 * What to match: a beat picked in the menu, otherwise the chosen/selected synth melody, and when
 * the song has no melody at all, the selected (or first) beat.
 */
export function pickSource(
  tracks: Track[],
  chosenId?: string | null,
  selectedId?: string | null,
): Track | undefined {
  const beats = beatCandidates(tracks);
  const chosen = beats.find((t) => t.id === chosenId);
  if (chosen) return chosen;
  return (
    pickMelodyTrack(tracks, chosenId ?? selectedId) ??
    beats.find((t) => t.id === selectedId) ??
    beats[0]
  );
}

const lanes = (
  isKick: (step: number) => boolean,
  isSnare: (step: number) => boolean,
  loop: number,
  barSteps: number,
): Beat => {
  const bar = Math.max(1, barSteps);
  const len = Math.max(bar, Math.ceil(loop / bar) * bar);
  const steps = Math.min(bar * MAX_MATCH_BARS, Math.max(bar * MIN_BEAT_BARS, len));
  const kick: boolean[] = [];
  const snare: boolean[] = [];
  for (let s = 0; s < steps; s++) {
    kick.push(isKick(s % len));
    snare.push(isSnare(s % len));
  }
  return { kick, snare, steps };
};

/** The kicks and backbeats of a drum channel, repeated to at least four whole bars. */
export function beatOf(track: Pick<Track, "pads" | "steps">, barSteps: number): Beat {
  const pads = track.pads ?? [];
  const loop = Math.max(track.steps || 0, ...pads.map((p) => p.steps?.length ?? 0), 1);
  const on = (kinds: string[]) => (s: number) =>
    pads.some((p) => kinds.includes(p.kind) && (p.steps?.[s] ?? 0) > 0);
  return lanes(on(["kick"]), on(["snare", "clap"]), loop, barSteps);
}

/** The same from a list of hits (Melody Match's own drum beat). */
export function beatFromHits(hits: MatchHit[], steps: number, barSteps: number): Beat {
  const on = (kinds: string[]) => (s: number) =>
    hits.some((h) => h.step === s && kinds.includes(h.kind) && h.velocity > 0.35);
  return lanes(on(["kick"]), on(["snare", "clap"]), steps, barSteps);
}

const above = (pc: number, floor: number) => floor + ((((pc - floor) % 12) + 12) % 12);

// Chord roots per bar as scale steps: home, then somewhere to go, then back.
const MINOR_PROGS = [
  [0, 0, 5, 6],
  [0, 3, 0, 4],
  [0, 5, 3, 4],
  [0, 0, 3, 6],
  [0, 6, 5, 4],
];
const MAJOR_PROGS = [
  [0, 0, 3, 4],
  [0, 5, 3, 4],
  [0, 3, 0, 4],
  [0, 1, 3, 4],
];

/**
 * Lead rhythms, one bar of 16ths: "x" a note, "X" an accented landing note that rings, "g" a
 * quiet ghost repeat. Calls open a thought; answers finish it, the way a soul singer or a funk
 * keyboard player phrases — pushed off the beat, never marching on it.
 */
const CALLS = [
  "..x.x.X...x.g.X.",
  "x..x..X..x.x..X.",
  ".x.xX...g.x..xX.",
  "..X..x.x..X.gx..",
  "x.gx.X....xx.X..",
  "...x.xX..x..x.X.",
  ".x..x.X.g..x.xX.",
  "x.x..xX....xx.X.",
  "..xX..x.g.x..xX.",
  ".x.x..X.x..g..X.",
  "x..xx.X...x..gX.",
  "...x.X.x..xx..X.",
  ".xx...X.g.x.x.X.",
  "x.g.x.X..x...xX.",
];
const ANSWERS = [
  "..x.xX....x.X...",
  ".x..x.X..gx.X...",
  "x.x..X...x.xX...",
  "..xx.X..g..xX...",
  ".x.x..X...xgX...",
  "..X.x.x..x..X...",
  ".x.xx.X...g.X...",
  "x...xX..x.x.X...",
  "..x.gxX..x..X...",
  ".xx..X..x.g.X...",
  "x.x.x.X....xX...",
  "...xX.x.g.x.X...",
  ".x..xX...xx.X...",
  "x.g..xX.x...X...",
];
/** Notes in one bar at most, so the line breathes instead of running. */
const MAX_LEAD_NOTES = 9;

/**
 * A lead melody written from a beat: five-note (pentatonic) phrases in call and response that
 * push into the backbeat, double the kick's off-beat hits, slide into landing notes from a
 * semitone below (the blue-note bend) and come home at the end of every answer.
 */
export function beatMelody(beat: Beat, key: SongKey, barSteps: number, seed = 0): Melody {
  const scale = scaleOf(key);
  const five = (key.minor ? [0, 2, 3, 4, 6] : [0, 1, 2, 4, 5]).map((i) => scale[i]!);
  const progs = key.minor ? MINOR_PROGS : MAJOR_PROGS;
  const prog = progs[seed % progs.length]!;
  const floor = 60;
  const ladder: number[] = [];
  for (let p = floor - 3; p <= floor + 19; p++)
    if (five.includes(((p % 12) + 12) % 12)) ladder.push(p);
  const nearest = (pitch: number) =>
    ladder.reduce(
      (best, p, i) => (Math.abs(p - pitch) < Math.abs(ladder[best]! - pitch) ? i : best),
      0,
    );
  const bars = Math.max(1, Math.round(beat.steps / barSteps));
  const notes: MatchNote[] = [];
  let at = nearest(above(scale[0]!, floor));
  for (let b = 0; b < bars; b++) {
    const deg = prog[b % prog.length]!;
    const tri = [scale[deg]!, scale[(deg + 2) % 7]!, scale[(deg + 4) % 7]!];
    const answer = b % 2 === 1;
    const rows = answer ? ANSWERS : CALLS;
    const row = rows[(seed + Math.floor(b / 2) + Math.floor(seed / rows.length)) % rows.length]!;
    const marks = Array.from({ length: barSteps }, (_, s) => row[s % row.length] ?? ".");
    let count = marks.filter((m) => m !== ".").length;
    const from = b * barSteps;
    // Lean into the backbeat: land a 16th before the snare and let it ring across it.
    for (let s = 1; s < barSteps - 1 && count < MAX_LEAD_NOTES; s++)
      if (beat.snare[from + s + 1] && marks[s] === "." && marks[s + 1] === ".") {
        marks[s] = "X";
        count++;
      }
    // Lock with the drummer: double the kick where it hits off the beat.
    for (let s = 1; s < barSteps && count < MAX_LEAD_NOTES; s++)
      if (beat.kick[from + s] && s % 4 !== 0 && marks[s] === "." && marks[s - 1] !== "X") {
        marks[s] = "x";
        count++;
      }
    const lastAccent = marks.lastIndexOf("X");
    const landing = (s: number) => {
      const home = answer && s === lastAccent;
      // The very last landing of the loop is the key's home note.
      if (home && b === bars - 1) return above(scale[0]!, floor);
      return above(tri[home ? 0 : Math.floor(rand01(seed, from + s, 3) * 3)]!, floor);
    };
    for (let s = 0; s < barSteps; s++) {
      const mark = marks[s];
      if (mark === ".") continue;
      const step = from + s;
      let pitch: number;
      let velocity: number;
      if (mark === "g") {
        if (!notes.length) continue;
        pitch = notes[notes.length - 1]!.pitch;
        velocity = 0.4;
      } else if (mark === "X") {
        pitch = landing(s);
        at = nearest(pitch);
        velocity = 0.92;
      } else if (marks[s + 1] === "X" && rand01(seed, step, 17) < 0.45) {
        // Slide up into the landing note from a semitone below.
        pitch = landing(s + 1) - 1;
        velocity = 0.6;
      } else {
        const dir = rand01(seed, step, 5) < 0.56 ? -1 : 1;
        const jump = rand01(seed, step, 13) < 0.18 ? 2 : 1;
        at = Math.max(0, Math.min(ladder.length - 1, at + dir * jump));
        pitch = ladder[at]!;
        velocity = s % 2 === 0 ? 0.74 : 0.64;
      }
      notes.push({ step, length: 1, pitch, velocity });
    }
  }
  notes.forEach((n, i) => {
    const room = (notes[i + 1]?.step ?? beat.steps) - n.step;
    const want = n.velocity < 0.5 ? 1 : n.velocity > 0.9 ? 4 : n.velocity < 0.62 ? 1 : 2;
    n.length = Math.max(1, Math.min(want, room));
  });
  return { notes, steps: beat.steps };
}

export const BASS_STYLES = [
  { id: "electrofunk", label: "Detroit electro funk" },
  { id: "circuitfunk", label: "Detroit circuit funk" },
  { id: "octaverelay", label: "Detroit octave relay" },
  { id: "nightdrive", label: "Detroit night drive" },
  { id: "coldelectro", label: "Cold lab electro" },
  { id: "ghettotech", label: "Ghetto tech bounce" },
  { id: "soulwalk", label: "Soul walk" },
] as const;
export type BassStyleId = (typeof BASS_STYLES)[number]["id"];

/**
 * Two-bar basslines (call, answer) in 16ths. r = root, R = octave pop, 5 = fifth, 7 = flat
 * seventh, 3 = the chord's third, c = a semitone under the next bar's root (walk-up),
 * g/o = quiet ghost root/octave, - = hold, . = rest.
 */
const BASS_LINES: Record<BassStyleId, [string, string][]> = {
  circuitfunk: [
    ["r..gR.r..5.r7.R.", "r.R..g5.7.5.3.rc"],
    ["r.gR..5.r..7.R..", "r..5R.g.7.R.35.c"],
    ["r..R.g5.r.7..R..", "r.g5..R.7.5.3.rc"],
    ["r.5..gR.r..7.R..", "r..R7.g.5.R.3.rc"],
  ],
  octaverelay: [
    ["r.R..gR.r..R.5..", "r..R.g5.R.7.3.rc"],
    ["r.gR..r.R..g5.R.", "r.R..75.g.R.3.rc"],
    ["r..R.gR.r.5..R..", "r.gR..7.R.5.3.rc"],
    ["r.R.g.rR..5..R..", "r..R7.gR..5.3.rc"],
  ],
  nightdrive: [
    ["r--..g.5.r..R.7.", "r--.R.g.7.5.3.rc"],
    ["r-..5.g.r..7.R..", "r--.7.R.5.g.3.rc"],
    ["r--.g.5..R.7.r..", "r-.R..7.5.g.3.rc"],
    ["r-..g.5.r--.7.R.", "r--.R.g.5.7.3.rc"],
  ],
  // Funky machine bass: heavy one, pushed 16ths, octave pops and a walk-up into the repeat.
  electrofunk: [
    ["r..r..R.r.g.7.R.", "r..R.r..7.r..5.c"],
    ["r.gR..r..r.R..7R", "r..r.R.g.r7..R5c"],
    ["r..R..r.R..r.g.R", "r.R..r..R.7.r.7c"],
    ["rr.R.g.r..R.r.7.", "r..r.gR..7.R.r.c"],
    ["r..r.7R...r.gR.5", "r.R.g.r.7R..r.7c"],
  ],
  // Cold, exact sequencer lines: few notes, no swing, octaves ticking like lab equipment.
  coldelectro: [
    ["r.rRr.rRr.rRr.rR", "r.rRr.rRr.rR7.7R"],
    ["rrRrrrRrrrRrrrRr", "rrRrrrRrrrRr77R7"],
    ["r.r.R.r.r.r.R.r.", "r.r.R.r.r.5.R.7."],
    ["rRrRr.rRrRrRr.rR", "rRrRr.rR7R7Rr.c."],
    ["r..rR..rr..rR.5.", "r..rR..rr..r7.R."],
  ],
  // Off-beat octave bounce between the kicks.
  ghettotech: [
    ["..R...R...R...R.", "..R...R...R..7R."],
    ["..R..R.g..R..R.R", "..R..R.g..R.7.5c"],
    [".gR..gR..gR..gR.", ".gR..gR..gR.7R.c"],
    ["..R.o.R...R.o.R7", "..R.o.R..7R...5c"],
  ],
  // Held, sung notes that walk between the chords.
  soulwalk: [
    ["r--..r.5-.7-.R-.", "r--..R.7-.5-3-c-"],
    ["r-..r-.3-.5-..7-", "r-..r-.7-.R-.5c-"],
    ["r---..5-r-..7-R-", "r---..R-7-..5-c-"],
    ["r-.g.r-.7-.R-.5-", "r-.g.R-.5-.3-.c-"],
  ],
};
export const bassStyleName = (style: BassStyleId) =>
  BASS_STYLES.find((s) => s.id === style)?.label ?? "";

/**
 * A bassline written from a beat: it follows each bar's chord, sits on every kick (except the
 * cold sequencer style, which only leans on them) and puts the weight on the first beat.
 */
export function bassFromBeat(
  mel: Melody,
  key: SongKey,
  beat: Beat,
  barSteps: number,
  style: BassStyleId = "electrofunk",
  seed = 0,
): MatchNote[] {
  const lines = BASS_LINES[style];
  const [call, reply] = lines[seed % lines.length]!;
  const turn = Math.floor(seed / lines.length);
  const chords = barChords(mel, key, barSteps);
  const rootOf = (b: number) => above(chords[b % chords.length]![0]!, 33);
  const out: MatchNote[] = [];
  chords.forEach((tri, b) => {
    const row = b % 2 ? reply : call;
    const marks = Array.from({ length: barSteps }, (_, s) => row[s % row.length] ?? ".");
    const from = b * barSteps;
    marks[0] = "r";
    for (let s = 0; s < barSteps; s++) {
      const kick = beat.kick[(from + s) % beat.steps];
      if (style !== "coldelectro" && kick && marks[s] === ".") marks[s] = "r";
      // Later versions of a line add a few quiet in-between notes.
      else if (turn > 0 && marks[s] === "." && s % 2 === 1 && rand01(seed, from + s, 41) < 0.12)
        marks[s] = style === "soulwalk" ? "." : "g";
    }
    const root = rootOf(b);
    for (let s = 0; s < barSteps; s++) {
      const mark = marks[s]!;
      if (mark === "." || mark === "-") continue;
      const kick = !!beat.kick[(from + s) % beat.steps];
      const ghost = mark === "g" || mark === "o";
      const pitch =
        mark === "R" || mark === "o"
          ? root + 12
          : mark === "5"
            ? root + 7
            : mark === "7"
              ? root + 10
              : mark === "3"
                ? above(tri[1]!, root)
                : mark === "c"
                  ? rootOf(b + 1) - 1
                  : root;
      let length = 1;
      while (marks[s + length] === "-") length++;
      if (style === "soulwalk" && marks[s + length] === "." && !ghost) length++;
      const velocity = ghost
        ? 0.4
        : style === "coldelectro"
          ? kick
            ? 0.88
            : 0.8
          : s === 0
            ? 0.95
            : mark === "r"
              ? kick
                ? 0.9
                : 0.8
              : mark === "R"
                ? 0.84
                : 0.72;
      out.push({ step: from + s, length: Math.min(length, barSteps - s), pitch, velocity });
    }
  });
  return out;
}

/** The key the song's own synth parts are in, or null when it has none. */
export function songKeyNotes(tracks: Track[]): MatchNote[] {
  return melodyCandidates(tracks).flatMap((t) =>
    (t.notes ?? []).map((n) => ({
      step: n.step,
      length: Math.max(1, n.length),
      pitch: n.pitch,
      velocity: n.velocity,
    })),
  );
}
