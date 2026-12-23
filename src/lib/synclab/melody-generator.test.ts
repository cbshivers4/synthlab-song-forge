import { describe, expect, it } from "vitest";
import {
  blgNotes,
  BLG_PRESETS,
  currentLine,
  defaultBlgPattern,
  presetPattern,
} from "./bassline-player";
import { SOUL_BASSLINES, SOUL_MELODIES } from "./soul-phrases";
import {
  MELODY_PRESETS,
  GENERATOR_CHORD_PRESETS,
  generatorSound,
  generatorPreviewSound,
  generatorChordPitches,
  generatorHarmonyNotes,
  generatorHarmonyPatch,
  defaultGeneratorHarmony,
  generatorStartPattern,
  ALL_CHORD_PRESETS,
  GENRE_CHORD_PRESETS,
  cleanCustomChord,
  generatorChordPreset,
  parseMyChords,
  phraseLine,
  toggleCustomChordNote,
  withMyChord,
} from "./melody-generator";
import { applyPreset } from "./presets";
import { bassPlaybackSound } from "./bass-playback-sound";

describe("Melody Generator", () => {
  it("moves a phrase's first source note to step zero in both the display and timeline output", () => {
    // A generated (not written) phrase that does not start on step one: off-beat lane only.
    const start = defaultBlgPattern(0);
    const original = { ...start, steps: 32, on: { ...start.on, velocity: 0 } };
    const before = currentLine(original);
    const first = before.findIndex(Boolean);
    expect(first).toBeGreaterThan(0);
    const aligned = generatorStartPattern(original);
    const display = currentLine(aligned);
    expect(display[0]?.iv).toBe(before[first]?.iv);
    expect(display.filter(Boolean)).toHaveLength(before.filter(Boolean).length);
    const rendered = blgNotes(aligned, { bars: 4, barSteps: 16, octave: 4 });
    expect(rendered[0]?.step).toBe(0);
    expect(rendered[0]?.pitch).toBe(60 + (display[0]?.iv ?? 0));
    const chords = generatorHarmonyNotes(
      rendered,
      { ...defaultGeneratorHarmony(), output: "chords" },
      [0],
      16,
      4,
      64,
    );
    expect(chords.slice(0, 3).map((note) => note.step)).toEqual([0, 0, 0]);
    expect(original.edits).toBeNull();
  });
  it("retains deliberate shift and manual note positions after aligning generated phrases", () => {
    const pattern = { ...defaultBlgPattern(0), steps: 32 };
    const home = currentLine(generatorStartPattern(pattern));
    const moved = currentLine(generatorStartPattern({ ...pattern, shift: 2 }));
    expect(home[0]).toBeTruthy();
    expect(moved[2]?.iv).toBe(home[0]?.iv);
    const late: typeof home = [null, null, null, null, ...home.slice(0, 28)];
    const edited = { ...pattern, edits: late };
    expect(generatorStartPattern(edited)).toBe(edited);
    expect(currentLine(generatorStartPattern(edited)).findIndex(Boolean)).toBe(4);
  });
  const seed = [{ id: "root", pitch: 60, step: 0, length: 4, velocity: 0.9 }];
  it("writes major and minor chords as simultaneous editable notes", () => {
    const harmony = { ...defaultGeneratorHarmony(), output: "chords" as const, chord: "major" };
    const notes = generatorHarmonyNotes(seed, harmony, [0], 16, 4, 16);
    expect(notes.map((n) => n.pitch)).toEqual([60, 64, 67]);
    expect(notes.map((n) => n.step)).toEqual([0, 0, 0]);
    expect(generatorChordPitches(60, "minor", 1)).toEqual([63, 67, 72]);
    expect(generatorChordPitches(60, "min7", 0)).toEqual([60, 63, 67, 70]);
  });
  it("offers 20 unique individual chord shapes in useful groups", () => {
    expect(GENERATOR_CHORD_PRESETS).toHaveLength(20);
    expect(new Set(GENERATOR_CHORD_PRESETS.map((preset) => preset.id)).size).toBe(20);
    expect(new Set(GENERATOR_CHORD_PRESETS.map((preset) => preset.group))).toEqual(
      new Set(["Triads", "Sevenths", "Sixths & ninths", "Sus & fifths"]),
    );
    expect(GENERATOR_CHORD_PRESETS.every((preset) => preset.intervals[0] === 0)).toBe(true);
  });
  it("prints open, shell and spread chord presets as simultaneous editable tones", () => {
    const at = (preset: string) =>
      generatorHarmonyNotes(
        seed,
        { ...defaultGeneratorHarmony(), output: "chords", preset },
        [0],
        16,
        4,
        16,
      );
    expect(at("open-major").map((note) => note.pitch)).toEqual([60, 67, 76]);
    expect(at("min7-shell").map((note) => note.pitch)).toEqual([60, 70, 75]);
    expect(at("spread-min9").map((note) => note.pitch)).toEqual([60, 67, 75, 82, 86]);
    expect(at("open-major").every((note) => note.step === 0)).toBe(true);
  });
  it("uses the selected chord shape and inversion for arpeggios", () => {
    const harmony = {
      ...defaultGeneratorHarmony(),
      output: "arp" as const,
      preset: "open-major",
      inversion: 1,
    };
    const notes = generatorHarmonyNotes(seed, harmony, [0], 16, 4, 16);
    expect(notes.slice(0, 4).map((note) => note.pitch)).toEqual([67, 72, 76, 67]);
    expect(notes.slice(0, 4).map((note) => note.step)).toEqual([0, 2, 4, 6]);
  });
  it("arpeggiates chord tones at the selected rate and follows bar roots", () => {
    const harmony = { ...defaultGeneratorHarmony(), output: "arp" as const, chord: "major" };
    const notes = generatorHarmonyNotes(seed, harmony, [0, 5], 16, 4, 32);
    expect(notes.slice(0, 4).map((n) => n.pitch)).toEqual([60, 64, 67, 60]);
    expect(notes.slice(0, 4).map((n) => n.step)).toEqual([0, 2, 4, 6]);
    expect(notes.every((n) => n.length === 1.5)).toBe(true);
    expect(notes.filter((n) => n.step >= 16).every((n) => [65, 69, 72].includes(n.pitch))).toBe(
      true,
    );
    expect(notes.every((n) => n.step + n.length <= 32)).toBe(true);
  });
  it("shares arp directions and rhythms, preserving rests and clear notes", () => {
    const base = defaultGeneratorHarmony();
    const harmony = {
      ...base,
      output: "arp" as const,
      chord: "major",
      arp: { ...base.arp, direction: "down" as const, rhythm: "X.x." },
    };
    const notes = generatorHarmonyNotes(seed, harmony, [0], 16, 4, 16);
    expect(notes.slice(0, 2).map((n) => [n.step, n.pitch])).toEqual([
      [0, 67],
      [4, 64],
    ]);
    expect(generatorHarmonyNotes([], harmony, [0], 16, 4, 16)).toEqual([]);
  });
  it("prints chord/arp playback without a second synth arp and keeps original presets intact", () => {
    const patch = applyPreset("Poly Synth Stage Piano");
    const result = generatorHarmonyPatch(patch, "arp");
    expect(result.arp.on).toBe(false);
    expect(result.voiceMode).toBe("poly");
    expect(generatorHarmonyPatch(patch, "notes")).toBe(patch);
    expect(result).not.toBe(patch);
  });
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
  it("keeps bass recipes and melody recipes as separate lists", () => {
    expect(MELODY_PRESETS.every((m) => !BLG_PRESETS.some((b) => b.id === m.id))).toBe(true);
    expect(new Set(BLG_PRESETS.map((p) => p.id)).size).toBe(BLG_PRESETS.length);
    expect(new Set(MELODY_PRESETS.map((p) => p.id)).size).toBe(MELODY_PRESETS.length);
  });
  it("offers Detroit electro, techno and ghetto tech melodies as editable two-bar phrases", () => {
    for (const style of ["Detroit Electro", "Detroit Techno", "Ghetto Tech"]) {
      const group = MELODY_PRESETS.filter((p) => p.genre === `Melodies · ${style}`);
      expect(group.length).toBeGreaterThanOrEqual(6);
      for (const preset of group) {
        const pattern = presetPattern(preset);
        expect(pattern.edits).toHaveLength(32);
        expect(pattern.edits?.[0]).toBeTruthy();
        expect(generatorStartPattern(pattern)).toBe(pattern);
      }
    }
    const ghetto = MELODY_PRESETS.filter((p) => p.genre.endsWith("Ghetto Tech"));
    expect(ghetto.every((p) => p.bpm >= 150)).toBe(true);
  });
  it("every bassline and melody is a written two-bar phrase with a played feel", () => {
    expect(SOUL_BASSLINES.length).toBeGreaterThanOrEqual(40);
    expect(SOUL_MELODIES.length).toBeGreaterThanOrEqual(40);
    expect(new Set(SOUL_MELODIES.map((p) => p[2])).size).toBeGreaterThanOrEqual(8);
    for (const preset of [...BLG_PRESETS, ...MELODY_PRESETS]) {
      const line = preset.line;
      expect(line, preset.id).toHaveLength(32);
      // Starts on "the one".
      expect(line?.[0], preset.id).toBeTruthy();
      const cells = (line ?? []).filter((c) => c !== null);
      // Dynamics, not one flat loudness: at least one accent and a softer note.
      expect(Math.max(...cells.map((c) => c.vel)), preset.id).toBe(1);
      expect(Math.min(...cells.map((c) => c.vel)), preset.id).toBeLessThan(0.9);
      // Syncopation: something lands on a 16th between the 8th notes.
      expect(
        line?.some((c, i) => c && i % 2 === 1),
        preset.id,
      ).toBe(true);
      // The second bar answers the first instead of repeating it.
      const bar = (from: number) =>
        (line ?? [])
          .slice(from, from + 16)
          .map((c) => (c ? c.iv : "."))
          .join(" ");
      expect(bar(0), preset.id).not.toBe(bar(16));
    }
    const texts = [...SOUL_BASSLINES, ...SOUL_MELODIES].map((p) => p[7]);
    expect(new Set(texts).size).toBe(texts.length);
  });
  it("reads a written phrase: rests, held notes and one cell per step", () => {
    const line = phraseLine("0 . 7_3 12");
    expect(line).toHaveLength(6);
    expect(line[1]).toBeNull();
    expect(line[2]).toMatchObject({ iv: 7, len: 3 });
    expect(line[3]).toBeNull();
    expect(line[5]).toMatchObject({ iv: 12, len: 1 });
  });
  it("plays a chord you built yourself on every note, following the root", () => {
    const base = [{ id: "a", step: 0, pitch: 60, length: 2, velocity: 0.9 }];
    const harmony = {
      ...defaultGeneratorHarmony(),
      output: "chords" as const,
      custom: [0, 5, 10, 15],
    };
    const notes = generatorHarmonyNotes(base, harmony, [0], 16, 4, 16);
    expect(notes.map((n) => n.pitch)).toEqual([60, 65, 70, 75]);
    // a chosen preset wins over the builder; without either the chord type menu applies
    expect(
      generatorHarmonyNotes(base, { ...harmony, preset: "major" }, [0], 16, 4, 16).map(
        (n) => n.pitch,
      ),
    ).toEqual([60, 64, 67]);
  });
  it("keeps the root, sorts and limits the notes of a built chord", () => {
    expect(cleanCustomChord([7, 3, 3, 40, -2, 1.5, "x"])).toEqual([0, 3, 7]);
    expect(toggleCustomChordNote([0, 3, 7], 10)).toEqual([0, 3, 7, 10]);
    expect(toggleCustomChordNote([0, 3, 7], 3)).toEqual([0, 7]);
    expect(toggleCustomChordNote([0, 3, 7], 0)).toEqual([0, 3, 7]);
    const full = [0, 1, 2, 3, 4, 5, 6, 7];
    expect(toggleCustomChordNote(full, 9)).toEqual(full);
  });
  it("saves chords by name, replaces a chord saved under the same name and ignores damaged entries", () => {
    let list = withMyChord([], "Detroit stab", [0, 3, 10], "a");
    list = withMyChord(list, "Big one", [0, 7, 14, 21], "b");
    list = withMyChord(list, "detroit stab", [0, 3, 7, 10], "c");
    expect(list.map((c) => c.name)).toEqual(["detroit stab", "Big one"]);
    expect(list[0]?.intervals).toEqual([0, 3, 7, 10]);
    expect(withMyChord(list, "  ", [0, 4], "d")).toBe(list);
    expect(withMyChord(list, "Only root", [0], "e")).toBe(list);
    expect(
      parseMyChords([{ id: "x", name: "ok", intervals: [0, 4, 7] }, { id: 1 }, null, "x"]),
    ).toEqual([{ id: "x", name: "ok", intervals: [0, 4, 7] }]);
    expect(parseMyChords("nope")).toEqual([]);
  });
  it("adds chord shapes for other styles of music without changing the 20 basic shapes", () => {
    const groups = new Set(GENRE_CHORD_PRESETS.map((p) => p.group));
    for (const g of [
      "Techno & electro",
      "House & garage",
      "Gospel & R&B",
      "Jazz & blues",
      "Rock & metal",
    ])
      expect(groups.has(g)).toBe(true);
    expect(new Set(ALL_CHORD_PRESETS.map((p) => p.id)).size).toBe(ALL_CHORD_PRESETS.length);
    expect(generatorChordPreset("techno-stab")?.intervals).toEqual([0, 7, 10, 15]);
  });
});
