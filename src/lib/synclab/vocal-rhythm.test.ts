import { describe, expect, it } from "vitest";
import { fitVocalSlice, vocalSlots, wordFit, WORD_MIN_SHARE } from "./vocal-rhythm";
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
  it("gives each word the time until the next word starts", () => {
    const slots = vocalSlots(source, sr, line, 16, "move your body");
    expect(slots.map((s) => s.room)).toEqual([4, 4, 8]);
  });
  it("leaves a word that fits exactly as spoken (no stretching, no chopping)", () => {
    expect(wordFit(3000, 4000, sr)).toEqual({ fit: 3000, heard: 3000 });
  });
  it("only tightens a long word a little and lets the rest fade under the next word", () => {
    const { fit, heard } = wordFit(10000, 2000, sr);
    expect(fit).toBe(10000 * WORD_MIN_SHARE);
    expect(heard).toBeGreaterThan(2000);
    expect(heard).toBeLessThanOrEqual(2000 + 0.08 * sr);
    // A word slightly too long still ends where the next one begins.
    expect(wordFit(2400, 2000, sr)).toEqual({ fit: 2000, heard: 2000 });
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
