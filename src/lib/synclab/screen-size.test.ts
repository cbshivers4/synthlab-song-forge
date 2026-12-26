import { describe, expect, it } from "vitest";
import { clampScreenSize } from "./screen-size";
describe("desktop screen size", () => {
  it("keeps screen size in the usable 75–150 percent range", () => {
    expect(clampScreenSize(40)).toBe(75);
    expect(clampScreenSize(200)).toBe(150);
    expect(clampScreenSize(85)).toBe(85);
  });
  it("uses five percent steps and a safe default", () => {
    expect(clampScreenSize(103)).toBe(105);
    expect(clampScreenSize(NaN)).toBe(100);
  });
});
