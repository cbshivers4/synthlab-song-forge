import { describe, expect, it } from "vitest";
import { blgNotes, BLG_PRESETS, presetPattern } from "./bassline-player";
import { MELODY_PRESETS, generatorSound, generatorPreviewSound } from "./melody-generator";
import { applyPreset } from "./presets";
import { bassPlaybackSound } from "./bass-playback-sound";

describe("Melody Generator", () => {
  it("auditions another synth preset without changing the destination sound", () => {
    const original = generatorSound("poly", "Poly Synth Stage Piano", true);
    const snapshot = structuredClone(original);
    const alternate = applyPreset("Init Saw");
    expect(generatorPreviewSound(original, alternate).patch).toBe(alternate);
    expect(original).toEqual(snapshot);
    expect(generatorPreviewSound(original)).toBe(original);
  });
  it("generates distinct melodic phrases above the bass register", () => {
    const phrases = MELODY_PRESETS.map((preset) => {
      const notes = blgNotes(presetPattern(preset), {
        bars: 4,
        barSteps: 16,
        octave: preset.octave,
      });
      expect(notes.length).toBeGreaterThan(4);
      expect(new Set(notes.map((n) => n.pitch)).size).toBeGreaterThan(2);
      expect(Math.min(...notes.map((n) => n.pitch))).toBeGreaterThanOrEqual(48);
      expect(notes.every((n) => n.step + n.length <= 64)).toBe(true);
      return notes.map((n) => `${n.step}:${n.pitch}`).join(",");
    });
    expect(new Set(phrases).size).toBe(MELODY_PRESETS.length);
  });
  it("plays a piano preset without bass cleanup and leaves synth-selected presets unchanged", () => {
    const piano = applyPreset("Poly Synth Stage Piano");
    expect(piano.name).toBe("Poly Synth Stage Piano");
    expect(generatorSound("poly", piano.name, true).patch).toEqual(piano);
    expect(
      bassPlaybackSound("spec4", "Round Bass", { patch: piano, instrument: piano.name }).patch,
    ).toBe(piano);
  });
  it("retains every original bass pattern separately from melody recipes", () => {
    expect(BLG_PRESETS.some((p) => p.id === "detroit-strings")).toBe(true);
    expect(MELODY_PRESETS.every((m) => !BLG_PRESETS.some((b) => b.id === m.id))).toBe(true);
  });
});
