import { describe, expect, it } from "vitest";
import { DRUM_KITS, defaultPads } from "./presets";
import { factoryKitPad, renderVintageDrum } from "./vintage-drums";
import { WORLD_PADS, WORLD_VOICES } from "./world-drums";
import { DRUM_MEASURED_DB } from "./drum-levels";
import type { DrumKitId, DrumPad } from "./types";

const KINDS: DrumPad["kind"][] = [
  "kick",
  "snare",
  "clap",
  "hat",
  "openhat",
  "tom",
  "perc",
  "rim",
  "crash",
  "ride",
  "fx",
];
const peak = (pcm: Float32Array) => pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe("rock, world and newer drum kits", () => {
  it("offers rock kits and drums from other countries in the kit menu", () => {
    const cats = new Set(DRUM_KITS.map((k) => k.category));
    expect(cats.has("Rock Kits")).toBe(true);
    expect(cats.has("World Drums")).toBe(true);
    expect(DRUM_KITS.filter((k) => k.category === "Rock Kits").length).toBeGreaterThanOrEqual(5);
    expect(DRUM_KITS.filter((k) => k.category === "World Drums").length).toBeGreaterThanOrEqual(8);
    expect(new Set(DRUM_KITS.map((k) => k.id)).size).toBe(DRUM_KITS.length);
  });
  it("every pad of every kit renders finite, audible, unclipped sound with a loudness entry", () => {
    for (const kit of DRUM_KITS) {
      for (const pad of defaultPads(16, kit.id)) {
        const pcm = renderVintageDrum(kit.id, pad.kind, kit.decay, 8000, pad.voice);
        if (!pcm) continue; // older kits without modelled PCM use the live synth voice
        expect(pcm.every(Number.isFinite), `${kit.id}:${pad.name}`).toBe(true);
        expect(peak(pcm), `${kit.id}:${pad.name}`).toBeGreaterThan(0.05);
        expect(peak(pcm)).toBeLessThanOrEqual(1);
      }
    }
    for (const kit of DRUM_KITS.filter((k) => /Rock Kits|World Drums/.test(k.category)))
      for (const kind of KINDS) expect(DRUM_MEASURED_DB[`${kit.id}:${kind}`]).toBeDefined();
  }, 20000);
  it("world kits name each pad after its instrument and play that instrument", () => {
    const india = defaultPads(16, "india");
    expect(india.find((p) => p.kind === "kick")?.name).toBe("TABLA GE (BASS)");
    expect(india.find((p) => p.kind === "snare")?.name).toBe("TABLA NA");
    expect(defaultPads(16, "japan").map((p) => p.name)).toContain("O-DAIKO");
    for (const [kit, map] of Object.entries(WORLD_PADS))
      for (const kind of KINDS) {
        const voice = map[kind];
        expect(
          WORLD_VOICES[voice] ?? renderVintageDrum(kit as DrumKitId, kind, 0.5, 8000, voice),
        ).toBeTruthy();
      }
  });
  it("switching from a world kit back to a machine restores the standard pad names", () => {
    const kick = defaultPads(16, "brazil").find((p) => p.kind === "kick")!;
    expect(kick.name).toBe("SURDO");
    expect(factoryKitPad(kick, "909", 0.5).name).toBe("KICK");
    expect(factoryKitPad(kick, "909", 0.5).steps).toBe(kick.steps);
  });
  it("different countries and rock kits do not share a kick or snare sound", () => {
    const ids = DRUM_KITS.filter((k) => /Rock Kits|World Drums/.test(k.category)).map((k) => k.id);
    for (const kind of ["kick", "snare"] as const) {
      const sigs = ids.map((id) =>
        Array.from(renderVintageDrum(id, kind, 0.5, 8000)!.slice(40, 400))
          .map((v) => v.toFixed(3))
          .join(),
      );
      expect(new Set(sigs).size).toBe(ids.length);
    }
  });
  it("tabla bass rises in pitch and the Chinese big gong falls", () => {
    const crossings = (pcm: Float32Array, from: number, to: number) => {
      let n = 0;
      for (let i = from + 1; i < to; i++) if (pcm[i - 1]! <= 0 && pcm[i]! > 0) n++;
      return n;
    };
    const ge = renderVintageDrum("india", "kick", 0.5, 16000)!;
    expect(crossings(ge, 4000, 6000)).toBeGreaterThan(crossings(ge, 0, 2000));
    const gong = renderVintageDrum("china", "crash", 0.5, 16000)!;
    expect(crossings(gong, 8000, 12000)).toBeLessThan(crossings(gong, 0, 4000));
  });
});
