import { afterEach, describe, expect, it } from "vitest";
import { installStructuredClone } from "./structured-clone-polyfill";

const nativeClone = globalThis.structuredClone;

afterEach(() => {
  globalThis.structuredClone = nativeClone;
});

describe("structuredClone compatibility", () => {
  it("keeps the browser's native implementation", () => {
    installStructuredClone();
    expect(globalThis.structuredClone).toBe(nativeClone);
  });

  it("deep-copies studio state when the browser has no native implementation", () => {
    globalThis.structuredClone = undefined as unknown as typeof globalThis.structuredClone;
    installStructuredClone();

    const source = {
      tracks: [{ id: "track-1", notes: [{ pitch: 60, steps: [0, 4] }] }],
      settings: new Map([["bpm", 122]]),
    };
    const copy = globalThis.structuredClone(source);

    expect(copy).toEqual(source);
    expect(copy).not.toBe(source);
    expect(copy.tracks).not.toBe(source.tracks);
    copy.tracks[0]!.notes[0]!.steps.push(8);
    expect(source.tracks[0]!.notes[0]!.steps).toEqual([0, 4]);
  });
});
