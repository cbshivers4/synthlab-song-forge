import { describe, expect, it } from "vitest";
import { SYNTH_PRESETS, applyPreset, defaultPatch } from "./presets";
import { CHARACTERS, CHARACTER_SETS, applyCharacters } from "./preset-character";
import { PRESET_CHARACTER } from "./preset-character-table";
import { EFFECT_PRESET_TUNING } from "./effect-preset-tuning";
import { effectPresets } from "./effect-presets";
import { BUILT_IN_PLUGINS, deviceParams } from "./plugins";

describe("preset sound characters", () => {
  it("every entry names a real preset and real characters", () => {
    const names = new Set(SYNTH_PRESETS.map((p) => p.name));
    for (const [name, ids] of Object.entries(PRESET_CHARACTER)) {
      expect(names.has(name), name).toBe(true);
      expect(ids.length, name).toBeGreaterThan(0);
      for (const id of ids) expect(CHARACTERS[id], `${name}: ${id}`).toBeTypeOf("function");
    }
    for (const set of Object.values(CHARACTER_SETS))
      for (const id of set) expect(CHARACTERS[id], id).toBeTypeOf("function");
  });
  it("a character changes the sound settings of the preset that carries it", () => {
    for (const [name, ids] of Object.entries(PRESET_CHARACTER)) {
      const def = SYNTH_PRESETS.find((p) => p.name === name)!;
      const raw = defaultPatch(name);
      def.mutate(raw);
      expect(JSON.stringify(applyPreset(name)), name).not.toBe(JSON.stringify(raw));
    }
  });
  it("leaves module and grain voices alone", () => {
    const p = applyPreset("Modular Tech Drone");
    const before = JSON.stringify(p);
    applyCharacters(p, Object.keys(CHARACTERS));
    expect(JSON.stringify(p)).toBe(before);
  });
  it("keeps piano presets on the piano engine", () => {
    for (const name of Object.keys(PRESET_CHARACTER)) {
      const def = SYNTH_PRESETS.find((p) => p.name === name)!;
      const raw = defaultPatch(name);
      def.mutate(raw);
      if (raw.piano) expect(applyPreset(name).piano?.model, name).toBe(raw.piano.model);
    }
  });
});

describe("effect preset tuning", () => {
  it("only names real presets and knobs, with values inside each knob's range", () => {
    for (const [key, presets] of Object.entries(EFFECT_PRESET_TUNING)) {
      const def = BUILT_IN_PLUGINS.find((d) =>
        key === "tape" ? d.name === "Tape Echo" : d.kind === key && d.name !== "Tape Echo",
      );
      expect(def, key).toBeDefined();
      const params = deviceParams(def!.kind, def!.name);
      const listed = effectPresets({ kind: def!.kind, name: def!.name });
      for (const [preset, values] of Object.entries(presets)) {
        const found = listed.find((p) => p.name === preset);
        expect(found, `${key}: ${preset}`).toBeDefined();
        for (const [id, v] of Object.entries(values)) {
          const q = params.find((x) => x.id === id);
          expect(q, `${key}: ${preset}: ${id}`).toBeDefined();
          expect(v, `${key}: ${preset}: ${id}`).toBeGreaterThanOrEqual(q!.min);
          expect(v, `${key}: ${preset}: ${id}`).toBeLessThanOrEqual(q!.max);
          expect(found!.values[id], `${key}: ${preset}: ${id}`).toBe(v);
        }
      }
    }
  });
  it("leaves the Default preset of every effect as written", () => {
    for (const presets of Object.values(EFFECT_PRESET_TUNING))
      expect(presets["Default"]).toBeUndefined();
  });
});
