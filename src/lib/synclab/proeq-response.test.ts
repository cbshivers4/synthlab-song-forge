import { describe, expect, it } from "vitest";
import { proEqCurveDb, readProEqBands } from "./proeq-response";

const getter = (values: Record<string, number>) => (id: string) => values[id];

describe("Pro EQ response", () => {
  it("is flat when no band is switched on", () => {
    const bands = readProEqBands(getter({ b1gain: 12, b1freq: 100 }));
    expect(proEqCurveDb(bands, 100)).toBe(0);
  });

  it("shows the full boost of an enabled bell at its own frequency", () => {
    const bands = readProEqBands(getter({ b3on: 1, b3type: 2, b3freq: 1000, b3gain: 9, b3q: 1 }));
    expect(proEqCurveDb(bands, 1000)).toBeCloseTo(9, 5);
    expect(Math.abs(proEqCurveDb(bands, 20))).toBeLessThan(1);
  });
});
