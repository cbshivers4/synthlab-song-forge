import { describe, expect, it } from "vitest";
import { reelFlange, reelThreadSide } from "./reel-artwork";

describe("physical reel artwork", () => {
  it("threads the lower outside of both reels and remains tangent as tape winds", () => {
    for (const fill of [0, 0.25, 0.5, 0.75, 1]) {
      for (const right of [false, true]) {
        const { pack, guide, radius } = reelThreadSide(fill, right);
        const cx = right ? 456 : 144;
        expect(pack.y).toBeGreaterThan(138);
        expect(right ? pack.x > cx : pack.x < cx).toBe(true);
        expect(Math.hypot(pack.x - cx, pack.y - 138)).toBeCloseTo(radius);
        expect(Math.hypot(guide.x - (right ? 424 : 176), guide.y - 296)).toBeCloseTo(12);
        expect(
          (guide.x - pack.x) * (pack.x - cx) + (guide.y - pack.y) * (pack.y - 138),
        ).toBeCloseTo(0);
      }
    }
  });
  it("gives metal and moulded reels distinct openings", () => {
    expect(reelFlange("silver", 10).count).toBe(3);
    expect(reelFlange("black", 10).count).toBe(4);
    expect(reelFlange("smoke", 7).count).toBe(6);
    expect(reelFlange("smoke", 7).plastic).toBe(true);
  });
});
