import { describe, expect, it } from "vitest";
import { reverseCapture, reverseRange, toggleClipReverse } from "./reverse-recording";
import { visibleClipPeaks } from "./clip-peaks";

describe("reverse recordings", () => {
  it("changes actual clip playback, mirrors only its trim and can return to forward", () => {
    const clip = {
      id: "clip",
      name: "Take",
      duration: 4,
      offset: 1,
      length: 2,
      peaks: [1, 2, 3, 4],
    };
    const reversed = toggleClipReverse(clip);
    expect(reversed.reverse).toBe(true);
    expect(visibleClipPeaks(reversed)).toEqual([3, 2]);
    expect(reversed.peaks).toBe(clip.peaks);
    expect(toggleClipReverse(reversed).reverse).toBe(false);
    expect(reversed.offset).toBe(1);
  });
  it("prints both stereo channels backwards without changing the original", () => {
    const cap = {
      left: new Float32Array([0.1, 0.3, 0.7]),
      right: new Float32Array([0.8, 0.4, 0.2]),
      sampleRate: 48000,
    };
    const result = reverseCapture(cap);
    expect(Array.from(result.left)).toEqual(Array.from(cap.left).reverse());
    expect(Array.from(result.right)).toEqual(Array.from(cap.right).reverse());
    expect(cap.left[0]).toBeCloseTo(0.1);
    expect(result.sampleRate).toBe(48000);
  });
  it("selects a whole long track or a short sub-bar portion at the original position", () => {
    expect(reverseRange(1, 65, 64, 16)).toEqual({ startStep: 0, lengthSteps: 1024 });
    expect(reverseRange(2.25, 2.5, 64, 16)).toEqual({ startStep: 20, lengthSteps: 4 });
    expect(reverseRange(2, 4, 8, 12)).toEqual({ startStep: 12, lengthSteps: 24 });
  });
  it("bounds a range to the song and rejects empty or invalid portions", () => {
    expect(reverseRange(3, 10, 4, 16)).toEqual({ startStep: 32, lengthSteps: 32 });
    expect(() => reverseRange(4, 3, 4, 16)).toThrow();
    expect(() => reverseRange(NaN, 3, 4, 16)).toThrow();
    expect(() => reverseRange(2, 2.001, 4, 16)).toThrow();
  });
});
