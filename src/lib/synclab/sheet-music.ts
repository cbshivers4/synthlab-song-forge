/**
 * Sheet music from the notes a song plays (pure, tested). Notes are written to the nearest
 * 16th note in sharps with no key signature; recorded audio has no notes and is never guessed.
 */
import type { MidiTrackOut } from "./midi-export";
import { STEPS_PER_BEAT } from "./timebase";

export interface ScoreEvent {
  pitch: number;
  /** 16th-note position from the song start */
  step: number;
  /** length in 16th notes */
  steps: number;
}
export type Clef = "treble" | "bass" | "percussion";
export interface ScoreNote {
  /** MIDI pitches, low to high; empty = rest */
  pitches: number[];
  /** written length in 16th notes (1, 2, 3, 4, 6, 8, 12, 16 — or the whole bar for wholeBar) */
  steps: number;
  /** tied to the next written note */
  tie: boolean;
  wholeBar?: true;
}
export interface ScorePart {
  name: string;
  drums: boolean;
  clef: Clef;
  /** octaves the part is written above (+) or below (−) where it sounds, to stay on the staff */
  octaves: number;
  measures: ScoreNote[][];
}

const WRITABLE = [16, 12, 8, 6, 4, 3, 2, 1] as const;

/** Cuts a length inside one bar into written note values that keep the beats readable. */
export function splitSteps(pos: number, len: number, barSteps: number): number[] {
  const out: number[] = [];
  let p = pos;
  let r = len;
  while (r > 0) {
    const off = p % STEPS_PER_BEAT;
    let take = 1;
    if (off !== 0) {
      const room = Math.min(r, STEPS_PER_BEAT - off);
      take = room >= 3 ? 3 : room >= 2 ? 2 : 1;
    } else {
      const longOk = p % 8 === 0 || barSteps % 16 !== 0;
      take = WRITABLE.find((c) => c <= r && (c <= 4 || longOk)) ?? 1;
    }
    out.push(take);
    p += take;
    r -= take;
  }
  return out;
}

/** Scheduler notes (seconds) to 16th-note positions. */
export function toScoreEvents(
  events: readonly { pitch: number; start: number; dur: number }[],
  stepSeconds: number,
): ScoreEvent[] {
  return events.map((e) => ({
    pitch: Math.round(e.pitch),
    step: Math.round(e.start / stepSeconds),
    steps: Math.max(1, Math.round(e.dur / stepSeconds)),
  }));
}

export function clefFor(pitches: readonly number[], drums: boolean): Clef {
  if (drums) return "percussion";
  if (!pitches.length) return "treble";
  const sorted = [...pitches].sort((a, b) => a - b);
  return (sorted[Math.floor(sorted.length / 2)] ?? 60) >= 60 ? "treble" : "bass";
}

/** Very low or very high parts are written whole octaves nearer the staff, as bass parts usually are. */
export function writtenOctaves(pitches: readonly number[], clef: Clef): number {
  if (clef === "percussion" || !pitches.length) return 0;
  const sorted = [...pitches].sort((a, b) => a - b);
  const mid = sorted[Math.floor(sorted.length / 2)] ?? 60;
  let octaves = 0;
  if (clef === "bass") while (mid + octaves * 12 < 41 && octaves < 3) octaves++;
  else while (mid + octaves * 12 > 86 && octaves > -3) octaves--;
  return octaves;
}

export function buildPart(
  name: string,
  drums: boolean,
  events: readonly ScoreEvent[],
  barSteps: number,
  bars: number,
): ScorePart {
  const total = Math.max(1, bars) * barSteps;
  const sounding = events.map((e) => e.pitch);
  const clef = clefFor(sounding, drums);
  const octaves = writtenOctaves(sounding, clef);
  const onsets = new Map<number, { pitches: Set<number>; len: number }>();
  for (const e of events) {
    if (e.step < 0 || e.step >= total) continue;
    const at = onsets.get(e.step) ?? { pitches: new Set<number>(), len: 0 };
    at.pitches.add(e.pitch + octaves * 12);
    at.len = Math.max(at.len, e.steps);
    onsets.set(e.step, at);
  }
  const starts = [...onsets.keys()].sort((a, b) => a - b);
  type Segment = { from: number; to: number; pitches: number[] };
  const segments: Segment[] = [];
  let cursor = 0;
  starts.forEach((start, i) => {
    const at = onsets.get(start)!;
    const next = starts[i + 1] ?? total;
    // A drum hit has no length to hold: it is written up to the next hit or the end of its beat.
    const end = drums
      ? Math.min(next, (Math.floor(start / STEPS_PER_BEAT) + 1) * STEPS_PER_BEAT, total)
      : Math.min(start + at.len, next, total);
    if (start > cursor) segments.push({ from: cursor, to: start, pitches: [] });
    segments.push({ from: start, to: end, pitches: [...at.pitches].sort((a, b) => a - b) });
    cursor = end;
  });
  if (cursor < total) segments.push({ from: cursor, to: total, pitches: [] });

  const measures: ScoreNote[][] = Array.from({ length: Math.max(1, bars) }, () => []);
  for (const seg of segments) {
    let p = seg.from;
    while (p < seg.to) {
      const bar = Math.floor(p / barSteps);
      const pieceEnd = Math.min(seg.to, (bar + 1) * barSteps);
      const chunks = splitSteps(p - bar * barSteps, pieceEnd - p, barSteps);
      chunks.forEach((steps, i) => {
        const last = pieceEnd === seg.to && i === chunks.length - 1;
        measures[bar]!.push({ pitches: seg.pitches, steps, tie: seg.pitches.length > 0 && !last });
      });
      p = pieceEnd;
    }
  }
  const written = measures.map((m) =>
    m.every((n) => n.pitches.length === 0)
      ? [{ pitches: [], steps: barSteps, tie: false, wholeBar: true as const }]
      : m,
  );
  // Silent bars after the last note are left off the page.
  let end = written.length;
  while (end > 1 && written[end - 1]![0]?.wholeBar) end--;
  return {
    name,
    drums,
    clef,
    octaves,
    measures: written.slice(0, end),
  };
}

/** One part per instrument that plays notes. */
export function songParts(
  tracks: readonly MidiTrackOut[],
  stepSeconds: number,
  barSteps: number,
  bars: number,
): ScorePart[] {
  return tracks
    .filter((t) => t.events.length > 0)
    .map((t) => buildPart(t.name, t.drums, toScoreEvents(t.events, stepSeconds), barSteps, bars));
}

const LETTERS = ["c", "c#", "d", "d#", "e", "f", "f#", "g", "g#", "a", "a#", "b"] as const;

/** MIDI pitch → engraving key, e.g. 61 → "c#/4". */
export function pitchKey(pitch: number): string {
  const p = Math.max(0, Math.min(127, Math.round(pitch)));
  return `${LETTERS[p % 12]!}/${Math.floor(p / 12) - 1}`;
}

export interface DrumMark {
  letter: string;
  octave: number;
  /** cross-shaped note head (cymbals, hats, rim, clap) */
  cross: boolean;
}

/** Standard drum-set staff positions by General MIDI drum note. */
export function drumMark(pitch: number): DrumMark {
  const m = (letter: string, octave: number, cross = false): DrumMark => ({
    letter,
    octave,
    cross,
  });
  switch (pitch) {
    case 35:
    case 36:
      return m("f", 4);
    case 37:
    case 39:
      return m("c", 5, true);
    case 38:
    case 40:
      return m("c", 5);
    case 41:
    case 43:
      return m("a", 4);
    case 45:
    case 47:
      return m("d", 5);
    case 48:
    case 50:
      return m("e", 5);
    case 42:
    case 44:
      return m("g", 5, true);
    case 46:
      return m("a", 5, true);
    case 49:
    case 52:
    case 55:
    case 57:
      return m("b", 5, true);
    case 51:
    case 53:
    case 59:
      return m("f", 5, true);
    default:
      return pitch < 60 ? m("b", 4) : m("e", 5, true);
  }
}

const STAFF_ORDER = "cdefgab";
export const drumHeight = (d: DrumMark) => d.octave * 7 + STAFF_ORDER.indexOf(d.letter);

/** Drum hits at one moment as distinct staff marks, low to high. */
export function drumMarks(pitches: readonly number[]): DrumMark[] {
  const seen = new Map<string, DrumMark>();
  for (const p of pitches) {
    const d = drumMark(p);
    seen.set(`${d.letter}${d.octave}${d.cross ? "x" : ""}`, d);
  }
  return [...seen.values()].sort((a, b) => drumHeight(a) - drumHeight(b));
}

/** Written value for the engraver: 6 → "qd" (dotted quarter). */
export function durationCode(steps: number): string {
  const codes: Record<number, string> = {
    1: "16",
    2: "8",
    3: "8d",
    4: "q",
    6: "qd",
    8: "h",
    12: "hd",
    16: "w",
  };
  return codes[steps] ?? "q";
}

const XML_TYPE: Record<number, [string, boolean]> = {
  1: ["16th", false],
  2: ["eighth", false],
  3: ["eighth", true],
  4: ["quarter", false],
  6: ["quarter", true],
  8: ["half", false],
  12: ["half", true],
  16: ["whole", false],
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The whole score as a MusicXML file, readable by MuseScore, Sibelius, Finale and Dorico. */
export function toMusicXml(
  parts: readonly ScorePart[],
  title: string,
  bpm: number,
  beatsPerBar: number,
): string {
  const head = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">',
    '<score-partwise version="3.1">',
    `<work><work-title>${esc(title)}</work-title></work>`,
    "<identification><encoding><software>SYNCLAB</software></encoding></identification>",
    "<part-list>",
    ...parts.map(
      (p, i) => `<score-part id="P${i + 1}"><part-name>${esc(p.name)}</part-name></score-part>`,
    ),
    "</part-list>",
  ];
  const body = parts.map((part, pi) => {
    let tiedIn = false;
    const measures = part.measures.map((notes, mi) => {
      const attrs =
        mi === 0
          ? `<attributes><divisions>${STEPS_PER_BEAT}</divisions><key><fifths>0</fifths></key><time><beats>${beatsPerBar}</beats><beat-type>4</beat-type></time><clef>${
              part.clef === "percussion"
                ? "<sign>percussion</sign>"
                : part.clef === "bass"
                  ? "<sign>F</sign><line>4</line>"
                  : "<sign>G</sign><line>2</line>"
            }</clef>${part.octaves ? `<transpose><chromatic>0</chromatic><octave-change>${-part.octaves}</octave-change></transpose>` : ""}</attributes><direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.round(bpm)}</per-minute></metronome></direction-type><sound tempo="${Math.round(bpm)}"/></direction>`
          : "";
      const xml = notes.map((n) => {
        if (n.pitches.length === 0) {
          tiedIn = false;
          const kind = XML_TYPE[n.steps];
          return n.wholeBar || !kind
            ? `<note><rest measure="yes"/><duration>${n.steps}</duration></note>`
            : `<note><rest/><duration>${n.steps}</duration><type>${kind[0]}</type>${kind[1] ? "<dot/>" : ""}</note>`;
        }
        const [type, dot] = XML_TYPE[n.steps] ?? ["quarter", false];
        const stop = tiedIn;
        const ties = `${stop ? '<tie type="stop"/>' : ""}${n.tie ? '<tie type="start"/>' : ""}`;
        const tied =
          stop || n.tie
            ? `<notations>${stop ? '<tied type="stop"/>' : ""}${n.tie ? '<tied type="start"/>' : ""}</notations>`
            : "";
        const heads = part.drums
          ? drumMarks(n.pitches).map(
              (d) =>
                `<unpitched><display-step>${d.letter.toUpperCase()}</display-step><display-octave>${d.octave}</display-octave></unpitched>|${d.cross ? "<notehead>x</notehead>" : ""}`,
            )
          : n.pitches.map((p) => {
              const name = LETTERS[p % 12]!;
              return `<pitch><step>${name[0]!.toUpperCase()}</step>${name.length > 1 ? "<alter>1</alter>" : ""}<octave>${Math.floor(p / 12) - 1}</octave></pitch>|`;
            });
        tiedIn = n.tie;
        return heads
          .map((h, i) => {
            const [pitch, notehead] = h.split("|");
            return `<note>${i > 0 ? "<chord/>" : ""}${pitch}<duration>${n.steps}</duration>${ties}<type>${type}</type>${dot ? "<dot/>" : ""}${notehead ?? ""}${tied}</note>`;
          })
          .join("");
      });
      return `<measure number="${mi + 1}">${attrs}${xml.join("")}</measure>`;
    });
    return `<part id="P${pi + 1}">${measures.join("")}</part>`;
  });
  return [...head, ...body, "</score-partwise>", ""].join("\n");
}
