import { describe, expect, it } from "vitest";
import { DRUM_STYLES, drumPattern } from "./melody-match";
import { VOICE_STYLES } from "./melody-match-render";
import {
  DRUM_MATCH_PRESETS,
  SYNTH_MATCH_PRESETS,
  VOICE_MATCH_PRESETS,
  sameSettings,
  synthSet,
} from "./melody-match-presets";
import { SYNTH_PRESETS } from "./presets";

const unique = (list: { id: string; name: string }[]) => {
  expect(new Set(list.map((p) => p.id)).size).toBe(list.length);
  expect(new Set(list.map((p) => p.name)).size).toBe(list.length);
};

describe("melody match presets", () => {
  it("synth presets use real sounds, stay inside the knob ranges and all differ", () => {
    const names = new Set(SYNTH_PRESETS.map((p) => p.name));
    for (const list of Object.values(SYNTH_MATCH_PRESETS)) {
      expect(list.length).toBeGreaterThanOrEqual(12);
      unique(list);
      expect(new Set(list.map((p) => JSON.stringify(p.data))).size).toBe(list.length);
      for (const { data } of list) {
        expect(names.has(data.sound)).toBe(true);
        expect(data.octave).toBeGreaterThanOrEqual(-2);
        expect(data.octave).toBeLessThanOrEqual(2);
        expect(data.cutoff).toBeGreaterThanOrEqual(60);
        expect(data.cutoff).toBeLessThanOrEqual(18000);
        expect(data.attack).toBeLessThanOrEqual(2);
        expect(data.release).toBeGreaterThanOrEqual(0.02);
        expect(data.release).toBeLessThanOrEqual(4);
      }
    }
    expect(Object.keys(SYNTH_MATCH_PRESETS).sort()).toEqual([
      "answer",
      "arp",
      "bass",
      "chords",
      "fx",
      "lead",
      "stabs",
    ]);
    // The first preset of each part is the sound exactly as it was made.
    expect(SYNTH_MATCH_PRESETS.chords[0]!.data).toEqual(synthSet("Warehouse Pad"));
    expect(SYNTH_MATCH_PRESETS.stabs[0]!.data).toEqual(synthSet("SYNCE 4 Detroit Chord Stab"));
    expect(SYNTH_MATCH_PRESETS.fx[0]!.data).toEqual(synthSet("Riser FX"));
  });

  it("voice presets pick a real voice and differ from each other", () => {
    unique(VOICE_MATCH_PRESETS);
    const ids = new Set<string>(VOICE_STYLES.map((v) => v.id));
    for (const { data } of VOICE_MATCH_PRESETS) {
      expect(ids.has(data.voice)).toBe(true);
      expect(Math.abs(data.octave)).toBeLessThanOrEqual(1);
      for (const v of [data.bright, data.vibrato, data.breath]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
    expect(new Set(VOICE_MATCH_PRESETS.map((p) => JSON.stringify(p.data))).size).toBe(
      VOICE_MATCH_PRESETS.length,
    );
  });

  it("drum presets cover every style and no two play the same beat", () => {
    unique(DRUM_MATCH_PRESETS);
    const styles = new Set(DRUM_MATCH_PRESETS.map((p) => p.data.style));
    for (const s of DRUM_STYLES) expect(styles.has(s.id)).toBe(true);
    const beats = DRUM_MATCH_PRESETS.map((p) =>
      JSON.stringify(drumPattern({ notes: [], steps: 32 }, 16, p.data.style, p.data.seed)),
    );
    expect(new Set(beats).size).toBe(beats.length);
  });

  it("recognises loaded settings despite knob rounding, and any real change", () => {
    const a = synthSet("Bell Pluck");
    expect(sameSettings(a, { ...a, cutoff: a.cutoff * (1 + 1e-9) })).toBe(true);
    expect(sameSettings(a, { ...a, octave: 1 })).toBe(false);
    expect(sameSettings(a, { ...a, sound: "Kalimba" })).toBe(false);
  });
});
