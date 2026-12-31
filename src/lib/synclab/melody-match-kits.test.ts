import { describe, expect, it } from "vitest";
import { DETROIT_ARPS } from "./arp-pattern";
import { matchedKitPads } from "./drum-kit-load";
import { renderVintageDrum } from "./vintage-drums";
import { defaultPads } from "./presets";
import { MATCH_STARTERS, matchStarter, sameSettings } from "./melody-match-presets";

describe("Melody Match starting points", () => {
  it("keeps independent kit choices and hit positions without changing the source pads", () => {
    const pads = defaultPads(32);
    const kick = pads.find((p) => p.kind === "kick")!;
    kick.steps[4] = 0.8;
    const result = matchedKitPads(pads, { kick: "808", snare: "909" });
    expect(result.find((p) => p.kind === "kick")?.kit).toBe("808");
    expect(result.find((p) => p.kind === "snare")?.kit).toBe("909");
    expect(result.find((p) => p.kind === "kick")?.steps[4]).toBe(0.8);
    expect(result.map((p) => p.id)).toEqual(pads.map((p) => p.id));
    expect(kick.kit).toBe("909");
    expect(result.find((p) => p.kind === "kick")?.decay).not.toBe(kick.decay);
  });
  it("kit presets match by contents and different kits render different audio", () => {
    expect(
      sameSettings(
        { style: "electro", kits: { kick: "808" } },
        { style: "electro", kits: { kick: "808" } },
      ),
    ).toBe(true);
    expect(sameSettings({ kits: { kick: "808" } }, { kits: { kick: "909" } })).toBe(false);
    const a = renderVintageDrum("808", "kick", 0.9, 44100)!;
    const b = renderVintageDrum("909", "kick", 0.5, 44100)!;
    expect(a.some((v) => Math.abs(v) > 0.01)).toBe(true);
    expect(b.some((v) => Math.abs(v) > 0.01)).toBe(true);
    expect(Array.from(a.slice(0, 2048))).not.toEqual(Array.from(b.slice(0, 2048)));
  });
  it("offers six distinct editable starting arpeggios in the current meter", () => {
    const signatures = new Set<string>();
    for (const arp of DETROIT_ARPS) {
      const id = `arp:${arp.id}`;
      expect(MATCH_STARTERS.some((p) => p.id === id)).toBe(true);
      for (const meter of [12, 16, 20]) {
        const phrase = matchStarter(id, meter);
        expect(phrase.steps).toBe(meter * 2);
        expect(phrase.notes.length).toBeGreaterThan(0);
        expect(phrase.notes.every((n) => n.step >= 0 && n.step + n.length <= phrase.steps)).toBe(true);
      }
      signatures.add(JSON.stringify(matchStarter(id, 16).notes));
    }
    expect(signatures.size).toBe(6);
  });
  it("offers different original editable melodies bounded to two bars in the current meter", () => {
    const signatures = new Set<string>();
    for (const preset of MATCH_STARTERS) {
      for (const meter of [12, 16, 20]) {
        const phrase = matchStarter(preset.id, meter);
        expect(phrase.steps).toBe(meter * 2);
        expect(phrase.notes.length).toBeGreaterThan(0);
        expect(phrase.notes.every((n) => n.step >= 0 && n.step + n.length <= phrase.steps)).toBe(
          true,
        );
      }
      signatures.add(
        JSON.stringify(matchStarter(preset.id, 16).notes.map(({ step, pitch }) => [step, pitch])),
      );
    }
    expect(signatures.size).toBeGreaterThan(20);
  });
});
