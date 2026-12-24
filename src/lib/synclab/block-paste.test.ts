import { describe, expect, it } from "vitest";
import { copyPartSpan, noteCopy, pasteEndStep, pasteTrackContent } from "./arrangement-edit";
import { notesInRegion, regionsOf } from "./note-cuts";
import { cutTrackMaterial } from "./workflow";
import type { Track } from "./types";

const pad = {
  id: "k",
  name: "Kick",
  kind: "kick" as const,
  volume: 1,
  pan: 0,
  pitch: 0,
  decay: 0.5,
  muted: false,
  solo: false,
  steps: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
};
const base: Track = {
  id: "d",
  name: "Kick",
  kind: "drum",
  color: "grey",
  volume: 0.7,
  pan: 0,
  muted: false,
  solo: false,
  armed: false,
  frozen: false,
  hidden: false,
  input: "none",
  bus: "master",
  steps: 16,
  clips: [],
  pads: [pad],
};
// Eight separate 1-bar blocks across bars 1-8 (16 steps per bar).
const eightBlocks: Track = {
  ...base,
  patternRegion: [0, 128],
  cuts: [16, 32, 48, 64, 80, 96, 112],
};

describe("pasting copied blocks keeps them separate", () => {
  const melody: Track = {
    ...base,
    name: "MODULAR BASS · DETROIT MOTOR CITY",
    kind: "instrument",
    pads: undefined,
    steps: 64,
    cuts: [64],
    notes: [0, 16, 32, 48].map((step) => ({
      id: `melody-${step}`,
      step,
      pitch: 36,
      length: 4,
      velocity: 0.8,
      recordedEnd: 64,
    })),
  };
  const blocks = (t: Track) =>
    regionsOf(t.cuts, t.steps).filter((region) => notesInRegion(t.notes ?? [], region).length);
  it("an absolute generator melody pasted twice at its end stays in three separate blocks", () => {
    const first = pasteTrackContent(melody, melody, pasteEndStep(melody, 0.125), 0.125);
    const next = pasteTrackContent(first, melody, pasteEndStep(first, 0.125), 0.125);
    expect(blocks(first)).toEqual([
      [0, 64],
      [64, 128],
    ]);
    expect(blocks(next)).toEqual([
      [0, 64],
      [64, 128],
      [128, 192],
    ]);
    expect(next.notes?.map((n) => n.step)).toEqual([
      0, 16, 32, 48, 64, 80, 96, 112, 128, 144, 160, 176,
    ]);
  });
  it("an uncut repeating melody gets separate outer boundaries when pasted", () => {
    const repeating = {
      ...melody,
      cuts: [],
      notes: melody.notes!.map(({ recordedEnd: _end, ...n }) => n),
    };
    const copy = noteCopy(repeating, [0, 64])!;
    const next = pasteTrackContent(repeating, { ...repeating, notes: copy.notes }, 64, 0.125, {
      origin: 0,
      length: 64,
      shownEnd: 64,
    });
    expect(blocks(next)).toEqual([
      [0, 64],
      [64, 128],
    ]);
  });
  it("pasting a boxed melody preserves the outer edges without an interior cut", () => {
    const copy = copyPartSpan(melody, [16, 32], 0.125);
    const next = pasteTrackContent(melody, copy.track, 64, 0.125, { origin: 16, length: 16 });
    expect(blocks(next)).toEqual([
      [0, 64],
      [64, 80],
    ]);
  });
  it("eight copied 1-bar blocks paste as eight 1-bar blocks, not one long block", () => {
    const next = pasteTrackContent(eightBlocks, eightBlocks, 128, 0.125);
    const pastedCuts = next.cuts!.filter((c) => c >= 128 && c <= 256);
    expect(pastedCuts).toEqual([128, 144, 160, 176, 192, 208, 224, 240, 256]);
  });
  it("a copied 2-bar block made of two 1-bar blocks keeps its middle cut", () => {
    const { track } = copyPartSpan(eightBlocks, [32, 64], 0.125);
    const next = pasteTrackContent(eightBlocks, track, 128, 0.125);
    expect(next.cuts!.filter((c) => c >= 128)).toEqual([128, 144, 160]);
  });
});

describe("copying only the boxed blocks", () => {
  it("a box over bars 3-4 copies just those 2 bars of hits", () => {
    const { track, span } = copyPartSpan(eightBlocks, [32, 64], 0.125);
    expect(span).toEqual([32, 64]);
    const next = pasteTrackContent(base, track, 0, 0.125);
    expect(next.patternRegion).toEqual([0, 32]);
    expect(next.pads![0]!.steps.slice(0, 32).filter((v) => v > 0).length).toBe(8);
  });
  it("cutting a boxed 4-bar group only empties those 4 bars", () => {
    const { patch, span } = cutTrackMaterial(eightBlocks, 120, 8, undefined, [0, 64]);
    expect(span).toEqual([0, 64]);
    const steps = patch.pads![0]!.steps;
    expect(steps.slice(0, 64).some((v) => v > 0)).toBe(false);
    expect(steps.slice(64, 128).filter((v) => v > 0).length).toBe(16);
  });
  it("a boxed synth part copies only the notes inside it", () => {
    const synth: Track = {
      ...base,
      kind: "instrument",
      pads: undefined,
      steps: 64,
      cuts: [16, 32],
      notes: [
        { id: "a", pitch: 60, step: 0, length: 4, velocity: 0.8 },
        { id: "b", pitch: 62, step: 20, length: 4, velocity: 0.8 },
        { id: "c", pitch: 64, step: 40, length: 4, velocity: 0.8 },
      ],
    };
    const { track } = copyPartSpan(synth, [16, 32], 0.125);
    expect(track.notes!.map((n) => n.pitch)).toEqual([62]);
  });
});

describe("studio tool outputs paste as independent blocks", () => {
  const noteTrack = (name: string, kind: Track["kind"], absolute: boolean): Track => ({
    ...base,
    name,
    kind,
    pads: undefined,
    steps: 16,
    notes: [0, 4, 8, 12].map((step) => ({
      id: `${name}-${step}`,
      step,
      length: 1,
      pitch: 60,
      velocity: 0.8,
      ...(absolute ? { recordedEnd: 16 } : {}),
    })),
  });
  it.each([
    ["Melody Match synth", "instrument", false],
    ["Live Keys", "instrument", true],
    ["Pad Sampler notes", "sampler", true],
  ] as const)("%s keeps repeated end pastes in separate note blocks", (name, kind, absolute) => {
    const source = noteTrack(name, kind, absolute);
    const copy = noteCopy(source, [0, 16]);
    const copied = { ...source, notes: copy?.notes ?? source.notes };
    const opts = { origin: 0, length: 16, shownEnd: 16 };
    const first = pasteTrackContent(source, copied, pasteEndStep(source, 0.125), 0.125, opts);
    const next = pasteTrackContent(first, copied, pasteEndStep(first, 0.125), 0.125, opts);
    expect(
      regionsOf(next.cuts, next.steps).filter(
        (region) => notesInRegion(next.notes ?? [], region).length,
      ),
    ).toEqual([
      [0, 16],
      [16, 32],
      [32, 48],
    ]);
    expect(next.notes).toHaveLength(12);
  });
  it.each(["Melody Match drums", "Live Drummer"])(
    "%s keeps repeated end pastes in separate drum blocks",
    (name) => {
      const source: Track = { ...base, name, patternRegion: [0, 16] };
      const first = pasteTrackContent(source, source, pasteEndStep(source, 0.125), 0.125);
      const next = pasteTrackContent(first, source, pasteEndStep(first, 0.125), 0.125);
      expect(next.cuts?.filter((c) => c > 0)).toEqual([16, 32, 48]);
      expect(next.pads?.[0]?.steps.filter((v) => v > 0)).toHaveLength(12);
    },
  );
  it.each([
    ["Melody Match vocal", "audio"],
    ["Pad Sampler audio take", "sampler"],
    ["Generate Stem", "audio"],
  ] as const)("%s keeps copied audio as independent clips", (name, kind) => {
    const source: Track = {
      ...base,
      name,
      kind,
      pads: undefined,
      clips: [{ id: "tool-audio", name, start: 0, duration: 2, length: 2, peaks: [0.5] }],
      ...(kind === "sampler" ? { printedAudio: true } : {}),
    };
    const first = pasteTrackContent(source, source, pasteEndStep(source, 0.125), 0.125);
    const next = pasteTrackContent(first, source, pasteEndStep(first, 0.125), 0.125);
    expect(next.clips?.map((c) => c.start)).toEqual([0, 16, 32]);
    expect(new Set(next.clips?.map((c) => c.id)).size).toBe(3);
    expect(next.clips?.map((c) => c.length)).toEqual([2, 2, 2]);
    expect(next.clipView).toBe("wave");
  });
});
