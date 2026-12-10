import { describe, expect, it } from "vitest";
import {
  createCompressorCore,
  createLimiterCore,
  dynamicsWorkletSource,
  truePeak,
} from "./dynamics-core";

const SR = 48000;
const run = (core: ReturnType<typeof createCompressorCore>, x: Float32Array) => {
  const out = new Float32Array(x.length);
  for (let i = 0; i + 128 <= x.length; i += 128) {
    const o = [new Float32Array(128), new Float32Array(128)];
    core.process([x.subarray(i, i + 128), x.subarray(i, i + 128)], o);
    out.set(o[0]!, i);
  }
  return out;
};
const sine = (hz: number, amp: number, secs: number, phase = 0) =>
  Float32Array.from(
    { length: Math.floor((SR * secs) / 128) * 128 },
    (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR + phase),
  );
const peak = (x: Float32Array, from = 0) => {
  let p = 0;
  for (let i = from; i < x.length; i++) p = Math.max(p, Math.abs(x[i]!));
  return p;
};
const dB = (x: number) => 20 * Math.log10(x);

describe("Studio Compressor", () => {
  it("leaves sound under the threshold alone", () => {
    const out = run(createCompressorCore(SR, { threshold: -10, knee: 0 }), sine(1000, 0.1, 0.5));
    expect(dB(peak(out, SR / 4))).toBeCloseTo(-20, 1);
  });
  it("turns loud sound down by the ratio", () => {
    // 0 dB in, threshold -20, 4:1 -> 15 dB of reduction once settled.
    const core = createCompressorCore(SR, { threshold: -20, ratio: 4, knee: 0, attack: 1 });
    const out = run(core, sine(1000, 1, 1));
    expect(dB(peak(out, SR / 2))).toBeCloseTo(-15, 0);
    expect(core.reading()[0]).toBeCloseTo(15, 0);
  });
  it("a slower attack lets more of the hit through", () => {
    const hit = (attack: number) =>
      peak(run(createCompressorCore(SR, { threshold: -30, ratio: 10, attack }), sine(200, 1, 0.2)));
    expect(hit(80)).toBeGreaterThan(hit(0.1) * 1.5);
  });
  it("the detector filter stops bass from triggering it", () => {
    const gr = (schp: number) => {
      const core = createCompressorCore(SR, { threshold: -20, ratio: 4, schp });
      run(core, sine(50, 1, 0.5));
      return core.reading()[0]!;
    };
    expect(gr(20)).toBeGreaterThan(gr(400) + 6);
  });
  it("mix blends the untouched sound back in and auto gain makes up level", () => {
    const x = sine(1000, 1, 0.6);
    const wet = peak(run(createCompressorCore(SR, { threshold: -20, ratio: 4 }), x), SR / 3);
    const half = peak(
      run(createCompressorCore(SR, { threshold: -20, ratio: 4, mix: 0.5 }), x),
      SR / 3,
    );
    const auto = peak(
      run(createCompressorCore(SR, { threshold: -20, ratio: 4, auto: 1 }), x),
      SR / 3,
    );
    expect(half).toBeGreaterThan(wet * 2);
    expect(auto).toBeGreaterThan(wet * 2);
  });
  it("each character reacts differently to the same hit", () => {
    const x = sine(120, 0.9, 0.3);
    const outs = [0, 1, 2, 3].map((character) =>
      run(createCompressorCore(SR, { threshold: -24, ratio: 6, character }), x),
    );
    for (let a = 0; a < 4; a++)
      for (let b = a + 1; b < 4; b++) {
        let d = 0;
        for (let i = 0; i < x.length; i++) d += Math.abs(outs[a]![i]! - outs[b]![i]!);
        expect(d / x.length).toBeGreaterThan(0.002);
      }
  });
});

describe("True Peak Limiter", () => {
  it("keeps peaks between samples under the ceiling", () => {
    // A tone near a quarter of the sample rate at 45 degrees: its samples read 3 dB under the real peak.
    const x = sine(SR / 4, 1.4, 0.5, Math.PI / 4);
    const out = run(createLimiterCore(SR, { ceiling: -1, gain: 6 }), x);
    const tp = truePeak(out.subarray(SR / 10));
    expect(dB(tp)).toBeLessThanOrEqual(-0.9);
    expect(dB(tp)).toBeGreaterThan(-2.5);
  });
  it("catches a sudden hit without ever going over", () => {
    const x = new Float32Array(SR / 2 - ((SR / 2) % 128));
    for (let i = 5000; i < x.length; i++) x[i] = 2 * Math.sin((2 * Math.PI * 997 * i) / SR);
    const out = run(createLimiterCore(SR, { ceiling: -3, lookahead: 3 }), x);
    expect(dB(truePeak(out))).toBeLessThanOrEqual(-2.9);
  });
  it("does nothing to sound already under the ceiling", () => {
    const x = sine(440, 0.25, 0.3);
    const core = createLimiterCore(SR, { ceiling: -1 });
    const out = run(core, x);
    const d = core.latency();
    for (let i = 4000; i < 4100; i++) expect(out[i + d]).toBeCloseTo(x[i]!, 5);
    expect(core.reading()[0]).toBe(0);
  });
  it("input gain makes the result louder, not higher", () => {
    const x = sine(300, 0.5, 0.5);
    const rms = (g: number) => {
      const o = run(createLimiterCore(SR, { ceiling: -1, gain: g }), x);
      let s = 0;
      for (let i = SR / 4; i < o.length; i++) s += o[i]! ** 2;
      return [Math.sqrt(s / (o.length - SR / 4)), truePeak(o.subarray(SR / 4))];
    };
    const [quiet] = rms(0);
    const [loud, tp] = rms(18);
    expect(loud!).toBeGreaterThan(quiet! * 1.5);
    expect(dB(tp!)).toBeLessThanOrEqual(-0.9);
  });
});

it("the worklet source is valid script built from both cores", () => {
  const src = dynamicsWorkletSource();
  const names: string[] = [];
  new Function("AudioWorkletProcessor", "registerProcessor", "sampleRate", src)(
    class {},
    (n: string) => names.push(n),
    SR,
  );
  expect(names).toHaveLength(2);
});
