import { describe, expect, it } from "vitest";
import { acidConnection, acidModelPatch, acidRange } from "./acid-models";
import { defaultPatch } from "./presets";

describe("Acid Bass classic models", () => {
  it("SH-101 setup mixes saw, pulse and an octave-down sub through one mono voice", () => {
    const p = acidModelPatch(defaultPatch(), "sh101");
    expect(p.oscillators.map((o) => o.wave)).toEqual(["sawtooth", "pulse", "square"]);
    expect(p.oscillators.map((o) => o.octave)).toEqual([0, 0, -1]);
    expect(p.voiceMode).toBe("mono");
    expect(p.unison.voices).toBe(1);
    expect(p.filter2?.on).toBe(false);
  });
  it("MS-20 setup has two oscillators and resonant high/low-pass stages", () => {
    const p = acidModelPatch(defaultPatch(), "ms20");
    expect(p.oscillators).toHaveLength(2);
    expect(p.filterType).toBe("lowpass");
    expect(p.filter2).toMatchObject({ on: true, type: "highpass", routing: "series" });
    expect(acidModelPatch(p, "ms20", 1).oscillators[1]?.ring).toBe(true);
  });
  it("range changes keep the sub at its relative octave", () => {
    expect(acidRange(acidModelPatch(defaultPatch(), "sh101", 2), -1).map((o) => o.octave)).toEqual([
      -1, -1, -3,
    ]);
  });
  it("model changes preserve the original patch, performance macros and Touch settings", () => {
    const base = defaultPatch();
    base.master = { level: 0.7, tune: 12 };
    base.macros = [0.3, 0.2, 0.1, 0];
    base.acidTone = { accent: 0.7 };
    const before = structuredClone(base);
    const p = acidModelPatch(base, "ms20");
    expect(base).toEqual(before);
    expect(p.master).toEqual(base.master);
    expect(p.macros).toEqual(base.macros);
    expect(p.acidTone?.accent).toBe(0);
    expect(JSON.parse(JSON.stringify(p))).toEqual(p);
  });
  it("each model offers four different voice recipes", () => {
    for (const model of ["sh101", "ms20"] as const) {
      const sounds = Array.from({ length: 4 }, (_, n) => acidModelPatch(defaultPatch(), model, n));
      expect(new Set(sounds.map((p) => JSON.stringify({ ...p, name: "" }))).size).toBe(4);
    }
  });
  it("patch connections replace just their own source/destination and can be removed", () => {
    const p = defaultPatch();
    const own = {
      id: "user",
      on: true,
      source: "macro1" as const,
      dest: "cutoff" as const,
      amount: 0.2,
    };
    p.modMatrix = [own];
    p.modMatrix = acidConnection(p, "modEnv", "cutoff2", 0.4);
    p.modMatrix = acidConnection(p, "modEnv", "cutoff2", -0.5);
    expect(p.modMatrix).toHaveLength(2);
    expect(p.modMatrix[0]).toEqual(own);
    expect(p.modMatrix[1]?.amount).toBe(-0.5);
    expect(acidConnection(p, "modEnv", "cutoff2", 0)[1]?.on).toBe(false);
  });
});
