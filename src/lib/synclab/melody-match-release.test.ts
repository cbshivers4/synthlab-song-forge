import { describe, expect, it } from "vitest";
import {
  sampleReleaseSeconds,
  completePhraseSteps,
  cleanWordControls,
  VOICE_DEFAULTS,
} from "./melody-match-render";

describe("vocal sample release", () => {
  it("follows the release knob for a long sample", () => {
    expect(sampleReleaseSeconds(3, 0.5)).toBe(0.5);
    expect(sampleReleaseSeconds(3, 1.5)).toBe(1.5);
  });
  it("keeps the fade inside a short repeat", () => {
    expect(sampleReleaseSeconds(0.1, 2)).toBeCloseTo(0.092);
  });
  it("preserves the original fade when release is omitted", () => {
    expect(sampleReleaseSeconds(1)).toBe(0.008);
  });
});

describe("complete vocal verses", () => {
  it("gives a six-second verse enough whole cycles at 120 BPM", () => {
    expect(completePhraseSteps(6, 120, 16)).toBe(64);
  });
  it("keeps a short phrase in its original cycle", () => {
    expect(completePhraseSteps(1, 120, 16)).toBe(16);
  });
  it("keeps the final word beyond the old loop boundary", () => {
    const seconds = 4.5;
    expect(completePhraseSteps(seconds, 120, 16) * 0.125).toBeGreaterThan(seconds);
  });
});

describe("typed words only", () => {
  it("removes the singer's added breath and wobble while keeping chosen tone", () => {
    expect(cleanWordControls({ ...VOICE_DEFAULTS, bright: 0.7, pitch: 2 })).toEqual({
      ...VOICE_DEFAULTS,
      bright: 0.7,
      pitch: 2,
      breath: 0,
      vibrato: 0,
    });
  });
});
