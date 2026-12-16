import { describe, expect, it } from "vitest";
import { sampleReleaseSeconds } from "./melody-match-render";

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
