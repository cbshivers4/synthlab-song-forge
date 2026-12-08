import { describe, expect, it } from "vitest";
import {
  DEFAULT_LPG,
  FOLD_RANGE,
  foldDrive,
  lpgFrequency,
  masterLevel,
  masterTune,
  wavefold,
  wavefoldCurve,
} from "./voice-shape";
import { wakePatch } from "./synth-wake";
import { defaultPatch } from "./presets";

describe("wavefolder", () => {
  it("folds the wave back once it passes full level", () => {
    expect(wavefold(1)).toBeCloseTo(1);
    expect(wavefold(2)).toBeCloseTo(0);
    expect(wavefold(3)).toBeCloseTo(-1);
  });
  it("drives harder as FOLD goes up and stays inside the curve", () => {
    expect(foldDrive(1)).toBeGreaterThan(foldDrive(0));
    expect(foldDrive(1) * FOLD_RANGE).toBe(8);
    const curve = wavefoldCurve();
    expect(curve[(curve.length - 1) / 2]).toBeCloseTo(0);
    expect(Math.max(...Array.from(curve))).toBeLessThanOrEqual(1);
  });
});

describe("lowpass gate", () => {
  it("is open at TONE for a loud note and darker as the note fades", () => {
    expect(lpgFrequency(DEFAULT_LPG, 1)).toBeCloseTo(DEFAULT_LPG.tone);
    expect(lpgFrequency(DEFAULT_LPG, 0.5)).toBeLessThan(DEFAULT_LPG.tone);
    expect(lpgFrequency(DEFAULT_LPG, 0)).toBeLessThan(lpgFrequency(DEFAULT_LPG, 0.5));
  });
  it("does nothing with AMOUNT at zero", () => {
    expect(lpgFrequency({ ...DEFAULT_LPG, amount: 0 }, 0)).toBeCloseTo(DEFAULT_LPG.tone);
  });
});

describe("master", () => {
  it("defaults to full volume and no detune for older sounds", () => {
    expect(masterLevel({})).toBe(1);
    expect(masterTune({})).toBe(0);
    expect(masterLevel({ master: { level: 9, tune: 500 } })).toBe(1.5);
    expect(masterTune({ master: { level: 1, tune: 500 } })).toBe(100);
  });
});

describe("turning a knob of a switched-off section", () => {
  const patch = defaultPatch("Init Saw");
  it("switches the wavefolder and lowpass gate on", () => {
    expect(
      wakePatch(patch, { wavefolder: { on: false, amount: 0.9, mix: 1 } }).wavefolder?.on,
    ).toBe(true);
    expect(wakePatch(patch, { lpg: { ...DEFAULT_LPG, amount: 0.2 } }).lpg?.on).toBe(true);
  });
  it("leaves them off when the switch itself is turned off", () => {
    const on = { ...patch, wavefolder: { on: true, amount: 0.4, mix: 1 } };
    expect(wakePatch(on, { wavefolder: { on: false, amount: 0.4, mix: 1 } }).wavefolder?.on).toBe(
      false,
    );
  });
});
