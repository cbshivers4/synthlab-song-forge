import type { MidiNote, SynthPatch, Track } from "./types";

export interface AcidStep {
  pitch: number;
  gate: "note" | "rest" | "tie";
  accent: boolean;
  slide: boolean;
}
export interface AcidPattern {
  length: number;
  steps: AcidStep[];
}
export interface AcidSequence {
  patterns: (AcidPattern | null)[];
  selected: number;
  chain: number[];
  chained: boolean;
  managedSteps: number;
}
export const emptyAcidPattern = (): AcidPattern => ({
  length: 16,
  steps: Array.from({ length: 16 }, () => ({
    pitch: 36,
    gate: "rest",
    accent: false,
    slide: false,
  })),
});
export function acidSequenceOf(track: Track): AcidSequence {
  if (track.acidSequence) return track.acidSequence;
  const pattern = emptyAcidPattern();
  for (const n of track.notes ?? []) {
    if (n.recordedEnd != null || n.step < 0 || n.step >= 16) continue;
    pattern.steps[Math.floor(n.step)] = {
      pitch: n.pitch,
      gate: "note",
      accent: n.velocity >= 0.95,
      slide: n.length > 1.05,
    };
  }
  return {
    patterns: [pattern, ...Array<null>(63).fill(null)],
    selected: 0,
    chain: [],
    chained: false,
    managedSteps: 16,
  };
}
/** Materialize memories as ordinary notes, so piano roll, live song and export agree. */
export function applyAcidSequence(track: Track, sequence: AcidSequence): Partial<Track> {
  const slots = sequence.chained && sequence.chain.length ? sequence.chain : [sequence.selected];
  const notes: MidiNote[] = [];
  let offset = 0;
  for (const [pass, slot] of slots.entries()) {
    const pattern = sequence.patterns[slot] ?? emptyAcidPattern();
    const length = Math.max(1, Math.min(16, Math.round(pattern.length)));
    let last: MidiNote | undefined;
    for (let i = 0; i < length; i++) {
      const step = pattern.steps[i];
      if (!step || step.gate === "rest") {
        last = undefined;
        continue;
      }
      if (step.gate === "tie") {
        if (last) last.length = offset + i + 1 - last.step;
        continue;
      }
      last = {
        id: `acid:${track.id}:${pass}:${slot}:${i}`,
        step: offset + i,
        pitch: step.pitch,
        velocity: step.accent ? 1 : 0.7,
        length: step.slide ? 1 : 0.5,
        acidSlide: step.slide,
      };
      notes.push(last);
    }
    offset += length;
  }
  const previous = track.acidSequence?.managedSteps ?? 16;
  const kept = (track.notes ?? []).filter((n) => n.recordedEnd != null || n.step >= previous);
  return {
    acidSequence: { ...sequence, managedSteps: offset },
    notes: [...notes, ...kept],
    steps: kept.length ? Math.max(track.steps, offset) : offset,
    printedAudio: false,
  };
}

/** A slide is one sustained voice with pitch ramps, not overlapping retriggered notes. */
export function acidGesture(notes: readonly MidiNote[], note: MidiNote, period: number) {
  const ordered = notes
    .filter((n) => n.recordedEnd == null && n.step >= 0 && n.step < period)
    .slice()
    .sort((a, b) => a.step - b.step);
  const index = ordered.findIndex((n) => n.id === note.id);
  const before = ordered[index - 1];
  if (before?.acidSlide && Math.abs(before.step + before.length - note.step) < 0.001) return null;
  const pitches: { step: number; pitch: number }[] = [];
  let last = note;
  for (let i = index + 1; i < ordered.length && last.acidSlide; i++) {
    const next = ordered[i]!;
    if (Math.abs(last.step + last.length - next.step) > 0.001) break;
    pitches.push({ step: next.step - note.step, pitch: next.pitch });
    last = next;
  }
  return { length: last.step + last.length - note.step, pitches };
}

/** Only explicit 303 mode changes accent response; old patches remain unchanged. */
export function acidAccent(patch: SynthPatch, velocity: number) {
  const amount =
    patch.acidTone && velocity >= 0.95 ? Math.min(1, Math.max(0, patch.acidTone.accent)) : 0;
  return { gain: 1 + amount * 0.35, envelope: 1 + amount * 1.5 };
}

/** Only light the viewed memory while it is actually playing in the materialized chain. */
export function acidStepOffsets(sequence: AcidSequence): number[] {
  if (!sequence.chained || !sequence.chain.length) return [0];
  const offsets: number[] = [];
  let start = 0;
  for (const slot of sequence.chain) {
    if (slot === sequence.selected) offsets.push(start);
    start += sequence.patterns[slot]?.length ?? 16;
  }
  return offsets;
}
