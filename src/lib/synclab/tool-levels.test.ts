import { describe, expect, it } from "vitest";
import {
  DRUM_KIT_VOLUME,
  MASTER_SAFE_PEAK,
  NORMAL_VOLUME,
  PART_PEAK,
  clipStartVolume,
  masterTurnDown,
  matchSynthVolume,
  samplePeak,
} from "./tool-levels";
import { DRUMMER_CHANNEL_VOLUME } from "./live-channel-check";

describe("tool starting levels", () => {
  it("puts a full-scale voice at the headroom peak instead of the clip light", () => {
    const fader = clipStartVolume(1);
    expect(fader).toBeCloseTo(PART_PEAK, 2);
    expect(fader * 1).toBeLessThan(0.5);
  });
  it("never turns a quiet recording up past the normal fader", () => {
    expect(clipStartVolume(0.1)).toBe(NORMAL_VOLUME);
    expect(clipStartVolume(0)).toBe(NORMAL_VOLUME);
  });
  it("reads the loudest sample of either side", () => {
    expect(samplePeak([0.1, -0.6], [0.3, 0.2])).toBeCloseTo(0.6);
  });
  it("starts every tool part below the normal fader, loud stabs lowest", () => {
    for (const part of ["bass", "lead", "chords", "answer", "arp", "stabs"])
      expect(matchSynthVolume(part)).toBeLessThan(NORMAL_VOLUME);
    expect(matchSynthVolume("stabs")).toBeLessThan(matchSynthVolume("chords"));
    expect(DRUM_KIT_VOLUME).toBeLessThan(0.5);
    expect(DRUMMER_CHANNEL_VOLUME).toBeLessThan(0.5);
  });
  it("turns a clipping master down to the safe peak and leaves a safe one alone", () => {
    expect(masterTurnDown(1, 2) * 2).toBeCloseTo(MASTER_SAFE_PEAK);
    expect(masterTurnDown(0.8, 0.5)).toBe(0.8);
  });
});
