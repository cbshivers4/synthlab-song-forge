import { describe, expect, it, vi } from "vitest";
import {
  acidAccent,
  acidGesture,
  acidSequenceOf,
  acidStepOffsets,
  applyAcidSequence,
  emptyAcidPattern,
} from "./acid-pattern";
import { defaultPatch } from "./presets";
import { OFFLINE_LIVE, scheduleStep } from "./schedule-step";
import type { Track, Transport } from "./types";
const track = (): Track => ({
  id: "acid",
  name: "ACID BASS",
  kind: "instrument",
  steps: 16,
  color: "grey",
  volume: 0.8,
  pan: 0,
  muted: false,
  solo: false,
  armed: false,
  frozen: false,
  hidden: false,
  input: "none",
  bus: "master",
  patch: defaultPatch(),
  notes: [],
});
const written = () => {
  const p = emptyAcidPattern();
  p.steps[0] = { pitch: 36, gate: "note", accent: true, slide: true };
  p.steps[1] = { pitch: 48, gate: "note", accent: false, slide: false };
  p.steps[2] = { pitch: 36, gate: "tie", accent: false, slide: false };
  return p;
};
describe("303 pattern memories", () => {
  it("reads existing notes without changing a saved track", () => {
    const t = track();
    t.notes = [{ id: "old", step: 0, pitch: 42, length: 1.25, velocity: 1 }];
    const before = JSON.stringify(t);
    const seq = acidSequenceOf(t);
    expect(seq.patterns).toHaveLength(64);
    expect(seq.patterns[0]?.steps[0]).toEqual({
      pitch: 42,
      gate: "note",
      accent: true,
      slide: true,
    });
    expect(JSON.stringify(t)).toBe(before);
  });
  it("writes rests and ties as one held note rather than doubled attacks", () => {
    const t = track();
    const seq = acidSequenceOf(t);
    seq.patterns[0] = written();
    const next = applyAcidSequence(t, seq);
    expect(next.notes).toHaveLength(2);
    expect(next.notes?.map((n) => [n.step, n.length, n.velocity])).toEqual([
      [0, 1, 1],
      [1, 2, 0.7],
    ]);
  });
  it("uses 1–16 steps and chains unequal lengths in the chosen order", () => {
    const t = track();
    const seq = acidSequenceOf(t);
    seq.patterns[0] = { ...written(), length: 7 };
    seq.patterns[9] = { ...written(), length: 3 };
    seq.chain = [9, 0, 9];
    seq.chained = true;
    const next = applyAcidSequence(t, seq);
    expect(next.steps).toBe(13);
    expect(next.notes?.map((n) => n.step)).toEqual([0, 1, 3, 4, 10, 11]);
    expect(new Set(next.notes?.map((n) => n.id)).size).toBe(6);
    expect(applyAcidSequence(t, { ...seq, chained: false }).steps).toBe(7);
  });
  it("retains later material and every absolute captured note", () => {
    const t = track();
    t.steps = 64;
    t.notes = [
      { id: "later", step: 32, pitch: 60, length: 1, velocity: 0.5 },
      { id: "take", step: 0, pitch: 72, length: 1, velocity: 0.8, recordedEnd: 16 },
    ];
    const seq = acidSequenceOf(t);
    seq.patterns[0] = written();
    const next = applyAcidSequence(t, seq);
    expect(next.notes).toEqual(expect.arrayContaining(t.notes));
    expect(next.steps).toBe(64);
  });
  it("replaces old managed chain notes without leaving ghost notes", () => {
    const t = track();
    const seq = acidSequenceOf(t);
    seq.patterns[0] = written();
    seq.chain = [0, 0];
    seq.chained = true;
    const chained = { ...t, ...applyAcidSequence(t, seq) };
    const shorter = applyAcidSequence(chained, { ...chained.acidSequence!, chained: false });
    expect(shorter.steps).toBe(16);
    expect(shorter.notes).toHaveLength(2);
  });
  it("lights only actual occurrences of the viewed memory in a chain", () => {
    const seq = acidSequenceOf(track());
    seq.patterns[0] = { ...written(), length: 7 };
    seq.chain = [0, 1, 0];
    seq.chained = true;
    expect(acidStepOffsets(seq)).toEqual([0, 23]);
    expect(acidStepOffsets({ ...seq, selected: 63 })).toEqual([]);
  });
  it("survives JSON save/open with memories, chain and tone intact", () => {
    const t = track();
    const seq = acidSequenceOf(t);
    seq.patterns[63] = written();
    seq.selected = 63;
    seq.chain = [63, 0];
    seq.chained = true;
    const next = {
      ...t,
      ...applyAcidSequence(t, seq),
      patch: { ...t.patch!, acidTone: { accent: 0.7 } },
    };
    const reopened: Track = JSON.parse(JSON.stringify(next));
    expect(acidSequenceOf(reopened)).toEqual(next.acidSequence);
    expect(reopened.notes).toEqual(next.notes);
    expect(reopened.patch?.acidTone?.accent).toBe(0.7);
  });
});
describe("303 sound gestures", () => {
  it("joins slides into one voice and does not retrigger its destination", () => {
    const t = track();
    const seq = acidSequenceOf(t);
    seq.patterns[0] = written();
    const notes = applyAcidSequence(t, seq).notes!;
    expect(acidGesture(notes, notes[0]!, 16)).toEqual({
      length: 3,
      pitches: [{ step: 1, pitch: 48 }],
    });
    expect(acidGesture(notes, notes[1]!, 16)).toBeNull();
  });
  it("rests break slides and an initial tie remains silent", () => {
    const t = track();
    const seq = acidSequenceOf(t);
    const p = written();
    p.steps[0]!.gate = "tie";
    p.steps[1]!.slide = true;
    p.steps[2]!.gate = "rest";
    p.steps[3] = { pitch: 60, gate: "note", accent: false, slide: false };
    seq.patterns[0] = p;
    const notes = applyAcidSequence(t, seq).notes!;
    expect(notes.map((n) => n.step)).toEqual([1, 3]);
    expect(acidGesture(notes, notes[0]!, 16)?.pitches).toEqual([]);
  });
  it("shares slide scheduling with live playback and offline export", () => {
    const t = track();
    const seq = acidSequenceOf(t);
    seq.patterns[0] = written();
    const next = { ...t, ...applyAcidSequence(t, seq) };
    const engine = {
      tempo: 0,
      playNote: vi.fn(),
      playDrum: vi.fn(),
      playClip: vi.fn(),
      playSample: vi.fn(),
      playClick: vi.fn(),
      setPitchBend: vi.fn(),
      setModWheel: vi.fn(),
    };
    const tp = {
      bpm: 120,
      bars: 4,
      playing: true,
      loop: true,
      loopStart: 0,
      loopEnd: 64,
      swing: 0,
      metronome: false,
    } as Transport;
    scheduleStep(engine as never, [next], tp, 0, 0, OFFLINE_LIVE);
    scheduleStep(engine as never, [next], tp, 1, 0.125, OFFLINE_LIVE);
    expect(engine.playNote).toHaveBeenCalledTimes(1);
    expect(engine.playNote).toHaveBeenCalledWith("acid", next.patch, 36, 0.375, 1, 0, [
      { time: 0.125, pitch: 48 },
    ]);
  });
  it("accent changes brightness and level only on accented notes in explicit 303 mode", () => {
    const old = defaultPatch();
    expect(acidAccent(old, 1)).toEqual({ gain: 1, envelope: 1 });
    const next = { ...old, acidTone: { accent: 1 } };
    expect(acidAccent(next, 0.7)).toEqual({ gain: 1, envelope: 1 });
    expect(acidAccent(next, 1)).toEqual({ gain: 1.35, envelope: 2.5 });
  });
});
