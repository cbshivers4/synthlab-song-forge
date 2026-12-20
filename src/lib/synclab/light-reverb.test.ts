import { describe, expect, it } from "vitest";
import { LIGHT_REVERB_LOOPS, LIGHT_REVERB_SECONDS, loopFeedback } from "./light-reverb";

describe("phone listening reverb", () => {
  it("every echo loop loses level each time round, so the tail always dies away", () => {
    for (const seconds of LIGHT_REVERB_LOOPS) {
      const g = loopFeedback(seconds);
      expect(g).toBeGreaterThan(0.8);
      expect(g).toBeLessThan(1);
    }
  });
  it("each loop has fallen by 60 dB after the chosen tail length", () => {
    for (const seconds of LIGHT_REVERB_LOOPS) {
      const rounds = LIGHT_REVERB_SECONDS / seconds;
      expect(20 * Math.log10(Math.pow(loopFeedback(seconds), rounds))).toBeCloseTo(-60, 5);
    }
  });
  it("no two loops share a length, which would make the tail ring on one note", () => {
    expect(new Set(LIGHT_REVERB_LOOPS).size).toBe(LIGHT_REVERB_LOOPS.length);
  });
});
