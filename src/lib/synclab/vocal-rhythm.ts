/** Pure rhythm fitting for spoken recordings; no provider calls or studio state. */
import type { MatchNote } from "./melody-match";
import { wsolaStretch } from "./stretch";

export interface VocalSlot {
  step: number;
  length: number;
  pitch: number;
  from: number;
  to: number;
  /** Steps until the next word starts (or the loop ends): how long this word may ring. */
  room: number;
}
/** Split near quiet boundaries, then place every piece on a melody attack, in source order.
 * Boundaries are acoustic estimates, not speech recognition or exact word alignment. */
export function vocalSlots(
  data: Float32Array,
  sampleRate: number,
  line: MatchNote[],
  steps: number,
  words?: string,
): VocalSlot[] {
  const notes = line
    .filter((n) => n.step >= 0 && n.step < steps && n.length > 0)
    .sort((a, b) => a.step - b.step)
    .filter((n, i, a) => i === 0 || n.step !== a[i - 1]?.step);
  if (!notes.length || !data.length || !(sampleRate > 0)) return [];
  const count = Math.min(
    notes.length,
    words?.trim() ? words.trim().split(/\s+/).length : notes.length,
  );
  const cuts = [0];
  const radius = Math.floor((data.length / count) * 0.3);
  const window = Math.max(1, Math.round(sampleRate * 0.008));
  for (let i = 1; i < count; i++) {
    const target = Math.round((data.length * i) / count);
    let best = target,
      score = Infinity;
    for (
      let p = Math.max(cuts[i - 1]! + 1, target - radius);
      p < Math.min(data.length, target + radius);
      p += window
    ) {
      let energy = 0;
      for (let j = p; j < Math.min(data.length, p + window); j++) energy += Math.abs(data[j]!);
      // Prefer a nearby quiet point rather than wandering into a different word.
      energy = energy / window + (Math.abs(p - target) / Math.max(1, radius)) * 0.015;
      if (energy < score) {
        score = energy;
        best = p;
      }
    }
    cuts.push(best);
  }
  cuts.push(data.length);
  const selected = Array.from(
    { length: count },
    (_, i) => notes[Math.floor((i * notes.length) / count)]!,
  );
  return selected.map((n, i) => ({
    step: n.step,
    pitch: n.pitch,
    length: Math.max(
      0.01,
      Math.min(n.length, (selected[i + 1]?.step ?? steps) - n.step, steps - n.step),
    ),
    from: cuts[i]! / sampleRate,
    to: cuts[i + 1]! / sampleRate,
    room: Math.max(0.01, (selected[i + 1]?.step ?? steps) - n.step),
  }));
}

/** A word is never squeezed below this share of its spoken length… */
export const WORD_MIN_SHARE = 0.6;
/** …and may run this long (seconds) into the next word while it fades. */
export const WORD_OVERLAP_SECONDS = 0.08;

/**
 * How long a spoken word lasts once it starts on its beat (all in samples). A word that fits
 * before the next one is left exactly as spoken, so nothing is stretched or chopped. A longer
 * word is tightened, but only a little (WORD_MIN_SHARE); what still does not fit fades out under
 * the next word instead of being cut off. `fit` is the length to time-stretch to, `heard` how much
 * of that plays.
 */
export function wordFit(natural: number, room: number, sampleRate: number) {
  const spoken = Math.max(1, Math.round(natural));
  const space = Math.max(1, Math.round(room));
  if (spoken <= space) return { fit: spoken, heard: spoken };
  const fit = Math.max(space, Math.round(spoken * WORD_MIN_SHARE));
  return { fit, heard: Math.min(fit, space + Math.round(WORD_OVERLAP_SECONDS * sampleRate)) };
}
/** Fit a whole source piece into its rhythmic slot without changing its pitch. */
export function fitVocalSlice(data: Float32Array, target: number): Float32Array {
  const length = Math.max(1, Math.round(target));
  if (!data.length) return new Float32Array(length);
  if (data.length === length) return data.slice();
  if (data.length < 64)
    return Float32Array.from(
      { length },
      (_, i) => data[Math.min(data.length - 1, Math.floor((i * data.length) / length))]!,
    );
  const frame = Math.min(1024, 2 ** Math.floor(Math.log2(data.length / 2)));
  const padded = new Float32Array(data.length + frame);
  padded.set(data);
  const stretched = wsolaStretch(padded, data.length / length, frame, Math.min(128, frame / 4));
  return stretched.slice(0, length);
}
