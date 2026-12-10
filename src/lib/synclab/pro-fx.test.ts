import { describe, expect, it } from "vitest";
import {
  PRO_KINDS,
  PRO_PARAMS,
  PRO_RECIPES,
  PRO_SECTIONS,
  biquadDb,
  compCurve,
  preqDb,
  saturate,
  tapeHeadTimes,
  tapeTop,
  vintageFilterDb,
} from "./pro-fx";

const getter = (kind: (typeof PRO_KINDS)[number], over: Record<string, number> = {}) => {
  const map = new Map(PRO_PARAMS[kind]().map((p) => [p.id, p.value]));
  for (const [k, v] of Object.entries(over)) map.set(k, v);
  return (id: string) => map.get(id) ?? 0;
};

describe("Precision Equalizer", () => {
  it("is flat with every band at zero", () => {
    for (const f of [40, 200, 1000, 5000, 15000])
      expect(Math.abs(preqDb(getter("preq"), f))).toBeLessThan(0.5);
  });
  it("a band lifts its own frequency by the dialled amount and leaves far ones alone", () => {
    const g = getter("preq", { b2gain: 9, b2freq: 1000, b2q: 2 });
    expect(preqDb(g, 1000)).toBeCloseTo(9, 1);
    expect(Math.abs(preqDb(g, 100))).toBeLessThan(0.5);
  });
  it("the steeper low cut removes more below the cut", () => {
    const gentle = preqDb(getter("preq", { lowcut: 200 }), 50);
    const steep = preqDb(getter("preq", { lowcut: 200, lcslope: 1 }), 50);
    expect(gentle).toBeCloseTo(-24, 0);
    expect(steep).toBeCloseTo(-48, 0);
  });
  it("shelves reach their full amount", () => {
    expect(biquadDb("lowshelf", 200, 6, 1, 20)).toBeCloseTo(6, 0);
    expect(biquadDb("highshelf", 4000, -8, 1, 20000)).toBeCloseTo(-8, 0);
  });
});

describe("Multiband Saturator", () => {
  it("no drive leaves the sound untouched", () => {
    for (const s of [0, 1, 2, 3]) expect(saturate(s, 0, 0.6)).toBeCloseTo(0.6, 6);
  });
  it("every style bends a loud sample differently", () => {
    const out = [0, 1, 2, 3].flatMap((s) => [saturate(s, 18, 0.7), saturate(s, 18, -0.7)]);
    const pairs = [0, 1, 2, 3].map(
      (s) => `${out[s * 2]!.toFixed(3)}|${out[s * 2 + 1]!.toFixed(3)}`,
    );
    expect(new Set(pairs).size).toBe(4);
  });
  it("drive is level-compensated, never louder than full scale", () => {
    for (const s of [0, 1, 2, 3])
      for (const d of [6, 18, 30]) expect(Math.abs(saturate(s, d, 1))).toBeLessThanOrEqual(1);
  });
});

describe("Vintage Tape Delay", () => {
  it("heads sit at one, two and three times the repeat rate", () => {
    expect(tapeHeadTimes(200, 0, 120)).toEqual([0.2, 0.4, 0.6000000000000001]);
  });
  it("time modes follow the song tempo", () => {
    // 1/8 at 120 BPM is a quarter of a second.
    expect(tapeHeadTimes(999, 3, 120)[0]).toBeCloseTo(0.25, 6);
    expect(tapeHeadTimes(999, 4, 120)[0]).toBeCloseTo(0.375, 6);
  });
  it("older tape is darker", () => {
    expect(tapeTop(1)).toBeLessThan(tapeTop(0) / 3);
  });
});

describe("Vintage Filter", () => {
  it("Low 24 falls twice as fast as Low 12", () => {
    const at = (model: number) =>
      vintageFilterDb(getter("vintagefilter", { model, cutoff: 500, resonance: 0 }), 4000);
    expect(at(0)).toBeLessThan(at(1) - 25);
  });
  it("resonance raises a peak at the cutoff", () => {
    const at = (resonance: number) =>
      vintageFilterDb(getter("vintagefilter", { cutoff: 1000, resonance }), 1000);
    expect(at(1)).toBeGreaterThan(at(0) + 20);
  });
  it("High 24 removes the bass instead", () => {
    const g = getter("vintagefilter", { model: 3, cutoff: 1000, resonance: 0 });
    expect(vintageFilterDb(g, 100)).toBeLessThan(-60);
    expect(Math.abs(vintageFilterDb(g, 8000))).toBeLessThan(1);
  });
});

it("compressor curve: 4:1 above the threshold, untouched below", () => {
  expect(compCurve(-40, -20, 4, 0)).toBe(-40);
  expect(compCurve(0, -20, 4, 0)).toBe(-15);
});

describe("factory settings", () => {
  it("every preset stays inside its controls and every section names real controls", () => {
    for (const kind of PRO_KINDS) {
      const params = new Map(PRO_PARAMS[kind]().map((p) => [p.id, p]));
      expect(PRO_RECIPES[kind]).toHaveLength(14);
      for (const [name, values] of PRO_RECIPES[kind])
        for (const [id, v] of Object.entries(values)) {
          const p = params.get(id);
          expect(p, `${kind} ${name} ${id}`).toBeDefined();
          expect(v).toBeGreaterThanOrEqual(p!.min);
          expect(v).toBeLessThanOrEqual(p!.max);
        }
      const sectioned = PRO_SECTIONS[kind].flatMap(([, ids]) => ids);
      expect([...sectioned].sort()).toEqual([...params.keys()].sort());
    }
  });
});
