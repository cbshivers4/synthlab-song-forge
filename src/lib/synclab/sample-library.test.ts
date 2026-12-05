import { describe, expect, it } from "vitest";
import { SAMPLE_CATEGORIES, SAMPLE_LIBRARY, normalizePeak, soundsIn } from "./sample-library";

describe("built-in sound library", () => {
  it("sorts sounds, music and voices into categories, each well stocked", () => {
    for (const cat of SAMPLE_CATEGORIES)
      expect(soundsIn(cat).length, cat).toBeGreaterThanOrEqual(6);
    expect(SAMPLE_CATEGORIES).toEqual(expect.arrayContaining(["Music Loops", "Voices", "Club"]));
    expect(SAMPLE_LIBRARY.length).toBeGreaterThanOrEqual(85);
  });
  it("gives every sound its own id and name", () => {
    expect(new Set(SAMPLE_LIBRARY.map((s) => s.id)).size).toBe(SAMPLE_LIBRARY.length);
    expect(new Set(SAMPLE_LIBRARY.map((s) => s.name)).size).toBe(SAMPLE_LIBRARY.length);
  });
  it("has a dozen club samples for the DJ Decks", () => {
    expect(soundsIn("Club")).toHaveLength(12);
  });
  it("loops are whole bars at 120 BPM so they repeat cleanly", () => {
    const loops = SAMPLE_LIBRARY.filter((s) => s.loop);
    expect(loops.length).toBeGreaterThanOrEqual(8);
    for (const l of loops) expect(l.seconds % 2, l.name).toBe(0);
  });
  it("labels synthesized voices honestly", () => {
    for (const s of soundsIn("Voices")) expect(s.name, s.name).toMatch(/Synth|Robot|Whisper/);
  });
  it("evens out loudness", () => {
    const d = new Float32Array([0.1, -0.3, 0.2]);
    normalizePeak(d, 0.9);
    expect(Math.max(...d.map(Math.abs))).toBeCloseTo(0.9, 5);
  });
});
