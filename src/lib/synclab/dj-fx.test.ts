import { describe, expect, it } from "vitest";
import { DJ_FX, beatSeconds, crushCurve, defaultDjFx, fxMix } from "./dj-fx";

describe("DJ effects", () => {
  it("offers six effects and starts switched off on the master", () => {
    expect(DJ_FX).toHaveLength(6);
    expect(defaultDjFx()).toMatchObject({ on: false, target: "M" });
  });
  it("times effects to the deck's tempo", () => {
    expect(beatSeconds(120, 1)).toBeCloseTo(0.5);
    expect(beatSeconds(128, 0.5)).toBeCloseTo(0.234375);
    expect(beatSeconds(0, 1)).toBeCloseTo(0.5); // no tempo detected yet
  });
  it("echo and reverb add to the music; gate and crush replace it", () => {
    expect(fxMix("echo", 0.5).dry).toBe(1);
    expect(fxMix("reverb", 0).wet).toBe(0);
    expect(fxMix("gate", 0.5)).toEqual({ dry: 0, wet: 1 });
    expect(fxMix("crush", 1)).toEqual({ dry: 0, wet: 1 });
  });
  it("crush gets coarser as it is turned up", () => {
    const stepsIn = (a: number) => new Set(crushCurve(a)).size;
    expect(stepsIn(1)).toBeLessThan(stepsIn(0.5));
    expect(stepsIn(0.5)).toBeLessThan(stepsIn(0));
  });
});
