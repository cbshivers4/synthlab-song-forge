import { describe, expect, it } from "vitest";
import { rulerBars } from "./ruler-length";

describe("desktop ruler extension", () => {
  it("continues a four-bar song through bar 220", () => {
    expect(rulerBars(4, false)).toBe(220);
  });
  it("does not shorten longer songs", () => {
    expect(rulerBars(240, false)).toBe(240);
  });
  it("leaves the phone ruler at the existing song length", () => {
    expect(rulerBars(4, true)).toBe(4);
  });
});
