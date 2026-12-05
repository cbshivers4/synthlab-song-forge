import { describe, expect, it, vi } from "vitest";
import { SyncLabEngine } from "./audio-engine";

function analyser() {
  return {
    fftSize: 8,
    frequencyBinCount: 4,
    getFloatTimeDomainData: vi.fn((data: Float32Array) => data.fill(0.25)),
    getFloatFrequencyData: vi.fn((data: Float32Array) => data.fill(-30)),
  } as unknown as AnalyserNode;
}

describe("scope analyser buffers", () => {
  it("reuses the same wave and spectrum arrays on repeated 20 fps reads", () => {
    const engine = new SyncLabEngine();
    const scope = analyser();
    const eq = analyser();
    (Reflect.get(engine, "pluginScopes") as Map<string, AnalyserNode>).set("effect", scope);
    (Reflect.get(engine, "eqAnalysers") as Map<string, AnalyserNode>).set("eq", eq);

    const wave = engine.getScopeWave("effect");
    const spectrum = engine.getScopeSpectrum("effect");
    const eqSpectrum = engine.getEqSpectrum("eq");
    expect(engine.getScopeWave("effect")).toBe(wave);
    expect(engine.getScopeSpectrum("effect")).toBe(spectrum);
    expect(engine.getEqSpectrum("eq")).toBe(eqSpectrum);
    expect(wave).toHaveLength(8);
    expect(spectrum).toHaveLength(4);
    expect(eqSpectrum).toHaveLength(4);
  });
});
