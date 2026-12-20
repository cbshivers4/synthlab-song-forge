import { describe, expect, it } from "vitest";
import { BUILT_IN_PLUGINS } from "./plugins";
import { effectForm } from "./effect-catalog";
import { GEAR_FIT_MIN, gearFitWidth, gearHasSpec, gearSpec } from "./effect-gear";

const rackDevices = BUILT_IN_PLUGINS.filter((d) => !effectForm(d.kind));

describe("effect gear looks", () => {
  it("every rack effect has its own designed look", () => {
    for (const d of rackDevices) expect(gearHasSpec(d.kind), d.name).toBe(true);
  });
  it("no two devices share the same chassis, faceplate and knob", () => {
    const seen = new Map<string, string>();
    for (const d of rackDevices) {
      const s = gearSpec(d);
      const sig = `${s.chassis}|${s.finish}|${s.knob}`;
      expect(seen.get(sig), `${d.name} looks like ${seen.get(sig)}`).toBeUndefined();
      seen.set(sig, d.name);
    }
  });
  it("devices come in different sizes, and only some carry a screen", () => {
    const specs = rackDevices.map((d) => gearSpec(d));
    expect(new Set(specs.map((s) => s.chassis)).size).toBeGreaterThanOrEqual(5);
    const bare = specs.filter((s) => s.screen === "none").length;
    expect(bare).toBeGreaterThanOrEqual(12);
    expect(specs.length - bare).toBeGreaterThanOrEqual(12);
  });
  it("a device with few controls is a smaller box than one with many", () => {
    expect(gearFitWidth("2u", 3)).toBeLessThan(gearFitWidth("2u", 5));
    expect(gearFitWidth("2u", 5)).toBeLessThan(gearFitWidth("2u", 12));
    // Many controls keep the chassis width; nothing shrinks below a usable face.
    expect(gearFitWidth("2u", 12)).toBe(800);
    expect(gearFitWidth("3u", 30)).toBe(940);
    expect(gearFitWidth("2u", 1)).toBe(GEAR_FIT_MIN);
    expect(gearFitWidth("half", 20)).toBe(660);
    // One slim row stays a full rack width.
    expect(gearFitWidth("1u", 3)).toBe(900);
  });
});
