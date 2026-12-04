import { describe, expect, it } from "vitest";
import { loopNotesInWindow } from "./loop-window";

const notes = [{ step: 0 }, { step: 4 }, { step: 15.5 }];

describe("loopNotesInWindow", () => {
  it("returns only the notes that start inside the slice", () => {
    expect(loopNotesInWindow(notes, 16, 3, 5).map((n) => n.at)).toEqual([4]);
    expect(loopNotesInWindow(notes, 16, 5, 15)).toEqual([]);
  });
  it("includes the start of the slice and excludes its end, so no note plays twice", () => {
    expect(loopNotesInWindow(notes, 16, 4, 6).map((n) => n.at)).toEqual([4]);
    expect(loopNotesInWindow(notes, 16, 2, 4)).toEqual([]);
  });
  it("wraps around the loop point", () => {
    expect(loopNotesInWindow(notes, 16, 15, 21).map((n) => n.at)).toEqual([15.5, 16, 20]);
  });
  it("plays every pass when the slice is longer than the loop", () => {
    expect(loopNotesInWindow([{ step: 1 }], 4, 0, 12).map((n) => n.at)).toEqual([1, 5, 9]);
  });
  it("ignores notes outside the loop and empty slices", () => {
    expect(loopNotesInWindow([{ step: 20 }, { step: -1 }], 16, 0, 64)).toEqual([]);
    expect(loopNotesInWindow(notes, 16, 4, 4)).toEqual([]);
  });
});
