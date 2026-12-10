import { describe, expect, it } from "vitest";
import {
  AMBIENCE_LINES,
  AMBIENCE_PARAMS,
  AMBIENCE_RECIPES,
  ambienceFeedback,
  buildAmbienceFx,
} from "./ambience-fx";
import type { PluginInstance } from "./types";

describe("Ambience room processor", () => {
  it("uses nonresonant damping and edits every control without rebuilding the graph", () => {
    const filters: { type: string; Q: { value: number } }[] = [];
    const callbacks = new Map<string, (value: number, time: number) => void>();
    let nodes = 0;
    const param = () => ({
      value: 0,
      setTargetAtTime(value: number) {
        this.value = value;
      },
    });
    const node = () => {
      nodes++;
      return {
        connect() {},
        gain: param(),
        frequency: param(),
        delayTime: param(),
        Q: param(),
        type: "",
      };
    };
    const ctx = {
      sampleRate: 48000,
      createGain: node,
      createDelay: node,
      createChannelSplitter: node,
      createChannelMerger: node,
      createBiquadFilter: () => {
        const f = node();
        filters.push(f);
        return f;
      },
    } as unknown as BaseAudioContext;
    buildAmbienceFx(ctx, { kind: "ambience" } as PluginInstance, {
      val: (_id, fallback) => fallback,
      live: (id, fn) => {
        callbacks.set(id, fn);
      },
    });
    expect(filters.filter((f) => f.type === "lowpass")).toHaveLength(8);
    for (const f of filters.filter((f) => f.type === "lowpass")) expect(f.Q.value).toBe(-6);
    const built = nodes;
    for (const p of AMBIENCE_PARAMS()) {
      const callback = callbacks.get(p.id);
      if (!callback) throw new Error(`Missing live control ${p.id}`);
      callback(p.max, 0.3);
    }
    expect(nodes).toBe(built);
  });
  it("decays 60 dB over the chosen time at every room size", () => {
    for (const delay of AMBIENCE_LINES)
      for (const size of [0.3, 1, 2])
        for (const decay of [0.12, 0.8, 4]) {
          const time = delay * size;
          const feedback = ambienceFeedback(time, decay);
          expect(feedback).toBeGreaterThan(0);
          expect(feedback).toBeLessThan(1);
          expect(Math.pow(feedback, decay / time)).toBeCloseTo(0.001, 10);
        }
  });
  it("offers fourteen valid, distinct room recipes", () => {
    const params = AMBIENCE_PARAMS();
    expect(AMBIENCE_RECIPES).toHaveLength(14);
    const signatures = new Set<string>();
    for (const [, recipe] of AMBIENCE_RECIPES) {
      for (const [id, value] of Object.entries(recipe)) {
        const param = params.find((p) => p.id === id);
        if (!param) throw new Error(`Unknown control ${id}`);
        expect(value).toBeGreaterThanOrEqual(param.min);
        expect(value).toBeLessThanOrEqual(param.max);
      }
      signatures.add(JSON.stringify(params.map((p) => recipe[p.id] ?? p.value)));
    }
    expect(signatures.size).toBe(14);
  });
});
