import { describe, expect, it } from "vitest";
import { fitPeak, renderRateFor, resampleSinc } from "./export-finish";
import { MASTER_DEFAULTS, brickwall, truePeak } from "./mastering";
import { quantize16 } from "./export-formats";

const sine = (freq: number, rate: number, seconds: number, amp = 0.5) => {
  const l = new Float32Array(Math.round(rate * seconds));
  for (let i = 0; i < l.length; i++) l[i] = amp * Math.sin((2 * Math.PI * freq * i) / rate);
  return { left: l, right: new Float32Array(l), sampleRate: rate };
};
/** Level of one frequency in dB (0 dB = a full-scale sine), ignoring the edges. */
const level = (x: Float32Array, freq: number, rate: number) => {
  let re = 0;
  let im = 0;
  let wsum = 0;
  const a = Math.floor(x.length * 0.1);
  const b = Math.floor(x.length * 0.9);
  for (let i = a; i < b; i++) {
    const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * (i - a)) / (b - a));
    re += (x[i] ?? 0) * w * Math.cos((2 * Math.PI * freq * i) / rate);
    im += (x[i] ?? 0) * w * Math.sin((2 * Math.PI * freq * i) / rate);
    wsum += w;
  }
  return 20 * Math.log10((2 * Math.hypot(re, im)) / wsum + 1e-12);
};

describe("export sample-rate conversion", () => {
  it("keeps the top end: 18 kHz survives 48 → 44.1 kHz within 0.1 dB", async () => {
    const out = await resampleSinc(sine(18000, 48000, 0.5), 44100);
    expect(out.sampleRate).toBe(44100);
    expect(out.left.length).toBe(22050);
    expect(level(out.left, 18000, 44100)).toBeCloseTo(20 * Math.log10(0.5), 1);
  });
  it("removes what the new rate cannot hold instead of folding it back as a false tone", async () => {
    // 23 kHz cannot exist at 44.1 kHz; a poor converter turns it into a 21.1 kHz whistle
    const out = await resampleSinc(sine(23000, 48000, 0.5), 44100);
    expect(level(out.left, 21100, 44100)).toBeLessThan(-80);
  });
  it("leaves audio at the same rate untouched", async () => {
    const cap = sine(440, 44100, 0.1);
    expect(await resampleSinc(cap, 44100)).toBe(cap);
  });
});

describe("export render rate", () => {
  it("renders at the studio's own rate so samples are never re-pitched on the way in", () => {
    expect(renderRateFor(48000, 44100)).toBe(48000);
    expect(renderRateFor(44100, 48000)).toBe(44100);
    expect(renderRateFor(48000, 48000)).toBe(48000);
  });
  it("renders double-rate files at twice the studio rate", () => {
    expect(renderRateFor(48000, 96000)).toBe(96000);
    expect(renderRateFor(44100, 96000)).toBe(88200);
  });
});

describe("export level", () => {
  it("turns a mix that would clip down instead of chopping its peaks", () => {
    const hot = sine(1000, 44100, 0.2, 1.8);
    const { audio, gainDb } = fitPeak(hot, { lift: false });
    expect(gainDb).toBeLessThan(0);
    expect(20 * Math.log10(truePeak(audio))).toBeCloseTo(-1, 1);
  });
  it("leaves a quiet mix alone unless asked to lift it", () => {
    const quiet = sine(1000, 44100, 0.2, 0.1);
    expect(fitPeak(quiet, { lift: false }).audio).toBe(quiet);
    const lifted = fitPeak(quiet, { lift: true });
    expect(20 * Math.log10(truePeak(lifted.audio))).toBeCloseTo(-1, 1);
  });
});

describe("mastering limiter", () => {
  it("holds the ceiling between samples too, without stepping the level", () => {
    const hot = sine(11025 / 2 + 3, 44100, 0.5, 1.4);
    const stats = { minGain: 1 };
    const out = brickwall(hot, 0.891, 2, 60, stats);
    expect(truePeak(out)).toBeLessThanOrEqual(0.9);
    // the level glides: no jump between neighbouring samples larger than the signal itself makes
    let worst = 0;
    for (let i = 1; i < out.left.length; i++)
      worst = Math.max(worst, Math.abs((out.left[i] ?? 0) - (out.left[i - 1] ?? 0)));
    let source = 0;
    for (let i = 1; i < hot.left.length; i++)
      source = Math.max(source, Math.abs((hot.left[i] ?? 0) - (hot.left[i - 1] ?? 0)));
    expect(worst).toBeLessThanOrEqual(source);
  });
  it("adds almost no distortion to a bass note pushed 4 dB over", () => {
    const rate = 44100;
    const out = brickwall(
      sine(55, rate, 1, 1.4),
      0.891,
      MASTER_DEFAULTS.limLookahead,
      MASTER_DEFAULTS.limRelease,
    );
    const third = level(out.left, 165, rate) - level(out.left, 55, rate);
    expect(third).toBeLessThan(-60);
  });
});

describe("16-bit files", () => {
  it("keeps a sound quieter than one step audible as itself, not as buzz", () => {
    // a 1 kHz tone at half a 16-bit step: plain rounding turns it into silence or a square wave
    const rate = 44100;
    const tone = sine(1000, rate, 1, 0.5 / 32768).left;
    const ints = quantize16(tone, 7);
    const back = Float32Array.from(ints, (v) => v / 32768);
    expect(level(back, 1000, rate)).toBeCloseTo(20 * Math.log10(0.5 / 32768), 0);
    expect(level(back, 3000, rate)).toBeLessThan(level(back, 1000, rate) - 10);
  });
  it("never wraps a full-level sample", () => {
    const ints = quantize16(Float32Array.from([1, -1, 0.99999]), 1);
    expect(Math.max(...ints)).toBeLessThanOrEqual(32767);
    expect(Math.min(...ints)).toBeGreaterThanOrEqual(-32768);
  });
});
