import { describe, expect, it } from "vitest";
import { undoSelection, undoTransport } from "./undo-in-place";

describe("Undo and Redo never stop or rewind the song", () => {
  const saved = { bpm: 120, bars: 8, playing: false, recording: false, paused: false, step: 0 };
  it("keeps a playing song playing from where it is, with the restored tempo", () => {
    const next = undoTransport(saved, { playing: true, recording: false, step: 37 });
    expect(next.playing).toBe(true);
    expect(next.step).toBe(37);
    expect(next.bpm).toBe(120);
    expect(next.bars).toBe(8);
  });
  it("leaves a stopped song stopped at its position", () => {
    const next = undoTransport(
      { ...saved, playing: true, step: 12 },
      { playing: false, recording: false, paused: true, step: 20 },
    );
    expect(next.playing).toBe(false);
    expect(next.paused).toBe(true);
    expect(next.step).toBe(20);
  });
  it("keeps the selected channel when it still exists, else falls back to the first", () => {
    expect(undoSelection("b", ["a", "b"])).toBe("b");
    expect(undoSelection("gone", ["a", "b"])).toBe("a");
    expect(undoSelection(null, [])).toBe(null);
  });
});
