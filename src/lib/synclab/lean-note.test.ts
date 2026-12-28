import { describe, expect, it } from "vitest";
import { leanSequencedNote } from "./lean-note";

describe("leanSequencedNote", () => {
  it("builds short song notes without their silent parts", () => {
    expect(leanSequencedNote(0.125, false)).toBe(true);
    expect(leanSequencedNote(2, false)).toBe(true);
  });

  it("keeps every part on held keys and long notes so live edits are heard", () => {
    expect(leanSequencedNote(0.125, true)).toBe(false);
    expect(leanSequencedNote(8, false)).toBe(false);
  });
});
