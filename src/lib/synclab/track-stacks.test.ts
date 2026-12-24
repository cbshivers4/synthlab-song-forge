import { describe, expect, it } from "vitest";
import {
  commitStackFader,
  moveStackFader,
  stackTrackOrder,
  visibleStackTracks,
} from "./track-stacks";
import type { Track, TrackFolder } from "./types";
const track = (id: string, volume = 1, folderId?: string) =>
  ({
    id,
    volume,
    folderId,
    bus: "drums",
    vca: "A",
    plugins: [],
    notes: [{ pitch: 60 }],
  }) as unknown as Track;
const folder: TrackFolder = { id: "stack", name: "DRUMS", color: "#555555", collapsed: false };
describe("Track Stacks", () => {
  it("groups distant members together without dropping or duplicating tracks", () => {
    const tracks = [track("a", 1, "stack"), track("other"), track("b", 1, "stack"), track("last")];
    expect(stackTrackOrder(tracks).map((t) => t.id)).toEqual(["a", "b", "other", "last"]);
    expect(stackTrackOrder(tracks)[1]).toBe(tracks[2]);
  });
  it("collapse hides only members without changing their sound or data", () => {
    const tracks = [track("a", 1, "stack"), track("other")];
    expect(visibleStackTracks(tracks, [{ ...folder, collapsed: true }])).toEqual([tracks[1]]);
    expect(visibleStackTracks(tracks, [folder])).toEqual(tracks);
    expect(tracks[0]!.volume).toBe(1);
  });
  it("one shared fader moves member faders proportionally and leaves other tracks and routing intact", () => {
    const tracks = [track("a", 0.8, "stack"), track("b", 0.4, "stack"), track("other", 0.7)];
    const next = moveStackFader(tracks, folder, 0.5);
    expect(next.tracks[0]!.volume).toBeCloseTo(0.4);
    expect(next.tracks[1]!.volume).toBeCloseTo(0.2);
    expect(next.tracks[2]!.volume).toBe(0.7);
    expect(next.tracks[0]!.plugins).toBe(tracks[0]!.plugins);
    expect(next.tracks[0]!.notes).toBe(tracks[0]!.notes);
    expect(next.tracks[0]!.bus).toBe("drums");
    expect(next.tracks[0]!.vca).toBe("A");
    expect(next.tracks[2]).toBe(tracks[2]);
  });
  it("zero then reset restores balance even after a saved JSON round trip", () => {
    const zero = moveStackFader([track("a", 0.8, "stack"), track("b", 0.3, "stack")], folder, 0);
    expect(zero.tracks.map((t) => t.volume)).toEqual([0, 0]);
    const reopened = JSON.parse(JSON.stringify(zero)) as typeof zero;
    const reset = moveStackFader(reopened.tracks, reopened.folder, 1);
    expect(reset.tracks[0]!.volume).toBeCloseTo(0.8);
    expect(reset.tracks[1]!.volume).toBeCloseTo(0.3);
  });
  it("respects a member's manual level change and keeps a silent member silent", () => {
    const down = moveStackFader(
      [track("a", 0.8, "stack"), track("silent", 0, "stack")],
      folder,
      0.5,
    );
    down.tracks[0] = { ...down.tracks[0]!, volume: 0.1 };
    const up = moveStackFader(down.tracks, down.folder, 1);
    expect(up.tracks[0]!.volume).toBeCloseTo(0.2);
    expect(up.tracks[1]!.volume).toBe(0);
  });
  it("raising a stack never wakes up a member set to silence", () => {
    const up = moveStackFader([track("silent", 0, "stack")], folder, 1.2);
    expect(up.tracks[0]!.volume).toBe(0);
  });
  it("a queued fader move keeps a newer collapse/rename and never recreates a removed stack", () => {
    const moved = moveStackFader([track("a", 1, "stack")], folder, 0.5);
    const updated = commitStackFader(
      [{ ...folder, name: "NEW NAME", collapsed: true }],
      moved.folder,
    );
    expect(updated[0]!.collapsed).toBe(true);
    expect(updated[0]!.name).toBe("NEW NAME");
    expect(updated[0]!.volume).toBe(0.5);
    expect(commitStackFader([], moved.folder)).toEqual([]);
  });
});
