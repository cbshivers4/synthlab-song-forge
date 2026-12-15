import { describe, expect, it } from "vitest";
import {
  BLG_GENRES,
  BLG_PRESETS,
  ELECTRO_FUNK_GENRE,
  blgNotes,
  presetPattern,
} from "./bassline-player";
import { TECH_BASS_SOUNDS, bassPatchFor, bassSoundsFor } from "./bass-synths";
import { applyPreset } from "./presets";

const funk = BLG_PRESETS.filter((p) => p.genre === ELECTRO_FUNK_GENRE);

describe("Detroit electro funk basslines", () => {
  it("offers its own group of two-bar basslines, each with a different melody", () => {
    expect(BLG_GENRES).toContain(ELECTRO_FUNK_GENRE);
    expect(funk.length).toBeGreaterThanOrEqual(8);
    const melodies = funk.map((p) => {
      expect(p.line?.length).toBe(32);
      const notes = blgNotes(presetPattern(p), { octave: p.octave, bars: 2, barSteps: 16 });
      expect(notes.length).toBeGreaterThanOrEqual(10);
      // Funky: most notes sit off the beat, and the line starts on the home note.
      expect(notes.filter((n) => n.step % 4 !== 0).length).toBeGreaterThan(notes.length / 3);
      expect(p.line?.[0]?.iv).toBe(0);
      return notes.map((n) => `${n.step}:${n.pitch % 12}`).join(",");
    });
    expect(new Set(melodies).size).toBe(funk.length);
  });

  it("plays them on tech bass sounds that stay clean but keep their snap", () => {
    for (const p of funk) expect(TECH_BASS_SOUNDS.has(p.sound)).toBe(true);
    for (const sound of TECH_BASS_SOUNDS) {
      expect(bassSoundsFor("spec4")).toContain(sound);
      const patch = bassPatchFor("spec4", sound);
      expect(patch.drive).toBe(0);
      expect(patch.fx.distortion).toBe(0);
      expect(patch.resonance).toBeLessThanOrEqual(1);
      expect(patch.filterEnv.amount).toBeGreaterThanOrEqual(900);
      expect(patch.filterEnv.decay).toBeLessThanOrEqual(0.25);
    }
    // Other basses are cleaned exactly as before.
    expect(bassPatchFor("spec4", "Pluck Bass").filterEnv.amount).toBeLessThanOrEqual(300);
    expect(applyPreset("Electro Tech Bass").filterEnv.amount).toBe(1500);
  });
});
