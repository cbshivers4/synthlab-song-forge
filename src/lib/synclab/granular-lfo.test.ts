import { describe, expect, it } from "vitest";
import type { LfoParams } from "./types";
import { granularLfoDepth, granularLfos } from "./granular-lfo";

const lfo: LfoParams = { on: true, rate: 4, wave: "sine", amount: 0.5, destination: "pitch" };
class Param {
  value = 0;
  setTargetAtTime(value: number) {
    this.value = value;
  }
}
class Node {
  gain = new Param();
  frequency = new Param();
  type = "sine";
  targets: unknown[] = [];
  stopped = false;
  connect(target: unknown) {
    this.targets.push(target);
    return target;
  }
  disconnect(target?: unknown) {
    this.targets = target ? this.targets.filter((x) => x !== target) : [];
  }
  start() {}
  stop() {
    this.stopped = true;
  }
}

describe("Granular LFO sound routing", () => {
  it("disabled LFOs leave old sounds unmodulated", () => {
    expect(granularLfoDepth({ ...lfo, on: false })).toBe(0);
  });
  it("scales each destination in its audio parameter units", () => {
    expect(granularLfoDepth(lfo)).toBe(25);
    expect(granularLfoDepth({ ...lfo, destination: "filter" })).toBe(1000);
    expect(granularLfoDepth({ ...lfo, destination: "volume" })).toBe(0.2);
    expect(granularLfoDepth({ ...lfo, destination: "pan" })).toBe(0.5);
  });
  it("updates held modulation and rewires only its branch, then releases every oscillator", () => {
    const nodes: Node[] = [];
    const oscillators: Node[] = [];
    const ctx = {
      currentTime: 1,
      createGain: () => {
        const n = new Node();
        nodes.push(n);
        return n;
      },
      createOscillator: () => {
        const n = new Node();
        oscillators.push(n);
        return n;
      },
    } as unknown as BaseAudioContext;
    const filter = new Param() as unknown as AudioParam;
    const volume = new Param() as unknown as AudioParam;
    const bank = granularLfos(ctx, filter, volume, 0);
    bank.update([]);
    expect(oscillators).toHaveLength(0);
    bank.update([lfo]);
    const source = oscillators[0];
    const depth = nodes[2];
    if (!source || !depth) throw new Error("LFO branch not created");
    expect(source.frequency.value).toBe(4);
    expect(depth.gain.value).toBe(25);
    expect(depth.targets).toEqual([nodes[0]]);
    bank.update([{ ...lfo, rate: 7, wave: "square", destination: "filter" }]);
    expect(oscillators).toHaveLength(1);
    expect(source.frequency.value).toBe(7);
    expect(source.type).toBe("square");
    expect(depth.targets).toEqual([filter]);
    expect(depth.gain.value).toBe(1000);
    bank.update([{ ...lfo, on: false }]);
    expect(depth.gain.value).toBe(0);
    bank.dispose();
    expect(source.stopped).toBe(true);
    expect(source.targets).toEqual([]);
    expect(depth.targets).toEqual([]);
  });
});
