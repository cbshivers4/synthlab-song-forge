import { describe, expect, it } from "vitest";
import {
  barsLabel,
  clearAllHits,
  drumLengthOptions,
  dropHitsOutsideBlock,
  drumLoopLengthPatch,
  regionForDrumEdit,
  regionForDrumLength,
  trimSilentDrumOverhang,
  unrollDrumBeat,
} from "./drum-roll-length";
import type { Track } from "./types";

const drum = (steps: number, hits: number[], cuts?: number[]): Track =>
  ({
    id: "t",
    name: "SNARE",
    kind: "drum",
    steps,
    cuts,
    pads: [
      {
        id: "p",
        name: "Snare",
        kind: "snare",
        volume: 1,
        pan: 0,
        pitch: 0,
        decay: 1,
        muted: false,
        solo: false,
        steps: Array.from({ length: steps }, (_, i) => (hits.includes(i) ? 1 : 0)),
      },
    ],
  }) as unknown as Track;

describe("drum roll length", () => {
  it("counts in bars like the timeline", () => {
    expect(barsLabel(16, 16)).toBe("1 bar");
    expect(barsLabel(64, 16)).toBe("4 bars");
    expect(barsLabel(65, 16)).toBe("4 bars + 1 step");
  });

  it("never offers more bars than the song has", () => {
    expect(drumLengthOptions(16, 8, 16).map((o) => o.steps)).toEqual([16, 32, 64, 128]);
    expect(drumLengthOptions(16, 12, 16).map((o) => o.steps)).toEqual([16, 32, 64, 128, 192]);
  });

  it("trims a silent stray step so a 4-bar snare shows 4 bars", () => {
    const fixed = trimSilentDrumOverhang(drum(65, [4, 12, 60], [65]), 16);
    expect(fixed?.steps).toBe(64);
    expect(fixed?.pads?.[0]?.steps.length).toBe(64);
    expect(fixed?.cuts).toEqual([64]);
  });

  it("keeps a stray step that holds a hit", () => {
    expect(trimSilentDrumOverhang(drum(65, [4, 64]), 16)).toBeNull();
    expect(trimSilentDrumOverhang(drum(64, [4]), 16)).toBeNull();
  });
});

describe("drum block edits", () => {
  it("a 4-bar block of a 16-bar beat keeps only its 4 bars of notes", () => {
    const t = { ...drum(256, [4, 12, 70, 100, 200]), patternRegion: [0, 64] as [number, number] };
    const fixed = dropHitsOutsideBlock(t);
    expect(fixed?.steps).toBe(64);
    const hits = fixed!.pads![0]!.steps.flatMap((v, i) => (v > 0 ? [i] : []));
    expect(hits).toEqual([4, 12]);
  });

  it("leaves a beat alone when nothing hides past its block", () => {
    expect(
      dropHitsOutsideBlock({ ...drum(64, [4]), patternRegion: [0, 64] as [number, number] }),
    ).toBeNull();
    expect(dropHitsOutsideBlock(drum(256, [4, 200]))).toBeNull();
  });

  it("Clear all removes every hit, even outside the loop", () => {
    const cleared = clearAllHits({
      ...drum(256, [4, 70, 200]),
      patternRegion: [0, 64] as [number, number],
    });
    expect(cleared.pads![0]!.steps.some((v) => v > 0)).toBe(false);
  });
});

describe("unrollDrumBeat", () => {
  it("repeats a 1-bar beat across a 4-bar song", () => {
    const next = unrollDrumBeat(drum(16, [0, 4, 10]), 64);
    expect(next?.steps).toBe(64);
    const steps = next?.pads?.[0]?.steps ?? [];
    expect(steps.flatMap((v, i) => (v > 0 ? [i] : []))).toEqual([
      0, 4, 10, 16, 20, 26, 32, 36, 42, 48, 52, 58,
    ]);
  });
  it("leaves a beat alone when it already fills the song or is a cut block", () => {
    expect(unrollDrumBeat(drum(64, [0]), 64)).toBeNull();
    expect(unrollDrumBeat(drum(16, [0], [8]), 64)).toBeNull();
  });
});

describe("regionForDrumLength", () => {
  it("a beat stuck at 2 bars + 10 steps can be set to 4 bars and stays there", () => {
    const t = { ...drum(42, [4, 12]), patternRegion: [0, 42] as [number, number] };
    const grown = { ...drum(64, [4, 12]), patternRegion: regionForDrumLength(t.patternRegion, 64) };
    expect(grown.patternRegion).toEqual([0, 64]);
    expect(dropHitsOutsideBlock(grown as Track)).toBeNull();
  });
  it("shortening moves the block end back, and a beat without a block stays without one", () => {
    expect(regionForDrumLength([0, 64], 32)).toEqual([0, 32]);
    expect(regionForDrumLength(undefined, 64)).toBeUndefined();
  });
  it("choosing 4 bars with no prior block escapes a loop ending at 2 bars + 10 steps", () => {
    expect(regionForDrumLength(undefined, 64, [0, 42])).toEqual([0, 64]);
  });
  it("an older 4-bar pattern with a 2-bar + 10-step block is repaired on open", () => {
    const t = { ...drum(64, [4, 50]), patternRegion: [0, 42] as [number, number] };
    expect(drumLoopLengthPatch(t, [0, 42])).toEqual({ patternRegion: [0, 64] });
    expect(regionForDrumEdit(t, [0, 42])).toEqual([0, 64]);
  });
  it("cut, recorded and chained parts keep their deliberate block boundaries", () => {
    const cut = { ...drum(64, [4]), cuts: [42], patternRegion: [0, 42] as [number, number] };
    const recorded = { ...drum(64, [4]), printedAudio: true };
    const chained = {
      ...drum(64, [4]),
      drumChain: { on: true, items: [{ slot: 0, bars: 1 }] },
    };
    expect(drumLoopLengthPatch(cut, [0, 42])).toBeNull();
    expect(drumLoopLengthPatch(recorded, [0, 42])).toBeNull();
    expect(drumLoopLengthPatch(chained, [0, 42])).toBeNull();
  });
  it("a different existing block is deliberate, but explicitly choosing 4 bars extends it", () => {
    const t = { ...drum(64, [4]), patternRegion: [0, 32] as [number, number] };
    expect(drumLoopLengthPatch(t, [0, 42])).toBeNull();
    expect(regionForDrumLength(t.patternRegion, 64, [0, 42])).toEqual([0, 64]);
  });
});

describe("regionForDrumEdit", () => {
  it("a 4-bar beat stays 4 bars when a step is edited with the loop ending in bar 3", () => {
    const t = { ...drum(64, [4, 50]), patternRegion: [0, 64] as [number, number] };
    const edited = { ...t, patternRegion: regionForDrumEdit(t, [0, 42]) } as Track;
    expect(edited.patternRegion).toEqual([0, 64]);
    expect(dropHitsOutsideBlock(edited)).toBeNull();
  });
  it("a beat no longer than the loop is tied to the loop, and no loop means no block", () => {
    expect(regionForDrumEdit(drum(16, [4]), [0, 32])).toEqual([0, 32]);
    expect(regionForDrumEdit(drum(64, [4]), undefined)).toBeUndefined();
  });
});
