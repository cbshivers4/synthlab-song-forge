import { describe, expect, it } from "vitest";
import {
  beatCuts,
  detectSampleKey,
  findBestSamples,
  heardBpm,
  keyShiftPercent,
  randomSamples,
  sampleKeyName,
  sampleOnsets,
  tempoMatchPercent,
} from "./sample-finder";

const hits = (levels: Record<number, number>, length = 4000) => {
  const pcm = new Float32Array(length);
  for (const [at, level] of Object.entries(levels))
    for (let i = Number(at); i < Number(at) + 40; i++) pcm[i] = level;
  return pcm;
};
const tones = (midis: number[], rate = 11025, seconds = 0.5) => {
  const pcm = new Float32Array(Math.floor(rate * seconds * midis.length));
  midis.forEach((midi, n) => {
    const f = 440 * 2 ** ((midi - 69) / 12);
    const from = Math.floor(n * rate * seconds);
    for (let i = 0; i < rate * seconds; i++)
      pcm[from + i] = 0.5 * Math.sin((2 * Math.PI * f * i) / rate);
  });
  return pcm;
};

describe("sample finder", () => {
  it("finds every hit inside the trim, with its strength", () => {
    const pcm = hits({ 500: 0.9, 1500: 0.3, 2500: 0.6, 3500: 0.2 });
    const all = sampleOnsets([pcm], 1000, 0, 1);
    expect(all.map((o) => o.at)).toEqual([0.125, 0.375, 0.625, 0.875]);
    expect(sampleOnsets([pcm], 1000, 0.3, 0.7).map((o) => o.at)).toEqual([0.375, 0.625]);
    expect(sampleOnsets([new Float32Array(4000)], 1000, 0, 1)).toEqual([]);
  });
  it("keeps the strongest hits, in time order", () => {
    const all = sampleOnsets([hits({ 500: 0.9, 1500: 0.3, 2500: 0.6, 3500: 0.2 })], 1000, 0, 1);
    expect(findBestSamples(all, 0, 1, 2)).toEqual([0.125, 0.625]);
    expect(findBestSamples(all, 0, 1, 16)).toHaveLength(4);
  });
  it("fills the pads with random spots that stay apart and inside the trim", () => {
    let seed = 7;
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const cuts = randomSamples([{ at: 0.3, strength: 1 }], 0.2, 0.8, 8, rng);
    expect(cuts).toHaveLength(8);
    expect(cuts).toContain(0.3);
    cuts.forEach((c, i) => {
      expect(c).toBeGreaterThanOrEqual(0.2);
      expect(c).toBeLessThan(0.8);
      if (i) expect(c - cuts[i - 1]!).toBeGreaterThanOrEqual(0.6 / 24 - 1e-9);
    });
  });
  it("cuts on beats and widens the step when there are more beats than pads", () => {
    // 8 s at 120 BPM = 16 beats
    expect(beatCuts(8, 0, 1, 120, 0)).toHaveLength(16);
    expect(beatCuts(8, 0, 1, 120, 0)[1]).toBeCloseTo(0.0625);
    // 32 beats: every second beat
    const wide = beatCuts(16, 0, 1, 120, 0.25);
    expect(wide).toHaveLength(16);
    expect(wide[0]).toBeCloseTo(0.25 / 16);
    expect(wide[1]! - wide[0]!).toBeCloseTo(1 / 16);
    // trim: first cut is the first beat at or after the trim start
    expect(beatCuts(8, 0.5, 1, 120, 0)[0]).toBeCloseTo(0.5);
    expect(beatCuts(8, 0, 1, 0, 0)).toEqual([]);
  });
  it("reads the key of a scale", () => {
    const cMajor = detectSampleKey(tones([60, 62, 64, 65, 67, 69, 71, 72, 67, 64, 60, 60]), 11025);
    expect(cMajor && sampleKeyName(cMajor.root, cMajor.minor)).toBe("C major");
    const aMinor = detectSampleKey(tones([57, 59, 60, 62, 64, 65, 67, 69, 64, 60, 57, 57]), 11025);
    expect(aMinor && sampleKeyName(aMinor.root, aMinor.minor)).toBe("A minor");
    expect(detectSampleKey(new Float32Array(20000), 11025)).toBeNull();
    expect(sampleKeyName(9, true, 3)).toBe("C minor");
    expect(sampleKeyName(0, false, -1)).toBe("B major");
  });
  it("matches the song tempo with pitch kept, leaving half and double time alone", () => {
    expect(tempoMatchPercent(90, 120)).toBeCloseTo(75);
    expect(tempoMatchPercent(130, 120)).toBeCloseTo(108.33, 1);
    expect(tempoMatchPercent(60, 120)).toBeCloseTo(100);
    expect(tempoMatchPercent(170, 85)).toBeCloseTo(100);
    expect(heardBpm(100, 12)).toBeCloseTo(200);
  });
  it("key shift lengthens the audio exactly as much as the tune speeds it up", () => {
    expect(keyShiftPercent(12)).toBeCloseTo(200);
    expect(keyShiftPercent(-12)).toBeCloseTo(50);
    expect(keyShiftPercent(0)).toBe(100);
  });
});
