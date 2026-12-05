import { describe, expect, it } from "vitest";
import { SYNTH_PRESETS, applyPreset } from "./presets";
import { classifyPreset, presetBrowserIndex, presetMatchesSynth } from "./preset-categories";
import { GRANULAR_PRESET_TYPES } from "./granular";
import { vintageStyle } from "./vintage-presets";

const menu = (style: string) => SYNTH_PRESETS.filter((p) => presetMatchesSynth(p.category, style));
const vintage = (style: string) => menu(style).filter((p) => vintageStyle(p.name));
const styles = (style: string) =>
  presetBrowserIndex(menu(style), [], GRANULAR_PRESET_TYPES).styles.map((g) => g.label);

describe("classic-hardware-style sounds", () => {
  it("every synth with oscillators lists Moog, Korg, ARP Odyssey and Arturia styles", () => {
    for (const synth of ["spec4", "poly", "acid", "modular"]) {
      for (const brand of ["Moog Style", "Korg Style", "ARP Odyssey Style", "Arturia Style"]) {
        expect(styles(synth), `${synth} ${brand}`).toContain(brand);
      }
    }
    expect(styles("spec4")).toEqual(
      expect.arrayContaining(["Oberheim Style", "Prophet Style", "Juno Style"]),
    );
  });
  it("adds a real batch to each synth", () => {
    expect(vintage("spec4").length).toBeGreaterThanOrEqual(40);
    expect(vintage("poly").length).toBeGreaterThanOrEqual(30);
    expect(vintage("acid")).toHaveLength(12);
    expect(vintage("modular")).toHaveLength(8);
  });
  it("opens each sound on its own synth", () => {
    expect(vintage("poly").every((p) => p.name.startsWith("Poly "))).toBe(true);
    expect(vintage("acid").every((p) => p.name.startsWith("TD-3 "))).toBe(true);
    expect(vintage("modular").every((p) => !!applyPreset(p.name).modular)).toBe(true);
  });
  it("Acid Bass versions stay one oscillator, one voice", () => {
    for (const def of vintage("acid")) {
      const p = applyPreset(def.name);
      expect(
        p.oscillators.filter((o) => o.on),
        def.name,
      ).toHaveLength(1);
      expect(p.voiceMode, def.name).not.toBe("poly");
    }
  });
  it("uses the instrument's signature parts", () => {
    expect(applyPreset("Korg Style Screaming Lead").filter2).toMatchObject({
      on: true,
      type: "highpass",
    });
    expect(applyPreset("ARP Odyssey Style Sync Lead").oscillators[1]?.sync).toBe(true);
    expect(applyPreset("ARP Odyssey Style Ring Mod Bell").oscillators[1]?.ring).toBe(true);
    expect(applyPreset("Moog Style Fat Bass").oscillators.filter((o) => o.on)).toHaveLength(3);
    expect(applyPreset("Arturia Style Brute Bass").drive).toBeGreaterThanOrEqual(0.7);
  });
  it("keeps the sound type and adds the style in the browser", () => {
    expect(classifyPreset({ name: "Moog Style Fat Bass", category: "Bass" })).toEqual({
      type: "Bass",
      style: "Moog Style",
    });
    expect(classifyPreset({ name: "Hex Grid Sequence", category: "Sequence" })).toEqual({
      type: "Sequence",
    });
  });
});
