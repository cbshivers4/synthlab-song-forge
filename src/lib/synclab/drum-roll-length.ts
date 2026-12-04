import type { Track } from "./types";
import { tidyDrumSpan } from "./arrangement-edit";

/** "1 bar", "4 bars", "4 bars + 1 step" — drum-roll length in the same bars the timeline counts. */
export function barsLabel(steps: number, barSteps: number): string {
  const bars = Math.floor(steps / barSteps);
  const rest = steps - bars * barSteps;
  const b = bars === 1 ? "1 bar" : `${bars} bars`;
  if (!rest) return b;
  const s = rest === 1 ? "1 step" : `${rest} steps`;
  return bars ? `${b} + ${s}` : s;
}

/**
 * Lengths the drum-roll menu offers: whole bars up to the song length (never past it, unless the
 * pattern is already longer), plus the pattern's current length when it is not a whole bar count.
 */
export function drumLengthOptions(
  current: number,
  songBars: number,
  barSteps: number,
): { steps: number; label: string }[] {
  const maxBars = Math.max(1, songBars);
  const bars = [1, 2, 4, 8, 16, 32].filter((b) => b <= maxBars);
  if (!bars.includes(maxBars) && maxBars <= 32) bars.push(maxBars);
  const steps = bars.map((b) => b * barSteps);
  if (!steps.includes(current)) steps.push(current);
  return steps.sort((a, b) => a - b).map((s) => ({ steps: s, label: barsLabel(s, barSteps) }));
}

/**
 * A pattern a step or two longer than a bar line, with nothing in those extra steps, is a leftover
 * (it made the roll show one more bar than the timeline and drifted copies). Returns the trimmed
 * track, or null when the pattern already ends on a bar line or the extra steps hold hits.
 */
export function trimSilentDrumOverhang(track: Track, barSteps: number): Partial<Track> | null {
  if (track.kind !== "drum" || track.printedAudio) return null;
  const total = Math.max(1, track.steps || 16);
  const [, end] = tidyDrumSpan(track, [0, total], barSteps);
  if (end >= total) return null;
  const cut = <T>(a?: T[]) => (a && a.length > end ? a.slice(0, end) : a);
  return {
    steps: end,
    pads: (track.pads ?? []).map((p) => ({
      ...p,
      steps: cut(p.steps) ?? p.steps,
      probability: cut(p.probability),
      stepPitch: cut(p.stepPitch),
      stepDecay: cut(p.stepDecay),
      flam: cut(p.flam),
      retrig: cut(p.retrig),
      glitch: cut(p.glitch),
    })),
    // A block edge on the stray step moves back onto the bar line.
    ...(track.cuts?.length
      ? {
          cuts: [...new Set(track.cuts.map((c) => (c > end && c <= total ? end : c)))].sort(
            (a, b) => a - b,
          ),
        }
      : {}),
  };
}

/**
 * Hits outside a beat's pattern region never play and the timeline doesn't draw them, but the drum
 * roll still showed them (a 4-bar loop with notes after bar 4). Drop them, and end the pattern where
 * its block ends so the roll is exactly as long as the block. Returns null when nothing is hidden.
 */
export function dropHitsOutsideBlock(track: Track): Partial<Track> | null {
  const region = track.patternRegion;
  if (track.kind !== "drum" || !region || track.printedAudio || track.drumChain?.on) return null;
  const total = Math.max(1, track.steps || 16);
  const [lo, hi] = [Math.max(0, Math.round(region[0])), Math.round(region[1])];
  // A pattern shorter than its block repeats inside it, so every step plays somewhere.
  if (hi > total || hi <= lo) return null;
  const end = hi;
  const hidden = (track.pads ?? []).some((p) =>
    p.steps.some((v, i) => v > 0 && (i < lo || i >= end)),
  );
  if (!hidden && total === end) return null;
  const fit = <T>(a: T[] | undefined, empty: T) =>
    a ? Array.from({ length: end }, (_, i) => (i < lo ? empty : (a[i] ?? empty))) : a;
  return {
    steps: end,
    pads: (track.pads ?? []).map((p) => ({
      ...p,
      steps: fit(p.steps, 0) ?? p.steps,
      probability: fit(p.probability, 1),
      stepPitch: fit(p.stepPitch, 0),
      stepDecay: fit(p.stepDecay, 1),
      flam: fit(p.flam, 0),
      retrig: fit(p.retrig, 1),
      glitch: fit(p.glitch, 0),
    })),
  };
}

/** Clear all: every hit on every drum row goes, whatever the loop markers say. */
export function clearAllHits(track: Track): Partial<Track> {
  return {
    pads: (track.pads ?? []).map((p) => ({
      ...p,
      steps: p.steps.map(() => 0),
      probability: undefined,
      stepPitch: undefined,
      stepDecay: undefined,
      flam: undefined,
      retrig: undefined,
      glitch: undefined,
    })),
  };
}

/**
 * A beat shorter than the song loops across it. This writes those repeats out, so the roll shows
 * every bar of the song and each bar can be changed on its own while it still sounds the same.
 * Returns null when the beat is already that long, or when it is a cut/recorded block that does
 * not loop.
 */
export function unrollDrumBeat(track: Track, totalSteps: number): Partial<Track> | null {
  const len = Math.max(1, track.steps || 16);
  if (track.kind !== "drum" || totalSteps <= len) return null;
  if (track.patternRegion || track.cuts?.length || track.printedAudio || track.drumChain?.on)
    return null;
  const tile = <T>(a: T[] | undefined, empty: T) =>
    a ? Array.from({ length: totalSteps }, (_, i) => a[i % len] ?? empty) : a;
  return {
    steps: totalSteps,
    pads: (track.pads ?? []).map((p) => ({
      ...p,
      steps: tile(p.steps, 0) ?? p.steps,
      probability: tile(p.probability, 1),
      stepPitch: tile(p.stepPitch, 0),
      stepDecay: tile(p.stepDecay, 1),
      flam: tile(p.flam, 0),
      retrig: tile(p.retrig, 1),
      glitch: tile(p.glitch, 0),
    })),
  };
}

/**
 * Picking a new length for a beat that lives in a block moves the block's end with it. Otherwise
 * the roll snaps straight back to the old block end and the length menu looks stuck.
 */
export function regionForDrumLength(
  region: [number, number] | undefined,
  steps: number,
  loop?: [number, number],
): [number, number] | undefined {
  // A pattern longer than the active loop needs its own block, even when it had no block before.
  const own = drumLoopLengthPatch({ kind: "drum", steps, patternRegion: region }, loop);
  if (own) return own.patternRegion;
  if (!region) return undefined;
  const lo = Math.max(0, Math.round(region[0]));
  return steps > lo ? [lo, steps] : undefined;
}

/**
 * Repair the legacy state where a pattern says (for example) 4 bars but its block still ends at a
 * shorter active loop. Cut, recorded and chained parts keep their deliberate boundaries.
 */
export function drumLoopLengthPatch(
  track: Pick<Track, "kind" | "steps" | "patternRegion" | "cuts" | "printedAudio" | "drumChain">,
  loop: [number, number] | undefined,
): Pick<Track, "patternRegion"> | null {
  if (
    !loop ||
    track.kind !== "drum" ||
    track.printedAudio ||
    track.drumChain?.on ||
    track.cuts?.length
  )
    return null;
  const total = Math.max(1, track.steps || 16);
  const loopEnd = Math.round(loop[1]);
  if (total <= loopEnd) return null;
  const region = track.patternRegion;
  if (region && Math.round(region[1]) > loopEnd) return null;
  // Only an absent block or one exactly tied to this loop is legacy damage. A different block
  // can be deliberate; regionForDrumLength still extends it when the user explicitly picks a size.
  if (
    region &&
    (Math.round(region[0]) !== Math.round(loop[0]) || Math.round(region[1]) !== loopEnd)
  )
    return null;
  return { patternRegion: [Math.max(0, Math.round(region?.[0] ?? 0)), total] };
}

/**
 * The block a beat is tied to when it is edited or recorded with Loop on. Normally that is the loop.
 * A beat already longer than the loop (the length was picked in the drum roll, e.g. 4 bars with the
 * loop ending in bar 3) keeps its own block, otherwise every edit would shrink the roll back to the
 * loop end and erase the hits after it.
 */
export function regionForDrumEdit(
  track: Pick<Track, "kind" | "steps" | "patternRegion" | "cuts" | "printedAudio" | "drumChain">,
  loop: [number, number] | undefined,
): [number, number] | undefined {
  if (!loop) return undefined;
  const repaired = drumLoopLengthPatch(track, loop);
  if (repaired) return repaired.patternRegion;
  const total = Math.max(1, track.steps || 16);
  return total > Math.round(loop[1]) ? track.patternRegion : loop;
}
