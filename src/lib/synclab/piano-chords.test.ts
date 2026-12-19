import { expect, it } from "vitest";
import { pianoChordNotes } from "./piano-chords";

let id = 0;
const nextId = () => `chord-${++id}`;
const make = (chord: string, root = 60) => pianoChordNotes(chord, root, 4, 2, [], [0, 16], nextId);

it.each([
  ["Major", [60, 64, 67]],
  ["Minor", [60, 63, 67]],
  ["Dominant 7th", [60, 64, 67, 70]],
  ["Major 7th", [60, 64, 67, 71]],
  ["Minor 7th", [60, 63, 67, 70]],
  ["Sus2", [60, 62, 67]],
  ["Sus4", [60, 65, 67]],
  ["Diminished", [60, 63, 66]],
  ["Diminished 7th", [60, 63, 66, 69]],
  ["Augmented", [60, 64, 68]],
  ["Major 6th", [60, 64, 67, 69]],
  ["Minor 6th", [60, 63, 67, 69]],
  ["Add9", [60, 64, 67, 74]],
  ["Minor 9th", [60, 63, 67, 70, 74]],
  ["Power fifth", [60, 67]],
] as const)("places %s as simultaneous individual notes", (name, pitches) => {
  const notes = make(name);
  expect(notes.map((n) => n.pitch)).toEqual(pitches);
  expect(notes.every((n) => n.step === 4 && n.length === 2)).toBe(true);
  expect(new Set(notes.map((n) => n.id)).size).toBe(notes.length);
});

it("retains single-note entry", () => {
  expect(make("Single note").map((n) => n.pitch)).toEqual([60]);
});

it("transposes from the tapped bass or treble root without invalid pitches", () => {
  expect(make("Minor", 36).map((n) => n.pitch)).toEqual([36, 39, 43]);
  expect(make("Major", 84).map((n) => n.pitch)).toEqual([84, 88, 91]);
  expect(make("Major", 124).map((n) => n.pitch)).toEqual([124]);
});

it("fills missing chord tones without duplicating or changing existing notes", () => {
  const existing = make("Single note");
  const before = structuredClone(existing);
  expect(pianoChordNotes("Major", 60, 4, 2, existing, [0, 16], nextId).map((n) => n.pitch)).toEqual(
    [64, 67],
  );
  expect(existing).toEqual(before);
});

it("bounds every chord tone to the editable region", () => {
  expect(pianoChordNotes("Minor", 60, 16, 4, [], [0, 16], nextId)).toEqual([]);
  const notes = pianoChordNotes("Major", 60, 15, 4, [], [0, 16], nextId);
  expect(notes).toHaveLength(3);
  expect(notes.every((n) => n.length === 1 && n.recordedEnd === 16)).toBe(true);
});
