import { describe, expect, it } from "vitest";
import { BUILT_IN_PLUGINS, instantiate } from "./plugins";
import { buildStudioFx } from "./studio-fx";
import { ambienceDensity, ambienceFeed, ambienceFeedback, ambienceMix } from "./ambience-fx";
import { resonatorGain } from "./engine-dsp";

/** A stand-in audio context: every node accepts any call and remembers what was set on it. */
function fakeContext() {
  const filters: { type: string }[] = [];
  const param = () => ({
    value: 0,
    setTargetAtTime(v: number) {
      this.value = v;
    },
    setValueAtTime(v: number) {
      this.value = v;
    },
    linearRampToValueAtTime(v: number) {
      this.value = v;
    },
    cancelScheduledValues() {},
  });
  const node = () => {
    const store: Record<string, unknown> = { type: "" };
    return new Proxy(store, {
      get(target, key: string) {
        if (!(key in target))
          target[key] = ["connect", "disconnect", "start", "stop", "setPeriodicWave"].includes(key)
            ? () => undefined
            : param();
        return target[key];
      },
    }) as unknown as { type: string };
  };
  const ctx = new Proxy({ sampleRate: 48000, currentTime: 0 } as Record<string, unknown>, {
    get(target, key: string) {
      if (key in target) return target[key];
      if (key === "createBiquadFilter")
        return () => {
          const f = node();
          filters.push(f);
          return f;
        };
      if (key === "createBuffer")
        return (channels: number, length: number) => {
          const data = Array.from({ length: channels }, () => new Float32Array(length));
          return { length, getChannelData: (i: number) => data[i]! };
        };
      if (key.startsWith("create")) return () => node();
      return undefined;
    },
  }) as unknown as BaseAudioContext;
  return { ctx, filters };
}

describe("knob moves on a running effect", () => {
  it("Auto Filter switches filter type from the knob's new value, not the one it was built with", () => {
    const { ctx, filters } = fakeContext();
    const plugin = instantiate(BUILT_IN_PLUGINS.find((d) => d.kind === "autofilter")!);
    const callbacks = new Map<string, (v: number, t: number) => void>();
    buildStudioFx(ctx, plugin, {
      // The engine only ever reads the plugin as it was when the effect was built.
      val: (id, fallback) => plugin.params.find((p) => p.id === id)?.value ?? fallback,
      live: (id, fn) => callbacks.set(id, fn),
    });
    const highpass = () => filters.filter((f) => f.type === "highpass").length;
    const before = highpass();
    callbacks.get("mode")!(2, 0);
    // Both stereo filters follow the knob.
    expect(highpass()).toBe(before + 2);
  });
});

describe("controls that were too quiet to hear", () => {
  it("Ambience drives its room hard enough to be heard and eases back on long decays", () => {
    const short = ambienceFeed(ambienceFeedback(0.04, 0.3));
    const long = ambienceFeed(ambienceFeedback(0.04, 4));
    expect(short).toBeGreaterThan(0.6);
    expect(long).toBeLessThan(short);
    expect(long).toBeGreaterThan(0.3);
  });
  it("Ambience Mix keeps the dry sound up while the room comes in", () => {
    expect(ambienceMix(0)).toEqual({ dry: 1, wet: 0 });
    const third = ambienceMix(0.3);
    expect(third.wet).toBeGreaterThan(0.4);
    expect(third.dry).toBeGreaterThan(0.85);
    expect(ambienceMix(1).wet).toBeCloseTo(1, 6);
  });
  it("Ambience Diffusion silences half the lines at zero and keeps all eight at full", () => {
    const at = (d: number) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ambienceDensity(i, d));
    expect(at(0).filter((g) => g === 0)).toHaveLength(4);
    expect(at(1).every((g) => g === 1)).toBe(true);
  });
  it("Resonator Damping takes more than 20 dB off the top band at full", () => {
    const open = resonatorGain(100, 0, 3, 4);
    const damped = resonatorGain(100, 1, 3, 4);
    expect(20 * Math.log10(damped / open)).toBeLessThan(-20);
    expect(resonatorGain(100, 1, 0, 4)).toBeCloseTo(resonatorGain(100, 0, 0, 4), 9);
  });
});
