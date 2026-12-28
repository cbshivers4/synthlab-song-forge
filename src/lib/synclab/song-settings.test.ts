import { describe, expect, it } from "vitest";
import { sameSongSettings } from "./song-settings";
import type { Transport } from "./types";

const base = {
  playing: false,
  recording: false,
  bpm: 120,
  swing: 0,
  step: 0,
  metronome: false,
  countIn: false,
  loop: true,
  bars: 4,
} as Transport;

describe("sameSongSettings", () => {
  it("treats Play, Pause and the moving position as no change", () => {
    expect(sameSongSettings(base, { ...base, playing: true, paused: false, step: 37 })).toBe(true);
  });

  it("sees tempo, length, loop, grid and recording changes", () => {
    expect(sameSongSettings(base, { ...base, bpm: 121 })).toBe(false);
    expect(sameSongSettings(base, { ...base, bars: 8 })).toBe(false);
    expect(sameSongSettings(base, { ...base, loop: false })).toBe(false);
    expect(sameSongSettings(base, { ...base, loopEnd: 32 })).toBe(false);
    expect(sameSongSettings(base, { ...base, snap: 2 })).toBe(false);
    expect(sameSongSettings(base, { ...base, recording: true })).toBe(false);
    expect(sameSongSettings(base, { ...base, countInLeft: 2 })).toBe(false);
  });
});
