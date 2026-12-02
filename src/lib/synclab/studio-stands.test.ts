import { describe, expect, it } from "vitest";
import { isStandSynth, synthStands } from "./studio-stands";

describe("studio synth stands", () => {
  it("shows one empty stand when the song has no synth", () => {
    expect(synthStands([])).toEqual([[]]);
  });
  it("fills one stand from the lowest tier up", () => {
    expect(synthStands(["a"])).toEqual([["a"]]);
    expect(synthStands(["a", "b", "c"])).toEqual([["a", "b", "c"]]);
  });
  it("starts a new stand at its lowest tier with the 4th synth", () => {
    expect(synthStands(["a", "b", "c", "d"])).toEqual([["a", "b", "c"], ["d"]]);
    expect(synthStands(["a", "b", "c", "d", "e", "f", "g"])).toEqual([
      ["a", "b", "c"],
      ["d", "e", "f"],
      ["g"],
    ]);
  });
  it("only puts synths on the stand", () => {
    expect(isStandSynth({ kind: "instrument" })).toBe(true);
    expect(isStandSynth({ kind: "midi" })).toBe(true);
    expect(isStandSynth({ kind: "drum" })).toBe(false);
    expect(isStandSynth({ kind: "sampler" })).toBe(false);
    expect(isStandSynth({ kind: "audio" })).toBe(false);
  });
});
