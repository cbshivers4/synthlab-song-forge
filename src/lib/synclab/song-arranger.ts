/**
 * Song Arranger: the pure rules behind "which channels play in each song part", building a
 * whole song from a loop, and repeating / moving / removing / resizing parts with their material.
 *
 * Looping material (step patterns, programmed notes) is never copied: it already plays across the
 * song, and a part's `off` list decides where it is heard. Only material with a fixed position
 * (audio clips, recorded notes, automation points, recorded mute/solo presses, cut marks) moves.
 */
import { SECTION_COLORS, type SongSection, type Track } from "./types";

/* ------------------------------------------------------------------ part gate */

/** The part that covers a step; when parts overlap, the one that starts last wins. */
export function partAt(parts: readonly SongSection[], step: number): SongSection | undefined {
  let hit: SongSection | undefined;
  for (const p of parts) {
    if (step < p.start || step >= p.start + p.length) continue;
    if (!hit || p.start >= hit.start) hit = p;
  }
  return hit;
}

/** True when the arranger switches this channel off at this step. */
export function isOffAt(parts: readonly SongSection[], trackId: string, step: number): boolean {
  return !!partAt(parts, step)?.off?.includes(trackId);
}

/** The first step after `step` where this channel is switched off, or null when it never is. */
export function nextOffStep(
  parts: readonly SongSection[],
  trackId: string,
  step: number,
): number | null {
  let best: number | null = null;
  for (const p of parts) {
    if (!p.off?.includes(trackId) || p.start <= step) continue;
    // the part must really be the one in charge at its first step
    if (partAt(parts, p.start) !== p) continue;
    if (best === null || p.start < best) best = p.start;
  }
  return best;
}

/**
 * The song's parts as the scheduler reads them. One shared copy, like the song clock, so live
 * playback, exports, MIDI files and track renders all leave out the same channels.
 */
let liveParts: readonly SongSection[] = [];
export function setSongParts(parts: readonly SongSection[]) {
  liveParts = parts;
}
export const songParts = () => liveParts;

/* ------------------------------------------------------------------ moving material */

/** How one edit moves fixed-position material. */
export interface Remap {
  /** new position of something at `step`; null removes it */
  map: (step: number) => number | null;
  /** where a second copy of something at `step` goes, when the edit copies it */
  copy?: (step: number) => number | null;
  /** new position of a region boundary (never removed) */
  edge: (step: number) => number;
}

/** Repeat [from, from+len): everything after moves along, the range itself is copied behind it. */
export const repeatRange = (from: number, len: number): Remap => ({
  map: (s) => (s >= from + len ? s + len : s),
  copy: (s) => (s >= from && s < from + len ? s + len : null),
  edge: (s) => (s >= from + len ? s + len : s),
});

/** Remove [from, from+len) and close the gap. */
export const removeRange = (from: number, len: number): Remap => ({
  map: (s) => (s < from ? s : s < from + len ? null : s - len),
  edge: (s) => (s <= from ? s : s < from + len ? from : s - len),
});

/** Swap two ranges that follow each other: A = [a, a+lenA), a gap, then B of lenB. */
export const swapRanges = (a: number, lenA: number, gap: number, lenB: number): Remap => ({
  map: (s) => {
    if (s < a || s >= a + lenA + gap + lenB) return s;
    if (s < a + lenA) return s + lenB + gap;
    if (s < a + lenA + gap) return s + lenB - lenA;
    return s - lenA - gap;
  },
  edge: (s) => s,
});

function remapPoints<T>(
  list: readonly T[],
  at: (item: T) => number,
  move: (item: T, to: number, copied: boolean) => T,
  r: Remap,
): T[] {
  const out: T[] = [];
  for (const item of list) {
    const from = at(item);
    const to = r.map(from);
    if (to !== null) out.push(to === from ? item : move(item, to, false));
    const dup = r.copy?.(from) ?? null;
    if (dup !== null) out.push(move(item, dup, true));
  }
  return out;
}

/** Applies one edit to a channel's fixed-position material. Looping patterns are left alone. */
export function remapTrack(t: Track, r: Remap, newId: () => string): Track {
  const next: Partial<Track> = {};
  if (t.clips?.length)
    next.clips = remapPoints(
      t.clips,
      (c) => c.start ?? 0,
      (c, to, copied) => ({ ...c, ...(copied ? { id: newId() } : {}), start: to }),
      r,
    );
  if (t.notes?.some((n) => n.recordedEnd != null)) {
    const fixed = t.notes.filter((n) => n.recordedEnd != null);
    const looping = t.notes.filter((n) => n.recordedEnd == null);
    next.notes = [
      ...looping,
      ...remapPoints(
        fixed,
        (n) => n.step,
        (n, to, copied) => ({
          ...n,
          ...(copied ? { id: newId() } : {}),
          step: to,
          recordedEnd: (n.recordedEnd as number) + (to - n.step),
        }),
        r,
      ),
    ];
  }
  if (t.automation?.some((lane) => lane.points.length))
    next.automation = t.automation.map((lane) => ({
      ...lane,
      points: remapPoints(
        lane.points,
        (p) => p.step,
        (p, to) => ({ ...p, step: to }),
        r,
      ).sort((a, b) => a.step - b.step),
    }));
  const noCopy: Remap = { map: r.map, edge: r.edge };
  if (t.muteEvents?.length)
    next.muteEvents = remapPoints(
      t.muteEvents,
      (e) => e.step,
      (e, to) => ({ ...e, step: to }),
      noCopy,
    ).sort((a, b) => a.step - b.step);
  if (t.soloEvents?.length)
    next.soloEvents = remapPoints(
      t.soloEvents,
      (e) => e.step,
      (e, to) => ({ ...e, step: to }),
      noCopy,
    ).sort((a, b) => a.step - b.step);
  if (t.cuts?.length)
    next.cuts = [
      ...new Set(
        remapPoints(
          t.cuts,
          (c) => c,
          (_c, to) => to,
          r,
        ),
      ),
    ].sort((a, b) => a - b);
  if (t.patternRegion) {
    const a = r.edge(t.patternRegion[0]);
    const b = r.edge(t.patternRegion[1]);
    // a beat that would vanish completely keeps its place rather than turning into an endless loop
    if (b > a) next.patternRegion = [a, b];
  }
  return Object.keys(next).length ? { ...t, ...next } : t;
}

export interface ArrangeResult {
  tracks: Track[];
  sections: SongSection[];
  /** steps the song grew (+) or shrank (−) by */
  grow: number;
}

const sorted = (list: readonly SongSection[]) => [...list].sort((a, b) => a.start - b.start);

/** Play a part twice: the copy lands right behind it with the same channels switched on. */
export function repeatPart(
  tracks: Track[],
  parts: readonly SongSection[],
  id: string,
  newId: () => string,
): ArrangeResult | null {
  const sec = parts.find((p) => p.id === id);
  if (!sec) return null;
  const to = sec.start + sec.length;
  const r = repeatRange(sec.start, sec.length);
  return {
    tracks: tracks.map((t) => remapTrack(t, r, newId)),
    sections: sorted([
      ...parts.map((p) => (p.start >= to ? { ...p, start: p.start + sec.length } : p)),
      { ...sec, ...(sec.off ? { off: [...sec.off] } : {}), id: newId(), start: to },
    ]),
    grow: sec.length,
  };
}

/** Take a part out of the song: its bars go and everything after it moves up. */
export function removePart(
  tracks: Track[],
  parts: readonly SongSection[],
  id: string,
  newId: () => string,
): ArrangeResult | null {
  const sec = parts.find((p) => p.id === id);
  if (!sec) return null;
  const r = removeRange(sec.start, sec.length);
  return {
    tracks: tracks.map((t) => remapTrack(t, r, newId)),
    sections: sorted(
      parts.filter((p) => p.id !== id).map((p) => ({ ...p, start: r.edge(p.start) })),
    ),
    grow: -sec.length,
  };
}

/** Swap a part with the one before (−1) or after (+1) it, material included. */
export function movePart(
  tracks: Track[],
  parts: readonly SongSection[],
  id: string,
  dir: -1 | 1,
  newId: () => string,
): ArrangeResult | null {
  const list = sorted(parts);
  const i = list.findIndex((p) => p.id === id);
  const first = list[dir < 0 ? i - 1 : i];
  const second = list[dir < 0 ? i : i + 1];
  if (i < 0 || !first || !second) return null;
  const gap = second.start - (first.start + first.length);
  if (gap < 0) return null; // overlapping parts have no clear order to swap
  const r = swapRanges(first.start, first.length, gap, second.length);
  return {
    tracks: tracks.map((t) => remapTrack(t, r, newId)),
    sections: sorted(
      list.map((p) =>
        p === first
          ? { ...p, start: first.start + second.length + gap }
          : p === second
            ? { ...p, start: first.start }
            : p,
      ),
    ),
    grow: 0,
  };
}

/** How many steps Longer adds / Shorter removes for a part of this length. */
export function resizeUnit(length: number, dir: -1 | 1, bar: number): number {
  if (dir > 0) return length >= 4 * bar ? 4 * bar : Math.max(bar, Math.round(length / bar) * bar);
  if (length <= bar) return 0;
  if (length > 4 * bar) return 4 * bar;
  return Math.max(bar, Math.floor(length / 2 / bar) * bar);
}

/** Longer repeats the part's last bars; Shorter removes them. Later parts move along. */
export function resizePart(
  tracks: Track[],
  parts: readonly SongSection[],
  id: string,
  dir: -1 | 1,
  bar: number,
  newId: () => string,
): ArrangeResult | null {
  const sec = parts.find((p) => p.id === id);
  if (!sec) return null;
  const unit = Math.min(sec.length, resizeUnit(sec.length, dir, bar));
  if (unit <= 0 || (dir < 0 && sec.length - unit < 1)) return null;
  const end = sec.start + sec.length;
  const r = dir > 0 ? repeatRange(end - unit, unit) : removeRange(end - unit, unit);
  return {
    tracks: tracks.map((t) => remapTrack(t, r, newId)),
    sections: sorted(
      parts.map((p) =>
        p.id === id
          ? { ...p, length: p.length + dir * unit }
          : p.start >= end
            ? { ...p, start: p.start + dir * unit }
            : p,
      ),
    ),
    grow: dir * unit,
  };
}

/** Switch one channel on or off inside one part. */
export function togglePartTrack(
  parts: readonly SongSection[],
  id: string,
  trackId: string,
): SongSection[] {
  return parts.map((p) => {
    if (p.id !== id) return p;
    const off = p.off ?? [];
    const next = off.includes(trackId) ? off.filter((t) => t !== trackId) : [...off, trackId];
    const { off: _drop, ...rest } = p;
    return next.length ? { ...rest, off: next } : rest;
  });
}

/* ------------------------------------------------------------------ building a song */

export type TrackRole = "drums" | "bass" | "music";

/** What a channel does in the band, used to decide where it comes in. */
export function trackRole(
  t: Pick<Track, "kind" | "name" | "instrument" | "padSampler">,
): TrackRole {
  if (t.kind === "drum" || t.padSampler) return "drums";
  const label = `${t.name} ${t.instrument ?? ""}`;
  if (/\b(drums?|kick|snare|hats?|perc|clap|beat)\b/i.test(label)) return "drums";
  if (/bass|\bsub\b|808/i.test(label)) return "bass";
  return "music";
}

export type PartRule = "full" | "intro" | "verse" | "break" | "rhythm" | "drums";

/** Switch only the bridge's bass channels; all other track choices stay intact. */
export function bridgeBassOff(
  tracks: readonly Track[],
  off: readonly string[],
  chosen: string,
): string[] {
  const bass = tracks.filter((t) => trackRole(t) === "bass").map((t) => t.id);
  if (chosen !== "none" && !bass.includes(chosen)) return [...off];
  return [...off.filter((id) => !bass.includes(id)), ...bass.filter((id) => id !== chosen)];
}

/** Channel ids that sit out under a rule. At least one channel always plays. */
export function ruleOff(tracks: readonly Track[], rule: PartRule): string[] {
  const ids = tracks.map((t) => t.id);
  const of = (role: TrackRole) => tracks.filter((t) => trackRole(t) === role).map((t) => t.id);
  const drums = of("drums");
  const bass = of("bass");
  const music = of("music");
  let on: string[];
  switch (rule) {
    case "full":
      on = ids;
      break;
    case "intro":
      // the music on its own; with nothing but music, only its first half
      on =
        music.length && music.length < ids.length
          ? music
          : ids.slice(0, Math.max(1, Math.ceil(ids.length / 2)));
      break;
    case "verse":
      // everything except the last music layer, saved for the chorus
      on = music.length >= 2 ? ids.filter((id) => id !== music[music.length - 1]) : ids;
      break;
    case "break":
      on = ids.filter((id) => !drums.includes(id));
      break;
    case "rhythm":
      on = [...drums, ...bass];
      break;
    case "drums":
      on = drums;
      break;
  }
  if (!on.length) on = ids.slice(0, 1);
  return ids.filter((id) => !on.includes(id));
}

export interface SongShape {
  id: string;
  name: string;
  blurb: string;
  /** [part name, length in loop units, which channels play] */
  parts: readonly (readonly [string, number, PartRule])[];
}

export const SONG_SHAPES: readonly SongShape[] = [
  {
    id: "song",
    name: "Full song",
    blurb: "Intro, verses, choruses, a bridge and an outro.",
    parts: [
      ["INTRO", 1, "intro"],
      ["VERSE", 2, "verse"],
      ["CHORUS", 2, "full"],
      ["VERSE 2", 2, "verse"],
      ["CHORUS 2", 2, "full"],
      ["BRIDGE", 1, "break"],
      ["CHORUS 3", 2, "full"],
      ["OUTRO", 1, "rhythm"],
    ],
  },
  {
    id: "club",
    name: "Club track",
    blurb: "Drum intro, builds, drops, a breakdown and a drum outro for mixing.",
    parts: [
      ["INTRO", 2, "drums"],
      ["BUILD", 2, "rhythm"],
      ["DROP", 4, "full"],
      ["BREAK", 2, "break"],
      ["BUILD 2", 1, "rhythm"],
      ["DROP 2", 4, "full"],
      ["OUTRO", 2, "drums"],
    ],
  },
  {
    id: "beat",
    name: "Short beat",
    blurb: "Intro, two verses and hooks, and an outro.",
    parts: [
      ["INTRO", 1, "intro"],
      ["VERSE", 2, "verse"],
      ["HOOK", 2, "full"],
      ["VERSE 2", 2, "verse"],
      ["HOOK 2", 2, "full"],
      ["OUTRO", 1, "rhythm"],
    ],
  },
];

/** Steps in one "unit" of a shape: whole loops, at least four bars, so parts feel like parts. */
export function shapeUnit(loopLen: number, bar: number): number {
  return loopLen * Math.max(1, Math.ceil((4 * bar) / loopLen));
}

/** Length of the song a shape makes from this loop, in steps. */
export function shapeLength(shape: SongShape, loopLen: number, bar: number): number {
  const unit = shapeUnit(loopLen, bar);
  // very long loops would make a very long song: halve the repeats
  const scale = loopLen >= 16 * bar ? 0.5 : 1;
  return shape.parts.reduce((sum, [, n]) => sum + Math.max(1, Math.ceil(n * scale)) * unit, 0);
}

/** True when a channel has fixed-position material after `step` that building would replace. */
export function hasMaterialAfter(tracks: readonly Track[], step: number): boolean {
  return tracks.some(
    (t) =>
      t.clips?.some((c) => (c.start ?? 0) >= step) ||
      t.notes?.some((n) => n.recordedEnd != null && n.step >= step),
  );
}

export interface BuildInput {
  tracks: Track[];
  parts: readonly SongSection[];
  shape: SongShape;
  /** first step of the loop the song is made from */
  from: number;
  /** loop length in steps */
  loopLen: number;
  /** steps in a bar */
  bar: number;
  newId: () => string;
}

/**
 * Lays the loop out as a whole song starting where the loop starts: the loop's clips, recorded
 * notes and automation are copied along the song (replacing what was placed after the loop), beat
 * regions are stretched to the song end, and each part switches channels on by their role.
 */
export function buildSong(input: BuildInput): ArrangeResult & { end: number } {
  const { tracks, shape, from, loopLen, bar, newId } = input;
  const unit = shapeUnit(loopLen, bar);
  const scale = loopLen >= 16 * bar ? 0.5 : 1;
  const total = shapeLength(shape, loopLen, bar);
  const loopEnd = from + loopLen;
  const end = from + total;
  const reps = Math.round(total / loopLen);

  const spread = <T>(
    list: readonly T[],
    at: (item: T) => number,
    place: (item: T, shift: number) => T,
  ): T[] => {
    const out: T[] = [];
    for (const item of list) {
      const s = at(item);
      if (s >= loopEnd) continue; // replaced by the built song
      out.push(item);
      if (s < from) continue;
      for (let k = 1; k < reps; k++) out.push(place(item, k * loopLen));
    }
    return out;
  };

  const built = tracks.map((t) => {
    const next: Partial<Track> = {};
    if (t.clips?.length)
      next.clips = spread(
        t.clips,
        (c) => c.start ?? 0,
        (c, shift) => ({ ...c, id: newId(), start: (c.start ?? 0) + shift }),
      );
    if (t.notes?.some((n) => n.recordedEnd != null))
      next.notes = [
        ...t.notes.filter((n) => n.recordedEnd == null),
        ...spread(
          t.notes.filter((n) => n.recordedEnd != null),
          (n) => n.step,
          (n, shift) => ({
            ...n,
            id: newId(),
            step: n.step + shift,
            recordedEnd: (n.recordedEnd as number) + shift,
          }),
        ),
      ];
    if (t.automation?.some((lane) => lane.points.length))
      next.automation = t.automation.map((lane) => ({
        ...lane,
        points: spread(
          lane.points,
          (p) => p.step,
          (p, shift) => ({ ...p, step: p.step + shift }),
        ).sort((a, b) => a.step - b.step),
      }));
    if (t.patternRegion && t.patternRegion[0] < loopEnd && t.patternRegion[1] > from)
      next.patternRegion = [t.patternRegion[0], Math.max(t.patternRegion[1], end)];
    return Object.keys(next).length ? { ...t, ...next } : t;
  });

  const sections: SongSection[] = input.parts.filter((p) => p.start + p.length <= from);
  let at = from;
  shape.parts.forEach(([name, n, rule], i) => {
    const length = Math.max(1, Math.ceil(n * scale)) * unit;
    const off = ruleOff(tracks, rule);
    sections.push({
      id: newId(),
      name,
      start: at,
      length,
      color: SECTION_COLORS[i % SECTION_COLORS.length] as string,
      ...(off.length ? { off } : {}),
    });
    at += length;
  });
  return { tracks: built, sections: sorted(sections), grow: 0, end };
}

/* ------------------------------------------------------------------ bridge */

/** A part counts as a bridge by its name, so the bridge a song shape makes is editable too. */
export const isBridge = (p: Pick<SongSection, "name">) => /^\s*bridge/i.test(p.name);

export interface BridgeFeel {
  rule: PartRule;
  name: string;
  blurb: string;
}

/** The ways a bridge can change what plays, in the order they are tried for a new bridge. */
export const BRIDGE_FEELS: readonly BridgeFeel[] = [
  { rule: "break", name: "Breakdown", blurb: "Drums drop out" },
  { rule: "rhythm", name: "Drums & bass", blurb: "The music drops out" },
  { rule: "intro", name: "Music only", blurb: "No drums or bass" },
  { rule: "drums", name: "Drums only", blurb: "Just the beat" },
  { rule: "verse", name: "Lighter", blurb: "One layer less" },
  { rule: "full", name: "Everything", blurb: "All tracks play" },
];

const sameIds = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/** The feel whose channels match this part right now, or null after hand edits. */
export function bridgeFeelOf(tracks: readonly Track[], part: SongSection): PartRule | null {
  const off = (part.off ?? []).filter((id) => tracks.some((t) => t.id === id));
  return BRIDGE_FEELS.find((f) => sameIds(ruleOff(tracks, f.rule), off))?.rule ?? null;
}

/**
 * Picks a bridge from what is on the timeline: the first feel that really takes something out
 * and does not sound like the part before or after it, so the bridge is a change.
 */
export function suggestBridgeRule(
  tracks: readonly Track[],
  parts: readonly SongSection[],
  at: number,
): PartRule {
  const live = (p: SongSection | undefined) =>
    (p?.off ?? []).filter((id) => tracks.some((t) => t.id === id));
  const before = live(at > 0 ? partAt(parts, at - 1) : undefined);
  const after = live(partAt(parts, at));
  const changes = BRIDGE_FEELS.filter((f) => ruleOff(tracks, f.rule).length > 0);
  const fresh = changes.find((f) => {
    const off = ruleOff(tracks, f.rule);
    return !sameIds(off, before) && !sameIds(off, after);
  });
  return (fresh ?? changes[0])?.rule ?? "full";
}

/** The part a new bridge follows by default: it lands before the last full part and the ending. */
export function defaultBridgeAfter(parts: readonly SongSection[]): SongSection | undefined {
  const list = sorted(parts);
  return list[Math.max(0, list.length - 3)];
}

/** Open a gap of `len` steps at `from`; everything from there on moves along. */
export const insertRange = (from: number, len: number): Remap => ({
  map: (s) => (s >= from ? s + len : s),
  edge: (s) => (s >= from ? s + len : s),
});

/**
 * Adds a bridge right after a part. The bars before it are repeated into the bridge (so
 * recordings keep playing), later parts move along, and the feel decides which channels play.
 */
export function addBridge(
  tracks: Track[],
  parts: readonly SongSection[],
  afterId: string,
  length: number,
  rule: PartRule,
  newId: () => string,
): (ArrangeResult & { id: string }) | null {
  const after = parts.find((p) => p.id === afterId);
  if (!after || length < 1) return null;
  const at = after.start + after.length;
  const r = at >= length ? repeatRange(at - length, length) : insertRange(at, length);
  const taken = new Set(parts.map((p) => p.name.trim().toUpperCase()));
  let name = "BRIDGE";
  for (let n = 2; taken.has(name); n++) name = `BRIDGE ${n}`;
  const off = ruleOff(tracks, rule);
  const id = newId();
  return {
    id,
    tracks: tracks.map((t) => remapTrack(t, r, newId)),
    sections: sorted([
      ...parts.map((p) => (p.start >= at ? { ...p, start: p.start + length } : p)),
      {
        id,
        name,
        start: at,
        length,
        color: SECTION_COLORS[parts.length % SECTION_COLORS.length] as string,
        ...(off.length ? { off } : {}),
      },
    ]),
    grow: length,
  };
}

/** Semitones the part in charge at this step moves written synth notes by. */
export const keyShiftAt = (parts: readonly SongSection[], step: number): number =>
  partAt(parts, step)?.transpose ?? 0;

export const MAX_KEY_SHIFT = 12;

/* ------------------------------------------------------------------ song fades */

export interface SongFadeSettings {
  /** bars the song takes to come up from silence; 0 or unset = no fade in */
  fadeInBars?: number;
  /** bars the song takes to die away; 0 or unset = no fade out */
  fadeOutBars?: number;
  exportStart?: number | null;
  exportEnd?: number | null;
  loop?: boolean;
}

/** Where the song begins and ends for the fades: the export flags when set, else the whole song. */
export function fadeRange(tp: SongFadeSettings, total: number): [number, number] {
  if (tp.exportStart != null && tp.exportEnd != null && tp.exportEnd > tp.exportStart)
    return [Math.max(0, tp.exportStart), Math.min(total, tp.exportEnd)];
  return [0, total];
}

/**
 * Song level (0…1) at a position in steps. The level follows a squared curve, which the ear hears
 * as an even rise and fall. A looping transport never fades: the loop would fade on every pass.
 */
export function songFadeLevel(tp: SongFadeSettings, pos: number, total: number, bar: number) {
  if (tp.loop) return 1;
  const [start, end] = fadeRange(tp, total);
  if (pos < start || pos > end || end <= start) return 1;
  const span = end - start;
  const fin = Math.min(span, Math.max(0, tp.fadeInBars ?? 0) * bar);
  const fout = Math.min(span, Math.max(0, tp.fadeOutBars ?? 0) * bar);
  const x = fin > 0 ? Math.min(1, (pos - start) / fin) : 1;
  const y = fout > 0 ? Math.min(1, (end - pos) / fout) : 1;
  return x * x * y * y;
}

/** Level at the start and the end of one step, for the glide the scheduler hands the mixer. */
export function songFadeStep(
  tp: SongFadeSettings,
  step: number,
  total: number,
  bar: number,
): [number, number] {
  const [, end] = fadeRange(tp, total);
  if (step >= end) return [1, 1];
  return [songFadeLevel(tp, step, total, bar), songFadeLevel(tp, step + 1, total, bar)];
}
