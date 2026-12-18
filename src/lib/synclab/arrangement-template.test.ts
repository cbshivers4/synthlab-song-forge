import { describe, expect, it } from "vitest";
import { captureArrangement, restoreArrangement } from "./arrangement-template";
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
