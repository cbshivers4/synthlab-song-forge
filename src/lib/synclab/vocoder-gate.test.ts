import { describe, expect, it } from "vitest";
import { vocoderGateCurve, vocoderGateOpening } from "./vocoder-gate";

const PRE = 16;
const level = (peakDb: number) => Math.pow(10, peakDb / 20) * (2 / Math.PI) * PRE;

describe("vocoder noise gate", () => {
  it("stays shut for background noise below the threshold", () => {
    expect(vocoderGateOpening(level(-60), -48, PRE)).toBe(0);
    expect(vocoderGateOpening(level(-48.1), -48, PRE)).toBe(0);
    expect(vocoderGateOpening(0, -48, PRE)).toBe(0);
  });
  it("is fully open for a voice 6 dB or more above the threshold", () => {
    expect(vocoderGateOpening(level(-41.9), -48, PRE)).toBe(1);
    expect(vocoderGateOpening(level(-12), -48, PRE)).toBe(1);
  });
  it("opens gradually in between and never passes anything when off is not chosen", () => {
    const mid = vocoderGateOpening(level(-45), -48, PRE);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
  it("turned all the way down, the gate is off and everything passes", () => {
    expect(vocoderGateOpening(0, -80, PRE)).toBe(1);
  });
  it("the curve is silent at zero input and resolves a -48 dB threshold", () => {
    const curve = vocoderGateCurve(-48, PRE);
    const mid = (curve.length - 1) / 2;
    expect(curve[mid]).toBe(0);
    const at = (x: number) => curve[Math.round(mid + x * mid)]!;
    expect(at(level(-55))).toBe(0);
    expect(at(level(-40))).toBe(1);
  });
});
