import { describe, expect, it } from "vitest";
import { DRUM_STYLES, drumPattern } from "./melody-match";
import { VOICE_STYLES } from "./melody-match-render";
import {
  DRUM_MATCH_PRESETS,
  SYNTH_MATCH_PRESETS,
  VOICE_MATCH_PRESETS,
  allSounds,
  fillSynthSet,
  matchPatch,
  sameSettings,
  synthControls,
  synthSet,
} from "./melody-match-presets";
import { SYNTH_PRESETS } from "./presets";

const unique = (list: { id: string; name: string }[]) => {
  expect(new Set(list.map((p) => p.id)).size).toBe(list.length);
  expect(new Set(list.map((p) => p.name)).size).toBe(list.length);
};

describe("melody match sounds", () => {
  it("offers every synth sound in the app, the part's own kinds first", () => {
    const groups = allSounds(["Pad", "Strings"]);
    expect(groups[0]!.category).toBe("Pad");
    const names = new Set(groups.flatMap((g) => g.names));
    for (const cat of [
      "Acid Bass",
      "Modular Tech",
      "Granular",
      "Guitar",
      "Poly Synth · Pad",
      "Lead",
    ])
      expect(groups.some((g) => g.category === cat)).toBe(true);
    const wanted = SYNTH_PRESETS.filter((p) => !/Template/.test(p.category));
    for (const p of wanted) expect(names.has(p.name)).toBe(true);
  });

  it("a sound's knobs start at its own values and every knob changes the sound", () => {
    const base = synthSet("Warehouse Pad");
    expect(synthControls("Warehouse Pad")).toHaveLength(15);
    const plain = JSON.stringify(matchPatch(base));
    const moved = {
      cutoff: base.cutoff * 0.5,
      resonance: base.resonance + 5,
      envAmount: base.envAmount - 900,
      drive: base.drive < 0.5 ? base.drive + 0.4 : base.drive - 0.4,
      attack: base.attack + 0.3,
      decay: base.decay + 0.3,
      sustain: base.sustain < 0.5 ? base.sustain + 0.4 : base.sustain - 0.4,
      release: base.release + 0.5,
      detune: base.detune + 20,
      glide: base.glide + 0.2,
      chorus: base.chorus < 0.5 ? base.chorus + 0.4 : base.chorus - 0.4,
      delay: base.delay < 0.5 ? base.delay + 0.4 : base.delay - 0.4,
      reverb: base.reverb < 0.5 ? base.reverb + 0.4 : base.reverb - 0.4,
      level: base.level - 0.4,
    };
    for (const [key, value] of Object.entries(moved))
      expect(JSON.stringify(matchPatch({ ...base, [key]: value })), key).not.toBe(plain);
    // Detune needs a second voice to be heard.
    expect(matchPatch({ ...base, detune: base.detune + 20 }).unison.voices).toBeGreaterThanOrEqual(
      2,
    );
  });

  it("keeps a sound's arpeggiator from changing the generated part rhythm", () => {
    // These sounds have their own arpeggiator; Melody Match already supplies the notes.
    for (const sound of ["Cascade Arp", "Hex Grid Sequence", "Night Arp"])
      expect(matchPatch(synthSet(sound)).arp.on, sound).toBe(false);
  });

  it("only shows knobs a granular, guitar or modular sound answers to", () => {
    const of = (cat: string) => SYNTH_PRESETS.find((p) => p.category === cat)!.name;
    const grain = of("Granular");
    expect(synthControls(grain)).toEqual([
      "octave",
      "level",
      "cutoff",
      "resonance",
      "attack",
      "release",
    ]);
    const g = synthSet(grain);
    expect(matchPatch({ ...g, cutoff: 500 }).granular!.cutoff).toBe(500);
    const guitar = of("Guitar");
    expect(synthControls(guitar)).toContain("drive");
    expect(matchPatch({ ...synthSet(guitar), drive: 0.9 }).guitar!.drive).toBe(0.9);
    expect(synthControls(of("Modular Tech"))).toEqual(["octave"]);
  });

  it("completes settings saved before the new knobs existed", () => {
    const old = { sound: "Bell Pluck", octave: 1, cutoff: 900, attack: 0.1, release: 0.5 };
    const full = fillSynthSet(old);
    expect(full).toMatchObject(old);
    expect(Object.keys(full).sort()).toEqual(Object.keys(synthSet("Bell Pluck")).sort());
  });
});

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
