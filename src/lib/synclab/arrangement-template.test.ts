import { describe, expect, it } from "vitest";
import { arrangementSummary, captureArrangement, restoreArrangement } from "./arrangement-template";
import { atSongEnd, nextPlayStep } from "./recording-region";
import type { Track, Transport, SongSection } from "./types";

const tracks = [
  { id: "bass", name: "BASS", kind: "instrument", notes: [{ step: 0, pitch: 36, length: 4 }] },
  { id: "drums", name: "DRUMS", kind: "drum" },
] as Track[];
const sections: SongSection[] = [
  { id: "intro", name: "INTRO", start: 0, length: 32, color: "grey", off: ["bass"] },
  {
    id: "bridge",
    name: "BRIDGE",
    start: 32,
    length: 16,
    color: "blue",
    off: ["drums"],
    transpose: -12,
  },
];
const transport = { bars: 8, fadeInBars: 2, fadeOutBars: 4 } as Transport;
let id = 0;
describe("arrangement templates", () => {
  it("lists every saved part and the full song length", () => {
    const saved = captureArrangement(tracks, sections, transport, 16);
    expect(arrangementSummary(saved)).toEqual({
      parts: 2,
      bars: 8,
      names: ["INTRO 2", "BRIDGE 1"],
    });
    // A part that runs past the saved bar count still counts toward the length.
    const long = { ...saved, bars: 1 };
    expect(arrangementSummary(long).bars).toBe(3);
  });
  it("plays the full saved length instead of retaining the previous short loop", () => {
    const saved = captureArrangement(tracks, sections, transport, 16);
    const done = restoreArrangement(saved, tracks, 16, () => `new-${++id}`);
    const previous = { bars: 4, loop: true, loopStart: 16, loopEnd: 32 };
    const playback = { ...previous, ...done };
    expect(playback).toMatchObject({ bars: 8, loop: false, loopStart: 0, loopEnd: 128 });
    expect(nextPlayStep(31, playback)).toBe(32);
    expect(nextPlayStep(127, playback)).toBe(128);
    expect(atSongEnd(127, playback)).toBe(false);
    expect(atSongEnd(128, playback)).toBe(true);
  });
  it("extends playback through the final part of an older template with a short bar count", () => {
    const saved = captureArrangement(tracks, sections, { ...transport, bars: 1 }, 16);
    const done = restoreArrangement(saved, tracks, 12, () => `new-${++id}`);
    expect(done).toMatchObject({ bars: 3, loop: false, loopStart: 0, loopEnd: 36 });
  });
  it("keeps part lengths, switches, bridge pitch and fades without storing music", () => {
    const saved = captureArrangement(tracks, sections, transport, 16);
    const restored = restoreArrangement(saved, tracks, 16, () => `new-${++id}`);
    expect(restored.sections.map(({ id: _id, ...part }) => part)).toEqual(
      sections.map(({ id: _id, ...part }) => part),
    );
    expect(restored).toMatchObject({ bars: 8, fadeInBars: 2, fadeOutBars: 4, missing: [] });
    expect(saved.tracks[0]).not.toHaveProperty("notes");
    expect(restored.sections[0]?.id).not.toBe("intro");
    restored.sections[0]?.off?.push("drums");
    expect(saved.sections[0]?.off).toEqual(["bass"]);
  });
  it("matches new channel IDs by name before falling back to role, once per channel", () => {
    const saved = captureArrangement(tracks, sections, transport, 16);
    const renamed = [
      { id: "new-drums", name: "808 KIT", kind: "drum" },
      { id: "new-bass", name: "BASS", kind: "instrument" },
    ] as Track[];
    const done = restoreArrangement(saved, renamed, 16, () => `new-${++id}`);
    expect(done.sections.map((p) => p.off)).toEqual([["new-bass"], ["new-drums"]]);
    expect(renamed).toHaveLength(2);
  });
  it("retains bar positions in another meter and reports missing channels", () => {
    const saved = captureArrangement(tracks, sections, transport, 16);
    const done = restoreArrangement(saved, [tracks[0]!], 12, () => `new-${++id}`);
    expect(done.sections.map((p) => [p.start, p.length, p.off])).toEqual([
      [0, 24, ["bass"]],
      [24, 12, []],
    ]);
    expect(done.missing).toEqual(["DRUMS"]);
  });
});
