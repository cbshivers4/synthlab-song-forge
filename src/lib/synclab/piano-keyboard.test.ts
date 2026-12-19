import { expect, it } from "vitest";
import { PIANO_PITCHES, pianoPitchScroll } from "./piano-keyboard";

it("keeps bass and treble in one complete descending MIDI keyboard", () => {
  expect(PIANO_PITCHES).toHaveLength(128);
  expect(PIANO_PITCHES[0]).toBe(127);
  expect(PIANO_PITCHES[127]).toBe(0);
  expect(PIANO_PITCHES[127 - 36]).toBe(36);
  expect(PIANO_PITCHES[127 - 84]).toBe(84);
});

it("centres bass and treble without changing their pitches", () => {
  expect(pianoPitchScroll(36, 24, 8)).toBe(2088);
  expect(pianoPitchScroll(84, 24, 8)).toBe(936);
  expect(pianoPitchScroll(127, 24, 8)).toBe(0);
});
