import type { Track } from "./types";

/** Keyboards one Studio View synth stand holds. */
export const STAND_TIERS = 3;

/** Channels that sit on a synth stand: synths only — drums, samplers and audio keep their own furniture. */
export const isStandSynth = (t: Pick<Track, "kind">) =>
  t.kind === "instrument" || t.kind === "midi";

/**
 * Splits synths into stands of three in timeline order. Index 0 of each stand is the
 * lowest tier, so a stand fills from the bottom up and a 4th synth starts the next stand.
 * The room always has one stand, empty when the song has no synth.
 */
export function synthStands<T>(synths: readonly T[]): T[][] {
  const stands: T[][] = [];
  for (let i = 0; i < synths.length; i += STAND_TIERS)
    stands.push(synths.slice(i, i + STAND_TIERS));
  return stands.length ? stands : [[]];
}
