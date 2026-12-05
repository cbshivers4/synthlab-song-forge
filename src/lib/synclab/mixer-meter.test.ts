import { describe, expect, it } from "vitest";
import {
  dbColor,
  LEVEL_RED,
  mixerDbToFraction,
  mixerFractionToDb,
  mixerSegmentDb,
} from "./level-colors";
import { sameMixerLevels, type MixerLevels } from "./mixer-levels";

describe("mixer meter state", () => {
  const levels: MixerLevels = {
    tracks: { kick: 0.5 },
    buses: { drums: 0.4 },
    vcas: { A: 0.3 },
    aux: { reverb: 0.2 },
    master: 0.6,
  };

  it("keeps state identity when silent or unchanged readings repeat", () => {
    const silent: MixerLevels = { tracks: {}, buses: {}, vcas: {}, aux: {}, master: 0 };
    expect(sameMixerLevels(silent, { ...silent })).toBe(true);
    expect(sameMixerLevels(levels, structuredClone(levels))).toBe(true);
  });

  it("publishes actual changes and newly added channels", () => {
    expect(sameMixerLevels(levels, { ...levels, master: 0.7 })).toBe(false);
    expect(sameMixerLevels(levels, { ...levels, tracks: { ...levels.tracks, vocals: 0 } })).toBe(
      false,
    );
  });
});

describe("real mixer overload scale", () => {
  it("lights red segments at unity and at the clip threshold", () => {
    for (const peak of [0.985, 1]) {
      const lit = Math.round(mixerDbToFraction(20 * Math.log10(peak)) * 32);
      expect(dbColor(mixerSegmentDb(lit - 1))).toBe(LEVEL_RED);
    }
  });
  it("agrees with its printed 0 dB position and keeps quiet audio below red", () => {
    expect(mixerFractionToDb(mixerDbToFraction(0))).toBeCloseTo(0);
    expect(dbColor(mixerSegmentDb(Math.round(mixerDbToFraction(-12) * 32) - 1))).not.toBe(
      LEVEL_RED,
    );
  });
});
