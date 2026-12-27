import { describe, expect, it } from "vitest";
import {
  compClipPatch,
  compCovers,
  compClipSignature,
  compShift,
  renderVocalComp,
  splitCompSection,
  type CompSource,
} from "./vocal-comp";
import type { AudioClip } from "./types";
import { compInBackground } from "./vocal-comp-run";
const SR = 8000;
const source = (id: string, level: number, patch: Partial<CompSource> = {}): CompSource => ({
  id,
  channels: [new Float32Array(SR * 2).fill(level)],
  sampleRate: SR,
  rate: 1,
  reverse: false,
  gain: 1,
  shift: 0,
  ...patch,
});
const sections = [
  { start: 0, end: 1, takeId: "a" },
  { start: 1, end: 2, takeId: "b" },
];
const clip: AudioClip = {
  id: "clip",
  name: "Vocal",
  url: "original",
  peaks: [],
  start: 16,
  offset: 0.5,
  length: 2,
  duration: 4,
  speed: 2,
  pitch: 0,
  gain: 0.7,
  color: "#555",
};
describe("Vocal comping", () => {
  it("cancels a requested build without starting a worker", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      compInBackground([], [], SR, 2, 0.01, controller.signal, () => {}),
    ).rejects.toThrow("Comp cancelled");
  });
  it("allows source-frame rounding but rejects a genuinely shorter take", () => {
    const rounded = source("a", 0.2, { channels: [new Float32Array(SR * 2 - 1)] });
    expect(compCovers(rounded, { start: 0, end: 2 })).toBe(true);
    expect(compCovers(rounded, { start: 0, end: 2.01 })).toBe(false);
  });
  it("takes the selected phrases without changing clip length or the source arrays", () => {
    const a = source("a", 0.25),
      b = source("b", -0.5);
    const out = renderVocalComp([a, b], sections, SR, 2, 0.01)[0]!;
    expect(out.length).toBe(SR * 2);
    expect(out[SR / 2]).toBe(0.25);
    expect(out[SR * 1.5]).toBe(-0.5);
    expect(a.channels[0]![SR]).toBe(0.25);
    expect(b.channels[0]![SR]).toBe(-0.5);
  });
  it("crossfades abrupt joins without a discontinuity or added coherent level", () => {
    const out = renderVocalComp([source("a", 0.5), source("b", -0.5)], sections, SR, 2, 0.02)[0]!;
    expect(Math.abs(out[SR]! - out[SR - 1]!)).toBeLessThan(0.02);
    expect(Math.max(...out)).toBeLessThanOrEqual(0.5);
    const same = renderVocalComp([source("a", 0.5), source("b", 0.5)], sections, SR, 2, 0.02)[0]!;
    expect(same[SR]).toBeCloseTo(0.5);
  });
  it("preserves stereo and mirrors mono into the other side", () => {
    const a = source("a", 0.2),
      b = source("b", 0.3, {
        channels: [new Float32Array(SR * 2).fill(0.3), new Float32Array(SR * 2).fill(-0.3)],
      });
    const out = renderVocalComp([a, b], sections, SR, 2, 0.01);
    expect(out).toHaveLength(2);
    expect(out[1]![SR / 2]).toBeCloseTo(0.2);
    expect(out[0]![SR * 1.5]).toBeCloseTo(0.3);
    expect(out[1]![SR * 1.5]).toBeCloseTo(-0.3);
  });
  it("reduces an overloaded comp before WAV encoding, without clipping its waveform", () => {
    const loud = source("a", 0.75, { gain: 2 });
    const out = renderVocalComp([loud], [{ start: 0, end: 2, takeId: "a" }], SR, 2, 0.01)[0]!;
    expect(out[SR]).toBeCloseTo(1);
    expect(Math.max(...out)).toBeLessThanOrEqual(1);
  });
  it("keeps cropped take alignment, playback speed, reverse and gain", () => {
    const ramp = Float32Array.from({ length: SR * 4 }, (_, i) => i / (SR * 4));
    const take = source("a", 0, { channels: [ramp], rate: 2, reverse: true, gain: 0.5 });
    const out = renderVocalComp([take], [{ start: 0, end: 2, takeId: "a" }], SR, 2, 0.01)[0]!;
    expect(out[SR / 2]).toBeCloseTo(0.375, 3);
    expect(out[SR * 1.5]).toBeCloseTo(0.125, 3);
    expect(compShift(clip, { ...clip, start: 0 }, 0.125)).toBe(2);
    expect(compShift(clip, { ...clip, start: 24 }, 0.125)).toBe(-1);
  });
  it("rejects missing audio or uncovered sections instead of printing silent gaps", () => {
    expect(() => renderVocalComp([source("a", 0.1)], sections, SR, 2, 0.01)).toThrow();
    expect(() =>
      renderVocalComp(
        [source("a", 0.1, { shift: -0.5 })],
        [{ start: 0, end: 2, takeId: "a" }],
        SR,
        2,
        0.01,
      ),
    ).toThrow();
    expect(() =>
      renderVocalComp([source("a", 0.1)], [{ start: 0, end: 1.5, takeId: "a" }], SR, 2, 0.01),
    ).toThrow();
  });
  it("splits exactly and retains each section's chosen take", () => {
    const result = splitCompSection([{ start: 0, end: 2, takeId: "a" }], 0.75);
    expect(result).toEqual([
      { start: 0, end: 0.75, takeId: "a" },
      { start: 0.75, end: 2, takeId: "a" },
    ]);
    expect(splitCompSection(result, 0.001)).toBe(result);
    expect(splitCompSection(result, NaN)).toBe(result);
  });
  it("keeps all original takes, including eight prior alternatives, under a rendered comp", () => {
    const alts = Array.from({ length: 8 }, (_, i) => ({
      ...clip,
      id: `alt-${i}`,
      url: `take-${i}`,
    }));
    const original = { ...clip, alts };
    const imported = [{ ...clip, id: "imported", url: "imported" }];
    const patch = compClipPatch(original, "rendered", 1, [0.3], imported);
    expect(patch.alts).toHaveLength(10);
    expect(patch.alts?.map((c) => c.url)).toEqual([
      "original",
      ...alts.map((c) => c.url),
      "imported",
    ]);
    expect(patch.alts?.[0]?.speed).toBe(2);
    expect(patch.speed).toBe(1);
    expect(patch.gain).toBe(1);
    expect(patch.reverse).toBe(false);
    expect({ ...original, ...patch }.start).toBe(16);
    expect(original.alts).toBe(alts);
    expect({ ...original, ...patch }.color).toBe("#555");
  });
  it("rejects a stale render when take or clip settings change", () => {
    expect(compClipSignature({ ...clip, speed: 1 })).not.toBe(compClipSignature(clip));
    expect(compClipSignature({ ...clip, name: "renamed" })).toBe(compClipSignature(clip));
    expect(compClipSignature({ ...clip, alts: [{ ...clip, url: "other" }] })).not.toBe(
      compClipSignature(clip),
    );
  });
});
