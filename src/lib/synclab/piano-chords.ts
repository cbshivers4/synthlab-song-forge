import { capturedNote } from "./recording-region";
import type { MidiNote } from "./types";

export const PIANO_CHORDS = [
  { name: "Single note", intervals: [0] },
  { name: "Major", intervals: [0, 4, 7] },
  { name: "Minor", intervals: [0, 3, 7] },
  { name: "Dominant 7th", intervals: [0, 4, 7, 10] },
  { name: "Major 7th", intervals: [0, 4, 7, 11] },
  { name: "Minor 7th", intervals: [0, 3, 7, 10] },
  { name: "Sus2", intervals: [0, 2, 7] },
  { name: "Sus4", intervals: [0, 5, 7] },
  { name: "Diminished", intervals: [0, 3, 6] },
  { name: "Diminished 7th", intervals: [0, 3, 6, 9] },
  { name: "Augmented", intervals: [0, 4, 8] },
  { name: "Major 6th", intervals: [0, 4, 7, 9] },
  { name: "Minor 6th", intervals: [0, 3, 7, 9] },
  { name: "Add9", intervals: [0, 4, 7, 14] },
  { name: "Minor 9th", intervals: [0, 3, 7, 10, 14] },
  { name: "Power fifth", intervals: [0, 7] },
] as const;

/** The tapped pitch is the root; chord tones remain ordinary, separately editable notes. */
export function pianoChordNotes(
  chord: string,
  root: number,
  step: number,
  length: number,
  existing: MidiNote[],
  region: [number, number],
  nextId: () => string,
): MidiNote[] {
  const intervals = PIANO_CHORDS.find((c) => c.name === chord)?.intervals ?? [0];
  return intervals.flatMap((interval) => {
    const pitch = root + interval;
    if (pitch < 0 || pitch > 127 || existing.some((n) => n.pitch === pitch && n.step === step))
      return [];
    const note = capturedNote({ id: nextId(), pitch, step, length, velocity: 0.85 }, region);
    return note ? [note] : [];
  });
}
