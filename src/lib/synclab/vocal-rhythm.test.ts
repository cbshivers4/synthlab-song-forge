import { describe, expect, it } from "vitest";
import { fitVocalSlice, vocalSlots } from "./vocal-rhythm";
import { matchVocoder } from "./match-vocoder";
const sr = 8000;
const source = Float32Array.from(
  { length: sr },
  (_, i) => 0.6 * Math.sin((i * 2 * Math.PI * 220) / sr),
);
const line = [
  { step: 0, length: 2, pitch: 60, velocity: 0.8 },
  { step: 4, length: 2, pitch: 64, velocity: 0.8 },
  { step: 8, length: 4, pitch: 67, velocity: 0.8 },
];
const difference = (a: Float32Array, b: Float32Array) =>
  a.reduce((sum, x, i) => sum + Math.abs(x - b[i]!), 0) / a.length;
describe("on-beat words", () => {
  it("uses melody attacks and keeps every part of the phrase in order", () => {
    const slots = vocalSlots(source, sr, line, 16, "move your body");
    expect(slots.map((s) => s.step)).toEqual([0, 4, 8]);
    expect(slots.map((s) => s.length)).toEqual([2, 2, 4]);
    expect(slots[0]!.from).toBe(0);
    expect(slots[2]!.to).toBe(1);
    expect(slots[0]!.to).toBe(slots[1]!.from);
    expect(slots[1]!.to).toBe(slots[2]!.from);
  });
  it("fits all words into fewer notes without discarding the final words", () => {
    const slots = vocalSlots(source, sr, line.slice(0, 2), 6, "move your body all night");
    expect(slots).toHaveLength(2);
    expect(slots[1]!.to).toBe(1);
    expect(slots[1]!.length).toBe(2);
  });
  it("caps slots at the loop and ignores invalid and duplicate attacks", () => {
    const slots = vocalSlots(source, sr, [...line, line[0]!, { ...line[0]!, step: 16 }], 10);
    expect(slots.map((s) => s.step)).toEqual([0, 4, 8]);
    expect(slots[2]!.length).toBe(2);
  });
  it("stretches and compresses to exact rhythmic duration without silence", () => {
    for (const length of [2000, 16000]) {
      const out = fitVocalSlice(source, length);
      expect(out).toHaveLength(length);
      expect(out.every(Number.isFinite)).toBe(true);
      expect(Math.max(...out.map(Math.abs))).toBeGreaterThan(0.2);
    }
  });
  it("does not make a vocal with no melody", () =>
    expect(vocalSlots(source, sr, [], 16)).toEqual([]));
});
describe("Melody Match vocoder", () => {
  it("has no carrier leak without a voice", () => {
    const out = matchVocoder(new Float32Array(sr), sr, 220);
    expect(out.every((x) => x === 0)).toBe(true);
  });
  it("changes sound with pitch and character while preserving duration", () => {
    const a = matchVocoder(source, sr, 110),
      b = matchVocoder(source, sr, 220),
      c = matchVocoder(source, sr, 110, 12);
    expect(a).toHaveLength(source.length);
    expect(a.every(Number.isFinite)).toBe(true);
    expect(difference(a, b)).toBeGreaterThan(0.01);
    expect(difference(a, c)).toBeGreaterThan(0.01);
  });
  it("mix zero preserves the voice, halfway blends the voice and vocoder", () => {
    expect(matchVocoder(source, sr, 110, 0, 0)).toEqual(source);
    const wet = matchVocoder(source, sr, 110),
      half = matchVocoder(source, sr, 110, 0, 0.5);
    expect(half[300]).toBeCloseTo((wet[300]! + source[300]!) / 2, 6);
  });
});
