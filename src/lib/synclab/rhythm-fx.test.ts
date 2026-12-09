import { describe, expect, it } from "vitest";
import {
  RHYTHM_PARAMS,
  RHYTHM_RECIPES,
  cassetteTop,
  fillStepCycle,
  replicatorHolds,
  replicatorKeep,
  songPhase,
} from "./rhythm-fx";

describe("Replicator", () => {
  it("repeats only inside its Start/Length window", () => {
    // Start 13, 4 long = the last quarter of the interval.
    expect(replicatorHolds(0.5, 13, 4)).toBe(false);
    expect(replicatorHolds(0.74, 13, 4)).toBe(false);
    expect(replicatorHolds(0.76, 13, 4)).toBe(true);
    expect(replicatorHolds(0.99, 13, 4)).toBe(true);
  });
  it("wraps a window that runs past the end of the interval", () => {
    expect(replicatorHolds(0.95, 15, 4)).toBe(true);
    expect(replicatorHolds(0.05, 15, 4)).toBe(true);
    expect(replicatorHolds(0.2, 15, 4)).toBe(false);
  });
  it("Decay 0 keeps every repeat at full level and Decay 1 fades them", () => {
    expect(replicatorKeep(0)).toBe(1);
    expect(replicatorKeep(1)).toBeCloseTo(0.4);
  });
});

describe("song-synced patterns", () => {
  it("sit at the song's own position in the cycle", () => {
    // 120 BPM: a 16th lasts 0.125 s. Step 4 at t=10 → one second later is step 12 of 16.
    const clock = { bpm: 120, step: 4, time: 10 };
    expect(songPhase(clock, 10, 16)).toBeCloseTo(0.25);
    expect(songPhase(clock, 11, 16)).toBeCloseTo(0.75);
    expect(songPhase(clock, 11.5, 16)).toBeCloseTo(0);
  });
});

describe("Filterstep", () => {
  it("writes each step's height across its share of the cycle", () => {
    const out = new Float32Array(400);
    fillStepCycle(out, [1, 0, 0.5, 0.25], 4, 0);
    expect(out[10]).toBeCloseTo(0.5);
    expect(out[110]).toBeCloseTo(-0.5);
    expect(out[210]).toBeCloseTo(0);
    expect(out[310]).toBeCloseTo(-0.25);
  });
  it("swing makes the off-beat step start late", () => {
    const out = new Float32Array(400);
    fillStepCycle(out, [1, 0, 1, 0], 4, 0.6);
    expect(out[110]).toBeCloseTo(0.5); // still the first step
    expect(out[140]).toBeCloseTo(-0.5);
  });
  it("Right Offset shifts the pattern by whole steps", () => {
    const out = new Float32Array(400);
    fillStepCycle(out, [1, 0, 0.5, 0.25], 4, 0, 1);
    expect(out[10]).toBeCloseTo(-0.5);
  });
});

describe("Tape Cassette", () => {
  it("metal tape reaches higher than normal tape, and saturation dulls the top", () => {
    expect(cassetteTop(2, 20000, 0)).toBeGreaterThan(cassetteTop(0, 20000, 0));
    expect(cassetteTop(0, 20000, 1)).toBeLessThan(cassetteTop(0, 20000, 0));
    expect(cassetteTop(2, 3000, 0)).toBe(3000);
  });
});

describe("factory presets", () => {
  it("only set controls the device has, inside their range", () => {
    for (const kind of ["replicator", "tapecassette", "filterstep"] as const) {
      const params = new Map(RHYTHM_PARAMS[kind]().map((q) => [q.id, q]));
      expect(RHYTHM_RECIPES[kind]).toHaveLength(14);
      for (const [name, values] of RHYTHM_RECIPES[kind])
        for (const [id, v] of Object.entries(values)) {
          const q = params.get(id);
          expect(q, `${kind} ${name} ${id}`).toBeDefined();
          expect(v).toBeGreaterThanOrEqual(q!.min);
          expect(v).toBeLessThanOrEqual(q!.max);
        }
    }
  });
});
