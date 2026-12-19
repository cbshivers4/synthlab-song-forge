import { describe, expect, it } from "vitest";
import {
  bridgeRoots,
  makeBridgeMusic,
  bridgeMusicNotes,
  bridgeMusicOff,
  BRIDGE_MUSIC_STYLES,
} from "./bridge-music";
import type { SongSection, Track } from "./types";
const part: SongSection = { id: "b", name: "BRIDGE", start: 64, length: 32, color: "#fff" };
const source = (notes: Track["notes"], steps = 16) =>
  ({ id: "s", kind: "instrument", notes, steps }) as Track;
describe("new matching bridge music", () => {
  it("replaces only the bridge bass choice and preserves other track choices", () => {
    const tracks = [
      { id: "old", kind: "instrument", name: "Bass" },
      { id: "new", kind: "instrument", name: "Bridge bassline" },
      { id: "keys", kind: "instrument", name: "Keys" },
      { id: "drums", kind: "drum", name: "Drums" },
    ] as Track[];
    const p = { ...part, off: ["keys", "new"] };
    expect(bridgeMusicOff(tracks, p, "bass", "new")).toEqual(["keys", "old"]);
    expect(bridgeMusicOff(tracks, p, "melody", "new")).toEqual(["keys"]);
    expect(p.off).toEqual(["keys", "new"]);
  });
  it("matches looping recorded music roots at the bridge position", () => {
    const t = source([{ id: "a", step: 0, length: 8, pitch: 57, velocity: 1 }]);
    expect(bridgeRoots(t, part, 16, 0)).toEqual([9, 9]);
    expect(makeBridgeMusic(t, part, 16, "electro", "bass", 0, 0).notes?.[0]?.pitch).toBe(45);
  });
  it("does not wrap absolute takes and reads the bridge's actual notes", () => {
    const t = source([
      { id: "a", step: 0, length: 4, pitch: 60, velocity: 1, recordedEnd: 4 },
      { id: "b", step: 64, length: 8, pitch: 62, velocity: 1, recordedEnd: 72 },
      { id: "c", step: 80, length: 8, pitch: 65, velocity: 1, recordedEnd: 88 },
    ]);
    expect(bridgeRoots(t, part, 16, 0)).toEqual([2, 5]);
  });
  it("offers distinct bass and music choices without exceeding the bridge in any meter", () => {
    for (const style of BRIDGE_MUSIC_STYLES)
      for (const kind of ["bass", "melody"] as const) {
        const patterns = [0, 1, 2].map((choice) =>
          makeBridgeMusic(undefined, { ...part, length: 24 }, 12, style.id, kind, choice, 7),
        );
        expect(new Set(patterns.map((p) => JSON.stringify(p.notes))).size).toBe(3);
        for (const p of patterns) {
          expect(p.notes?.length).toBeGreaterThan(0);
          expect(p.notes?.every((n) => n.step >= 0 && n.step + n.length <= 24)).toBe(true);
        }
      }
  });
  it("places editable notes only inside the bridge and leaves source recordings untouched", () => {
    const t = source([{ id: "a", step: 0, length: 8, pitch: 57, velocity: 1 }]);
    const before = JSON.stringify(t);
    const notes = bridgeMusicNotes(
      makeBridgeMusic(t, part, 16, "house", "melody", 0, 0),
      part,
      "melody",
    );
    expect(
      notes.every((n) => n.step >= 64 && n.step + n.length <= 96 && n.recordedEnd === 96),
    ).toBe(true);
    expect(JSON.stringify(t)).toBe(before);
  });
});
