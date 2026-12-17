import { describe, expect, it } from "vitest";
import type { PluginInstance } from "./types";
import {
  SIX_EFFECTS,
  SIX_EFFECT_NAMES,
  SIX_PARAMS,
  SIX_RECIPES,
  SIX_SLOTS,
  buildSixFx,
  crushLevels,
  highPassHz,
  lowPassHz,
  nextCycle,
} from "./six-fx";
import { studioChoice } from "./studio-fx";
import { BUILT_IN_PLUGINS } from "./plugins";

/** Just enough of an audio context to build every signal path. */
function fakeContext() {
  const param = () => ({ value: 0, setTargetAtTime() {} });
  const node = () => {
    const n: Record<string, unknown> = {
      gain: param(),
      frequency: param(),
      detune: param(),
      Q: param(),
      delayTime: param(),
      pan: param(),
      connect: (to: unknown) => to,
      start() {},
      stop() {},
      setPeriodicWave() {},
    };
    return n;
  };
  return {
    currentTime: 0,
    sampleRate: 8000,
    createGain: node,
    createDelay: node,
    createBiquadFilter: node,
    createOscillator: node,
    createWaveShaper: node,
    createConvolver: node,
    createStereoPanner: node,
    createChannelSplitter: node,
    createChannelMerger: node,
    createPeriodicWave: () => ({}),
    createBuffer: (ch: number, len: number, sr: number) => {
      const data = Array.from({ length: ch }, () => new Float32Array(len));
      return { length: len, sampleRate: sr, getChannelData: (i: number) => data[i]! };
    },
  } as unknown as BaseAudioContext;
}

describe("Six FX", () => {
  it("is in the effect list with six slots, each with an effect menu and an amount", () => {
    expect(BUILT_IN_PLUGINS.some((d) => d.kind === "sixfx" && d.name === "Six FX")).toBe(true);
    const ids = SIX_PARAMS().map((p) => p.id);
    for (let i = 1; i <= SIX_SLOTS; i++)
      expect(ids).toEqual(expect.arrayContaining([`fx${i}`, `amt${i}`]));
    expect(SIX_EFFECTS.length).toBeGreaterThanOrEqual(30);
    expect(new Set(SIX_EFFECT_NAMES).size).toBe(SIX_EFFECTS.length);
    expect(studioChoice("sixfx", "fx3", 0)).toBe("Off");
    expect(studioChoice("sixfx", "fx1", SIX_EFFECT_NAMES.indexOf("Dub Echo"))).toBe("Dub Echo");
  });
  it("builds every effect in every slot and moves Amount, Mix and Output without rebuilding", () => {
    for (let choice = 0; choice < SIX_EFFECTS.length; choice++) {
      const live = new Map<string, (v: number, t: number) => void>();
      let rebuilt = 0;
      buildSixFx(fakeContext(), { kind: "sixfx" } as PluginInstance, {
        val: (id, fallback) => (id.startsWith("fx") ? choice : fallback),
        live: (id, fn) => void live.set(id, fn),
        rebuild: () => rebuilt++,
        clock: () => ({ bpm: 128, step: 3, time: 0 }),
      });
      for (let i = 1; i <= SIX_SLOTS; i++) {
        // the effect choice has no live setter on purpose: changing it rebuilds the chain
        expect(live.has(`fx${i}`)).toBe(false);
        live.get(`amt${i}`)!(1, 0.1);
        live.get(`amt${i}`)!(0, 0.2);
      }
      live.get("mix")!(0.5, 0.1);
      live.get("output")!(-6, 0.1);
      expect(rebuilt).toBe(0);
    }
  });
  it("amount curves cover the useful range and leave the sound alone at zero", () => {
    expect(lowPassHz(0)).toBe(20000);
    expect(lowPassHz(1)).toBeCloseTo(200);
    expect(highPassHz(0)).toBe(20);
    expect(highPassHz(1)).toBeCloseTo(4000);
    expect(crushLevels(0)).toBe(256);
    expect(crushLevels(1)).toBe(3);
  });
  it("song-locked effects start on the next grid line", () => {
    // 120 BPM: a 16th is 0.125 s. At step 3, the next beat (4 steps) is one step away.
    expect(nextCycle({ bpm: 120, step: 3, time: 10 }, 4, 10)).toBeCloseTo(10.125);
    expect(nextCycle({ bpm: 120, step: 4, time: 10 }, 4, 10)).toBeCloseTo(10);
    // a stale clock (song stopped a while ago) still lands on the grid, in the future
    const when = nextCycle({ bpm: 120, step: 0, time: 0 }, 4, 7.3);
    expect(when).toBeGreaterThanOrEqual(7.3);
    expect((when / 0.5) % 1).toBeCloseTo(0);
  });
  it("offers fourteen valid, different presets", () => {
    expect(SIX_RECIPES).toHaveLength(14);
    const params = new Map(SIX_PARAMS().map((p) => [p.id, p]));
    const seen = new Set<string>();
    for (const [name, values] of SIX_RECIPES) {
      for (const [id, value] of Object.entries(values)) {
        const prm = params.get(id);
        expect(prm, `${name}: ${id}`).toBeDefined();
        expect(value).toBeGreaterThanOrEqual(prm!.min);
        expect(value).toBeLessThanOrEqual(prm!.max);
      }
      seen.add(JSON.stringify(values));
    }
    expect(seen.size).toBe(14);
  });
});
