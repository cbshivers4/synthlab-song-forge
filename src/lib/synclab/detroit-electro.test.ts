import { describe, expect, it } from "vitest";
import { DETROIT_BASSLINES, DETROIT_MELODIES } from "./soul-phrases";
import { BLG_PRESETS, blgNotes, presetPattern } from "./bassline-player";
import { DETROIT_ARPS } from "./arp-pattern";
import {
  MELODY_PRESETS,
  defaultGeneratorHarmony,
  generatorHarmonyNotes,
  generatorHarmonyPatch,
} from "./melody-generator";
import { arpeggio, type Melody, type SongKey } from "./melody-match";
import { bassFromBeat, beatFromHits } from "./beat-match";
import { applyPreset } from "./presets";

const key: SongKey = { root: 9, minor: true };
const mel: Melody = {
  steps: 64,
  notes: [0, 16, 32, 48].map((step) => ({ step, pitch: 69, length: 2, velocity: 0.8 })),
};
const signature = (notes: { step: number; pitch: number }[]) =>
  JSON.stringify(notes.map((n) => [n.step, n.pitch]));

describe("original Detroit electro material", () => {
  it.each([
    ["bass", DETROIT_BASSLINES.map((p) => p[0]), BLG_PRESETS],
    ["melodies", DETROIT_MELODIES.map((p) => `soul-melody-${p[0]}`), MELODY_PRESETS],
  ] as const)(
    "writes distinct two-bar %s with space, pushed notes and an answering second bar",
    (_kind, ids, presets) => {
      const seen = new Set<string>();
      for (const id of ids) {
        const preset = presets.find((p) => p.id === id)!;
        expect(preset).toBeDefined();
        expect(preset.line).toHaveLength(32);
        const notes = blgNotes(presetPattern(preset), {
          octave: preset.octave,
          bars: 2,
          barSteps: 16,
        });
        expect(notes[0]?.step).toBe(0);
        expect(notes.some((n) => Math.floor(n.step) % 2 === 1)).toBe(true);
        expect(notes.some((n) => n.velocity < 0.5)).toBe(true);
        expect(notes.length).toBeLessThan(28);
        const call = notes.filter((n) => n.step < 16);
        const reply = notes.filter((n) => n.step >= 16).map((n) => ({ ...n, step: n.step - 16 }));
        expect(signature(reply)).not.toBe(signature(call));
        expect(notes.every((n) => n.step + n.length <= 32)).toBe(true);
        seen.add(signature(notes));
      }
      expect(seen.size).toBe(ids.length);
    },
  );

  it("provides six distinct arpeggios with two-bar answers, rests and accents in both tools", () => {
    const gen = new Set<string>();
    const match = new Set<string>();
    DETROIT_ARPS.forEach((recipe, seed) => {
      expect(recipe.arp.rhythm).toHaveLength(32);
      expect(recipe.arp.rhythm?.slice(0, 16)).not.toBe(recipe.arp.rhythm?.slice(16));
      const harmony = { ...defaultGeneratorHarmony(), output: "arp" as const, arp: recipe.arp };
      const a = generatorHarmonyNotes([{ id: "base", ...mel.notes[0]! }], harmony, [9], 16, 4, 64);
      const b = arpeggio(mel, key, 16, seed);
      for (const notes of [a, b]) {
        expect(notes.some((n) => Math.floor(n.step) % 2 === 1)).toBe(true);
        expect(notes.length).toBeLessThan(64);
        expect(new Set(notes.map((n) => n.velocity)).size).toBeGreaterThan(1);
        expect(
          notes.every((n) => n.step + n.length <= 64 && [9, 0, 4].includes(n.pitch % 12)),
        ).toBe(true);
        expect(notes.every((n, i) => n.step + n.length <= (notes[i + 1]?.step ?? 64))).toBe(true);
      }
      gen.add(signature(a));
      match.add(signature(b));
      expect(generatorHarmonyPatch(applyPreset("Metro Pluck"), "arp").arp.on).toBe(false);
      expect(arpeggio(mel, key, 16, seed)).toEqual(b);
    });
    expect(gen.size).toBe(6);
    expect(match.size).toBe(6);
  });

  it.each(["circuitfunk", "octaverelay", "nightdrive"] as const)(
    "gives %s four different low, monophonic basslines that lock to the beat",
    (style) => {
      const beat = beatFromHits(
        [0, 6, 10].map((step) => ({ kind: "kick", step, velocity: 0.9 })),
        16,
        16,
      );
      const seen = new Set<string>();
      for (let seed = 0; seed < 4; seed++) {
        const notes = bassFromBeat(mel, key, beat, 16, style, seed);
        expect(notes[0]).toMatchObject({ step: 0, velocity: 0.95 });
        expect(notes.some((n) => n.velocity === 0.4)).toBe(true);
        expect(notes.some((n) => Math.floor(n.step) % 2 === 1)).toBe(true);
        expect(notes.every((n) => n.pitch >= 32 && n.pitch <= 60)).toBe(true);
        expect(notes.every((n, i) => n.step + n.length <= (notes[i + 1]?.step ?? 64))).toBe(true);
        seen.add(signature(notes));
      }
      expect(seen.size).toBe(4);
    },
  );
});
