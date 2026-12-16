import { describe, expect, it } from "vitest";
import { clampDjGain, DJ_GAIN_MAX, djGainFromControl, djGainLabel } from "./dj";

describe("DJ deck gain", () => {
  it("boosts beyond a fully open unity volume fader", () => {
    const sample = 0.1;
    const fullFader = 1 ** 2;
    expect(sample * clampDjGain(DJ_GAIN_MAX) * fullFader).toBeCloseTo(0.4);
    expect(clampDjGain(DJ_GAIN_MAX)).toBeGreaterThan(fullFader);
    expect(djGainLabel(DJ_GAIN_MAX)).toBe("12.0 dB");
  });

  it("keeps unity gain unchanged and zero silent", () => {
    expect(clampDjGain(1)).toBe(1);
    expect(djGainLabel(1)).toBe("0.0 dB");
    expect(clampDjGain(0)).toBe(0);
    expect(djGainLabel(0)).toBe("−∞ dB");
  });

  it("gives controller knobs the same boost range", () => {
    expect(djGainFromControl(0)).toBe(0);
    expect(djGainFromControl(0.25)).toBe(1);
    expect(djGainFromControl(1)).toBe(DJ_GAIN_MAX);
  });

  it("bounds unsafe values without changing valid saved gains", () => {
    expect(clampDjGain(-1)).toBe(0);
    expect(clampDjGain(20)).toBe(DJ_GAIN_MAX);
    expect(clampDjGain(Number.NaN)).toBe(1);
    expect(clampDjGain(2)).toBe(2);
  });
});
