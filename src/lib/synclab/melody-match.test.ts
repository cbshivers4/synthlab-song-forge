import { describe, expect, it } from "vitest";
import { PHRASE_VOICES, PHRASE_VOICE_IDS, directedPhrase } from "./phrase-voices";
import {
  CHORD_STYLES,
  DRUM_STYLES,
  FX_STYLES,
  STAB_STYLES,
  arpeggio,
  barChords,
  chopPattern,
  drumSounds,
  withoutSounds,
  wordWindows,
  counterMelody,
  detectKey,
  drumPattern,
  fxPattern,
  melodyOf,
  padChords,
  pickMelodyTrack,
  scaleOf,
  stabs,
  vocalLine,
  type Melody,
} from "./melody-match";
import { airy, robotize, trimSilence } from "./robot-voice";
import { liveStarts } from "./melody-match-live";
import type { Track } from "./types";

const n = (step: number, pitch: number, length = 2) => ({ step, length, pitch, velocity: 0.8 });
// A minor: bar 1 outlines A-C-E, bar 2 outlines F-A-C.
const mel: Melody = {
  steps: 32,
  notes: [n(0, 69, 4), n(4, 72), n(8, 76, 4), n(14, 72), n(16, 77, 4), n(20, 72), n(24, 69, 4)],
};
const key = detectKey(mel.notes);
const inKey = (pitch: number) => scaleOf(key).includes(pitch % 12);

describe("melody match", () => {
  it("finds the key and a fitting chord for each bar", () => {
    expect(key).toEqual({ root: 9, minor: true });
    expect(barChords(mel, key, 16)).toEqual([
      [9, 0, 4],
      [5, 9, 0],
    ]);
  });

  it("matches the selected synth, otherwise the highest-playing one", () => {
    const t = (id: string, pitch: number, kind = "instrument") =>
      ({ id, name: id, kind, steps: 16, notes: [{ id, ...n(0, pitch) }] }) as unknown as Track;
    const tracks = [t("bass", 36), t("lead", 72), t("drum", 90, "drum")];
    expect(pickMelodyTrack(tracks, "bass")?.id).toBe("bass");
    expect(pickMelodyTrack(tracks, "drum")?.id).toBe("lead");
    expect(melodyOf({ steps: 16, notes: [{ id: "a", ...n(20, 60) }] }, 16).steps).toBe(32);
  });

  it("keeps every synth part inside the key and the loop", () => {
    for (const seed of [0, 1, 2, 3, 4, 5]) {
      const parts = [
        padChords(mel, key, 16),
        arpeggio(mel, key, 16, seed),
        counterMelody(mel, key, 16, seed),
        stabs(mel, key, 16, seed),
        fxPattern(mel, key, 16, seed),
      ];
      for (const part of parts) {
        expect(part.length).toBeGreaterThan(0);
        for (const note of part) {
          expect(inKey(note.pitch)).toBe(true);
          expect(note.step).toBeGreaterThanOrEqual(0);
          expect(note.step + note.length).toBeLessThanOrEqual(mel.steps);
        }
      }
    }
  });

  it("answers the melody with off-beat licks, accents and ghost notes, and funk drums get ghost taps", () => {
    // A melody that leaves room to answer: one short call at the top of each bar.
    const call: Melody = { steps: 32, notes: [n(0, 69), n(16, 72)] };
    for (const seed of [0, 1, 2, 3, 4, 5]) {
      const answer = counterMelody(call, key, 16, seed);
      // Syncopated: notes land on the 16ths between the 8th notes, not only on the grid.
      expect(answer.some((x) => x.step % 2 === 1)).toBe(true);
      // Played dynamics: loud landing notes and softer passing notes.
      expect(Math.max(...answer.map((x) => x.velocity))).toBeGreaterThan(0.9);
      expect(Math.min(...answer.map((x) => x.velocity))).toBeLessThan(0.7);
      // One line: notes never overlap.
      answer.forEach((x, i) =>
        expect(x.step + x.length).toBeLessThanOrEqual(answer[i + 1]?.step ?? call.steps),
      );
    }
    expect(
      new Set([0, 1, 2, 3].map((s) => JSON.stringify(counterMelody(mel, key, 16, s)))).size,
    ).toBe(4);
    const funk = drumPattern({ notes: [], steps: 32 }, 16, "funk", 0);
    expect(funk.some((h) => h.kind === "snare" && h.velocity <= 0.3)).toBe(true);
    expect(funk.some((h) => h.kind === "snare" && h.step === 4 && h.velocity >= 0.8)).toBe(true);
    // Stabbed chords carry the seventh and a quiet ghost chop.
    const stabbed = padChords(mel, key, 16, 2);
    expect(stabbed.some((c) => c.velocity <= 0.4)).toBe(true);
    expect(new Set(stabbed.filter((c) => c.step === 2).map((c) => c.pitch % 12)).size).toBe(3);
  });

  it("gives a different arpeggio and a different beat each time", () => {
    const sig = (x: unknown) => JSON.stringify(x);
    expect(sig(arpeggio(mel, key, 16, 0))).not.toBe(sig(arpeggio(mel, key, 16, 1)));
    expect(new Set([0, 1, 2, 3, 4, 5].map((s) => sig(stabs(mel, key, 16, s)))).size).toBe(6);
    expect(new Set([0, 1, 2, 3, 4, 5].map((s) => sig(fxPattern(mel, key, 16, s)))).size).toBe(6);
    expect(STAB_STYLES).toHaveLength(6);
    expect(FX_STYLES).toHaveLength(6);
    expect(stabs(mel, key, 16, 0).every((note) => note.length <= 2)).toBe(true);
    expect(fxPattern(mel, key, 16, 0).some((note) => note.length === 16)).toBe(true);
    expect(sig(drumPattern(mel, 16, "ghettotech", 0))).not.toBe(
      sig(drumPattern(mel, 16, "ghettotech", 1)),
    );
    expect(sig(drumPattern(mel, 16, "electro", 0))).not.toBe(
      sig(drumPattern(mel, 16, "ghettotech", 0)),
    );
  });

  it("ghetto tech drums keep the kick on every beat and stay inside the loop", () => {
    const hits = drumPattern(mel, 16, "ghettotech", 0);
    for (const beat of [0, 4, 8, 12, 16, 20, 24, 28])
      expect(hits.some((h) => h.kind === "kick" && h.step === beat)).toBe(true);
    expect(hits.every((h) => h.step >= 0 && h.step < mel.steps)).toBe(true);
    expect(new Set(hits.map((h) => `${h.step}:${h.kind}`)).size).toBe(hits.length);
  });

  it("turns the melody into one singable line", () => {
    const chordal: Melody = { steps: 16, notes: [n(0, 84, 1), n(0, 88, 1), n(1, 91, 1), n(8, 86)] };
    const line = vocalLine(chordal);
    expect(line.map((x) => x.step)).toEqual([0, 1, 8]);
    for (const note of line) {
      expect(note.pitch).toBeGreaterThanOrEqual(48);
      expect(note.pitch).toBeLessThanOrEqual(67);
    }
    // Same note names as the melody's top line, never overlapping the next note.
    expect(line.map((x) => x.pitch % 12)).toEqual([88 % 12, 91 % 12, 86 % 12]);
    expect(line[0]!.length).toBe(1);
    expect(line[1]!.length).toBeGreaterThanOrEqual(2);
  });

  it("repeats the vocal sample with each hit cut by the next", () => {
    const hits = chopPattern(32, 16, 0);
    expect(hits[0]!.step).toBe(0);
    expect(hits.length).toBeGreaterThan(8);
    hits.forEach((h, i) => expect(h.step + h.length).toBe(hits[i + 1]?.step ?? 32));
    expect(JSON.stringify(chopPattern(32, 16, 1))).not.toBe(JSON.stringify(hits));
  });
});

describe("robot voice", () => {
  it("puts any sound on one steady note", () => {
    const sr = 22050;
    const hz = 110.25; // 200 samples per cycle
    let seed = 1;
    const noise = Float32Array.from({ length: sr }, () => {
      seed = (seed * 16807) % 2147483647;
      return (seed / 2147483647) * 2 - 1;
    });
    const out = robotize(noise, sr, hz);
    expect(out.length).toBe(noise.length);
    const corr = (lag: number) => {
      let a = 0;
      let e = 0;
      for (let i = 4000; i < 16000; i++) {
        a += out[i]! * out[i + lag]!;
        e += out[i]! * out[i]!;
      }
      return a / e;
    };
    expect(corr(200)).toBeGreaterThan(0.6);
    expect(corr(137)).toBeLessThan(0.3);
  });

  it("cuts the silence around the words", () => {
    const d = new Float32Array(1000);
    for (let i = 400; i < 600; i++) d[i] = 0.5;
    const t = trimSilence(d, 1000);
    expect(t.length).toBeLessThan(260);
    expect(t.length).toBeGreaterThanOrEqual(200);
  });
});

describe("melody match additions", () => {
  it("gives chords another version on each seed, always in key", () => {
    const versions = [0, 1, 2, 3, 4, 5].map((s) => padChords(mel, key, 16, s));
    expect(versions[0]).toEqual(padChords(mel, key, 16));
    expect(new Set(versions.map((v) => JSON.stringify(v))).size).toBe(6);
    for (const v of versions) {
      expect(v.length).toBeGreaterThan(0);
      for (const c of v) {
        expect(inKey(c.pitch)).toBe(true);
        expect(c.step + c.length).toBeLessThanOrEqual(mel.steps);
      }
    }
    expect(CHORD_STYLES).toHaveLength(6);
  });

  it("offers sixteen drum styles, each with its own beat and a kick", () => {
    expect(DRUM_STYLES).toHaveLength(16);
    const lanes = (id: (typeof DRUM_STYLES)[number]["id"]) =>
      JSON.stringify(
        drumPattern({ notes: [], steps: 16 }, 16, id).filter((h) =>
          ["kick", "snare", "clap", "hat"].includes(h.kind),
        ),
      );
    expect(new Set(DRUM_STYLES.map((s) => lanes(s.id))).size).toBe(16);
    for (const s of DRUM_STYLES)
      expect(drumPattern(mel, 16, s.id).some((h) => h.kind === "kick")).toBe(true);
    // Techno and disco keep the kick on every beat; reggaeton plays its off-beat snare.
    for (const id of ["techno", "disco"] as const)
      for (const step of [0, 4, 8, 12])
        expect(drumPattern(mel, 16, id).some((h) => h.kind === "kick" && h.step === step)).toBe(
          true,
        );
    expect(drumPattern(mel, 16, "reggaeton").some((h) => h.kind === "snare" && h.step === 3)).toBe(
      true,
    );
  });

  it("sends an accent as a direction and offers only listed voices", () => {
    expect(directedPhrase("Work it")).toBe("Work it");
    expect(directedPhrase("Work it", "Jamaican")).toBe("[strong Jamaican accent] Work it");
    expect(new Set(PHRASE_VOICE_IDS).size).toBe(PHRASE_VOICES.length);
    expect(PHRASE_VOICES.filter((v) => v.group === "Women")).toHaveLength(10);
    expect(PHRASE_VOICES.filter((v) => v.group === "Men")).toHaveLength(12);
  });

  it("splits a beat into its separate drum sounds", () => {
    const beat = drumPattern(mel, 16, "ghettotech", 0);
    const sounds = drumSounds(beat);
    expect(sounds.map((s) => s.kind)).toContain("kick");
    expect(sounds.map((s) => s.kind)).toContain("hat");
    // Every hit belongs to exactly one sound, and a sound holds only its own hits.
    expect(sounds.reduce((n, s) => n + s.hits.length, 0)).toBe(beat.length);
    for (const s of sounds) expect(s.hits.every((h) => h.kind === s.kind)).toBe(true);
    expect(withoutSounds(beat, ["kick"]).some((h) => h.kind === "kick")).toBe(false);
    expect(withoutSounds(beat, ["kick"]).length).toBe(
      beat.length - sounds.find((s) => s.kind === "kick")!.hits.length,
    );
  });

  it("shares typed words across the melody's notes in order", () => {
    expect(wordWindows(2, 4)).toEqual([
      [0, 0.5],
      [0.5, 1],
      [1, 1.5],
      [1.5, 2],
    ]);
    // More notes than the words can fill: the words start again.
    const w = wordWindows(0.4, 5);
    expect(w).toHaveLength(5);
    expect(w[2]).toEqual(w[0]);
    expect(wordWindows(0, 4)).toEqual([]);
  });

  it("adds breath only while the voice sounds", () => {
    const voice = new Float32Array(20000);
    for (let i = 0; i < 1000; i++) voice[i] = Math.sin(i / 8) * 0.5;
    expect(airy(voice, 44100, 0)).toBe(voice);
    const out = airy(voice, 44100, 1);
    let changed = 0;
    for (let i = 0; i < 1000; i++) changed += Math.abs(out[i]! - voice[i]!);
    expect(changed).toBeGreaterThan(1);
    // long after the voice has stopped there is no hiss left
    expect(Math.abs(out[19999]!)).toBeLessThan(0.001);
  });

  it("starts a changed voice at the song's current position, not at the next loop", () => {
    // Scheduler has queued step 40 for t=10; each step lasts 0.1 s; we are at step 36.
    const clock = { step: 40, time: 10, dur: 0.1 };
    const starts = liveStarts(clock, 9.6, 32, 3.2);
    expect(starts[0]!.delay).toBe(0);
    expect(starts[0]!.offset).toBeCloseTo(0.4);
    expect(starts[0]!.length).toBeCloseTo(2.8);
    expect(starts).toHaveLength(1);
    // The loop start at step 32 was already queued when we are at step 30: start it too.
    const early = liveStarts({ step: 34, time: 10, dur: 0.1 }, 9.6, 32, 3.2);
    expect(early).toHaveLength(2);
    expect(early[1]!.offset).toBe(0);
    expect(early[1]!.delay).toBeCloseTo(0.2);
  });
});
