import { describe, expect, it } from "vitest";
import {
  MODULE_DEFS,
  MODULAR_PRESETS,
  newModule,
  normalizeModular,
  type ModuleType,
} from "./modular";
import {
  crushCurve,
  euclidPattern,
  functionPoints,
  PRO_TYPES,
  quantizeSemitone,
  WAVETABLES,
} from "./modular-pro";

const added: ModuleType[] = [
  "sub",
  "formant",
  "phaser",
  "compressor",
  "stereo",
  "attenuverter",
  "seq",
  "chaos",
  "follower",
  "macro",
  "comb",
  ...PRO_TYPES,
];
describe("expanded modular devices", () => {
  it.each(added)("creates and retains %s controls in saved patches", (type) => {
    const module = newModule(type);
    for (const param of MODULE_DEFS[type].params) expect(module.params[param.id]).toBe(param.def);
    expect(MODULE_DEFS[type].outputs[0]?.id).toBe("out");
    const patch = { version: 2, modules: [module], cables: [] };
    expect(normalizeModular(JSON.parse(JSON.stringify(patch)))).toEqual(patch);
  });
  it("keeps all demo cables connected to declared real ports", () => {
    for (const preset of MODULAR_PRESETS)
      for (const cable of preset.modular.cables) {
        const from = preset.modular.modules.find((m) => m.id === cable.from.module);
        const to = preset.modular.modules.find((m) => m.id === cable.to.module);
        expect(from).toBeDefined();
        expect(to).toBeDefined();
        if (!from || !to) throw new Error("Missing module");
        expect(MODULE_DEFS[from.type].outputs.some((p) => p.id === cable.from.port)).toBe(true);
        expect(MODULE_DEFS[to.type].inputs.some((p) => p.id === cable.to.port)).toBe(true);
      }
  });
  it.each(Object.keys(MODULE_DEFS) as ModuleType[])(
    "gives %s multiple functional parameters without losing edits",
    (type) => {
      const def = MODULE_DEFS[type];
      expect(def.params.length).toBeGreaterThanOrEqual(2);
      expect(new Set(def.params.map((p) => p.id)).size).toBe(def.params.length);
      const module = newModule(type);
      const param = def.params.find((p) => !p.options);
      if (!param) throw new Error("Missing adjustable parameter");
      module.params[param.id] = param.max ?? 1;
      const patch = normalizeModular(
        JSON.parse(JSON.stringify({ version: 2, modules: [module], cables: [] })),
      );
      expect(patch.modules[0]?.params[param.id]).toBe(param.max ?? 1);
    },
  );
});
describe("advanced modular racks", () => {
  it("adds 40 advanced racks with unique names", () => {
    const advanced = MODULAR_PRESETS.filter((p) =>
      /Seq |Chaos |Comb |Follower |Macro |Ring |Gate /.test(p.name),
    );
    expect(advanced).toHaveLength(40);
    expect(new Set(MODULAR_PRESETS.map((p) => p.name)).size).toBe(MODULAR_PRESETS.length);
  });
  it("gives every advanced rack its own patch", () => {
    const racks = MODULAR_PRESETS.map((p) =>
      JSON.stringify(p.modular.modules.map((m) => [m.type, m.params])),
    );
    expect(new Set(racks).size).toBe(racks.length);
  });
  it("sequencer steps are in semitones so a x1 cable into VCO PITCH plays them in tune", () => {
    expect(MODULE_DEFS.vco.inputs.find((i) => i.id === "pitch")?.scale).toBe(1200);
    const seq = MODULAR_PRESETS.find(
      (p) => p.name === "Modular Tech Seq Bass Detroit",
    )!.modular.modules.find((m) => m.type === "seq")!;
    expect([seq.params["s1"], seq.params["s3"], seq.params["s8"]]).toEqual([0, 12, 10]);
  });
});

describe("advanced modular devices", () => {
  it("adds twelve more devices, each with its own rack", () => {
    expect(PRO_TYPES).toHaveLength(12);
    for (const type of PRO_TYPES)
      expect(
        MODULAR_PRESETS.some((p) => p.modular.modules.some((m) => m.type === type)),
        type,
      ).toBe(true);
  });
  it("spreads Euclidean pulses evenly and rotates them", () => {
    const on = (p: boolean[]) => p.map((x) => (x ? "x" : ".")).join("");
    expect(on(euclidPattern(8, 3))).toBe("x..x..x.");
    expect(on(euclidPattern(8, 3, 1))).toBe(".x..x..x");
    expect(euclidPattern(16, 5).filter(Boolean)).toHaveLength(5);
    expect(euclidPattern(4, 9).filter(Boolean)).toHaveLength(4);
  });
  it("snaps free pitches onto the chosen scale", () => {
    expect(quantizeSemitone(1.4, "Major")).toBe(2);
    expect(quantizeSemitone(3.6, "Minor")).toBe(3);
    expect(quantizeSemitone(-1.2, "Pentatonic")).toBe(-2);
    expect(quantizeSemitone(13, "Octaves")).toBe(12);
    expect(quantizeSemitone(6.2, "Major", 2)).toBe(6); // D major has F#
  });
  it("leaves only 2^bits levels in the bit crusher", () => {
    expect(new Set(crushCurve(2)).size).toBe(5);
    expect(new Set(crushCurve(3)).size).toBe(9);
  });
  it("cycles the function generator for the whole note and holds while a key is down", () => {
    const cycle = functionPoints(0.1, 0.1, "cycle", 0, 1, 1);
    expect(cycle.filter(([, v]) => v === 1).length).toBe(5);
    expect(functionPoints(0.1, 0.1, "once", 0, 1, 1)).toHaveLength(3);
    const hold = functionPoints(0.1, 0.2, "hold", 0, 1, 2);
    expect(hold.at(-1)?.[0]).toBeCloseTo(1.2);
    expect(hold.at(-1)?.[1]).toBe(0);
  });
  it("gives every wavetable frame a different spectrum", () => {
    const frames = Object.values(WAVETABLES).map((h) => h.map((x) => x.toFixed(3)).join());
    expect(new Set(frames).size).toBe(frames.length);
  });
});
