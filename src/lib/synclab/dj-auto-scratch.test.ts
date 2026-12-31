import { describe, expect, it } from "vitest";
import {
  SCRATCH_KINDS,
  SCRATCH_MOVES,
  autoRoutine,
  faderOpen,
  handAt,
  renderScratch,
  resizeSlots,
  routineSeconds,
  type ScratchRoutine,
} from "./dj-auto-scratch";

const SR = 8000;
const ramp = Float32Array.from({ length: SR * 4 }, (_, i) => i / (SR * 4)); // value = position
const routine = (slots: ScratchRoutine["slots"], extra: Partial<ScratchRoutine> = {}) => ({
  slots,
  slotsPerBeat: 1,
  bpm: 120,
  speed: 1,
  start: 0,
  ...extra,
});

describe("automatic scratch DJ", () => {
  it("every scratch brings the record back to the cue and keeps hand times in order", () => {
    for (const k of SCRATCH_KINDS) {
      const pts = SCRATCH_MOVES[k].hand;
      expect(pts[0]).toEqual([0, 0]);
      for (let i = 1; i < pts.length; i++) expect(pts[i]![0]).toBeGreaterThan(pts[i - 1]![0]);
      if (k !== "play") expect(handAt(k, 1)).toBeCloseTo(0);
    }
  });

  it("the routine is as long as its slots at the chosen tempo", () => {
    const r = routine(["baby", "chirp", "rest", "play"]);
    const out = renderScratch([ramp], SR, r);
    expect(routineSeconds(r)).toBeCloseTo(2);
    expect(out.left.length).toBe(SR * 2);
  });

  it("a rest is silent and a closed fader mutes the sound", () => {
    const out = renderScratch([ramp], SR, routine(["rest", "transformer"], { start: 1 }));
    expect(Math.max(...out.left.subarray(0, SR / 2))).toBe(0);
    expect(faderOpen("transformer", 0.03)).toBe(true);
    expect(faderOpen("transformer", 0.1)).toBe(false);
    const slot = SR / 2;
    // late in a closed gate the sound has faded right down; in an open gate it is loud
    expect(Math.abs(out.left[slot + Math.round(slot * 0.12)]!)).toBeLessThan(0.01);
    expect(Math.abs(out.left[slot + Math.round(slot * 0.05)]!)).toBeGreaterThan(0.2);
  });

  it("Let it play reads the sample forward at the hand speed", () => {
    const out = renderScratch([ramp], SR, routine(["play"], { start: 1 }));
    // half a second at speed 1 moves half a second through the sample
    const mid = out.left[SR / 4]!;
    expect(mid).toBeCloseTo((1 + 0.25) / 4, 2);
  });

  it("a baby scratch goes forward then comes back", () => {
    const out = renderScratch([ramp], SR, routine(["baby"], { start: 1 }));
    const q = out.left[SR / 8]!,
      h = out.left[SR / 4]!,
      t = out.left[(SR * 3) / 8]!;
    expect(h).toBeGreaterThan(q);
    expect(t).toBeCloseTo(q, 3);
  });

  it("the Auto DJ is repeatable, starts with sound and ends by letting the sample play", () => {
    const a = autoRoutine("battle", 4, 2, 7);
    expect(a).toEqual(autoRoutine("battle", 4, 2, 7));
    expect(a).not.toEqual(autoRoutine("battle", 4, 2, 8));
    expect(a.length).toBe(32);
    expect(a[0]).not.toBe("rest");
    expect(a.at(-1)).toBe("play");
    expect(a.slice(0, 8)).toEqual(a.slice(16, 24)); // bar 3 answers bar 1
  });

  it("changing the length keeps the scratches already chosen", () => {
    expect(resizeSlots(["baby", "chirp"], 5)).toEqual(["baby", "chirp", "baby", "chirp", "baby"]);
    expect(resizeSlots(["baby", "chirp", "stab"], 2)).toEqual(["baby", "chirp"]);
  });
});
