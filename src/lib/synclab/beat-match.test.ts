import { describe, expect, it } from "vitest";
import {
  BASS_STYLES,
  bassFromBeat,
  beatCandidates,
  beatFromHits,
  beatMelody,
  beatOf,
  pickSource,
} from "./beat-match";
import { barChords, scaleOf, type SongKey } from "./melody-match";
import type { Track } from "./types";

const row = (text: string) => [...text].map((c) => (c === "x" ? 0.9 : 0));
const drum = (id: string, kick: string, snare: string) =>
  ({
    id,
    name: id,
    kind: "drum",
    steps: kick.length,
    pads: [
      { id: "k", kind: "kick", steps: row(kick) },
      { id: "s", kind: "snare", steps: row(snare) },
    ],
  }) as unknown as Track;
const electro = drum("beat", "x..x..x...x.....", "....x.......x...");
const key: SongKey = { root: 5, minor: true };
const beat = beatOf(electro, 16);

describe("melody match from a beat", () => {
  it("reads a drum channel's kicks and backbeats over at least four bars", () => {
    expect(beat.steps).toBe(64);
    expect(beat.kick[0] && beat.kick[3] && beat.kick[16 + 6]).toBe(true);
    expect(beat.snare[4] && beat.snare[48 + 12]).toBe(true);
    expect(beat.kick[1]).toBe(false);
  });

  it("offers beats to match and still prefers a melody unless a beat is picked", () => {
    const synth = {
      id: "lead",
      name: "lead",
      kind: "instrument",
      steps: 16,
      notes: [{ id: "a", step: 0, length: 2, pitch: 72, velocity: 0.8 }],
    } as unknown as Track;
    const empty = drum("empty", "................", "................");
    const preview = { ...electro, id: "p", name: "PREVIEW · DRUMS" } as Track;
    expect(beatCandidates([electro, empty, preview, synth]).map((t) => t.id)).toEqual(["beat"]);
    expect(pickSource([electro, synth], null, "beat")?.id).toBe("lead");
    expect(pickSource([electro, synth], "beat", null)?.id).toBe("beat");
    expect(pickSource([electro], null, null)?.id).toBe("beat");
  });

  it("writes a lead with soul: in key, call and response, accents, ghosts, mostly off the beat", () => {
    const scale = scaleOf(key);
    for (const seed of [0, 1, 2, 3, 4, 5, 6]) {
      const mel = beatMelody(beat, key, 16, seed);
      expect(mel.steps).toBe(64);
      for (let b = 0; b < 4; b++) {
        const inBar = mel.notes.filter((n) => n.step >= b * 16 && n.step < b * 16 + 16);
        expect(inBar.length).toBeGreaterThanOrEqual(3);
        expect(inBar.length).toBeLessThanOrEqual(9);
      }
      for (const n of mel.notes) {
        expect(n.step + n.length).toBeLessThanOrEqual(64);
        // Only short slides into a landing note may leave the key.
        if (!scale.includes(n.pitch % 12)) expect(n.length).toBe(1);
      }
      expect(mel.notes.some((n) => n.velocity > 0.9)).toBe(true);
      expect(mel.notes.some((n) => n.velocity < 0.5)).toBe(true);
      const off = mel.notes.filter((n) => n.step % 4 !== 0).length;
      expect(off / mel.notes.length).toBeGreaterThan(0.5);
      // The loop comes home: its last landing note is the key's home note.
      const landings = mel.notes.filter((n) => n.velocity > 0.9);
      expect(landings[landings.length - 1]!.pitch % 12).toBe(key.root);
    }
    const a = JSON.stringify(beatMelody(beat, key, 16, 0).notes);
    expect(JSON.stringify(beatMelody(beat, key, 16, 1).notes)).not.toBe(a);
    expect(JSON.stringify(beatMelody(beat, key, 16, 0).notes)).toBe(a);
  });

  it("follows the beat: a different beat gives a different melody", () => {
    const house = beatOf(drum("h", "x...x...x...x...", "....x.......x..."), 16);
    expect(JSON.stringify(beatMelody(house, key, 16, 0).notes)).not.toBe(
      JSON.stringify(beatMelody(beat, key, 16, 0).notes),
    );
  });

  it("writes a different bassline per style, heavy on the one and low", () => {
    const mel = beatMelody(beat, key, 16, 0);
    const chords = barChords(mel, key, 16);
    const seen = new Set<string>();
    for (const { id } of BASS_STYLES)
      for (const seed of [0, 1, 2, 3]) {
        const line = bassFromBeat(mel, key, beat, 16, id, seed);
        seen.add(JSON.stringify(line.map((n) => [n.step, n.pitch])));
        for (let b = 0; b < 4; b++) {
          const one = line.find((n) => n.step === b * 16)!;
          expect(one.pitch % 12).toBe(chords[b]![0]);
          expect(one.velocity).toBeGreaterThanOrEqual(0.8);
        }
        for (const n of line) {
          expect(n.pitch).toBeGreaterThanOrEqual(30);
          expect(n.pitch).toBeLessThanOrEqual(60);
          expect(n.step + n.length).toBeLessThanOrEqual(64);
        }
        // No two notes on the same step: a bass plays one note at a time.
        expect(new Set(line.map((n) => n.step)).size).toBe(line.length);
      }
    expect(seen.size).toBe(BASS_STYLES.length * 4);
  });

  it("sits on every kick in the funk styles, with octave pops and ghost notes", () => {
    const mel = beatMelody(beat, key, 16, 0);
    for (const id of ["electrofunk", "ghettotech", "soulwalk"] as const) {
      const line = bassFromBeat(mel, key, beat, 16, id, 0);
      const covered = (s: number) => line.some((n) => n.step <= s && s < n.step + n.length);
      beat.kick.forEach((k, s) => k && expect(covered(s)).toBe(true));
    }
    const funk = bassFromBeat(mel, key, beat, 16, "electrofunk", 0);
    expect(funk.some((n) => n.step < 16 && n.pitch === funk[0]!.pitch + 12)).toBe(true);
    expect(funk.some((n) => n.velocity < 0.5)).toBe(true);
    // Cold electro stays exact: no ghost notes, even level.
    const cold = bassFromBeat(mel, key, beat, 16, "coldelectro", 0);
    expect(cold.every((n) => n.velocity >= 0.8)).toBe(true);
  });

  it("can lock a bassline to Melody Match's own drum hits", () => {
    const hits = [0, 6, 10].map((step) => ({ step, kind: "kick", velocity: 0.9 }));
    const b = beatFromHits(hits, 16, 16);
    expect(b.steps).toBe(64);
    expect(b.kick[16 + 6]).toBe(true);
  });
});
