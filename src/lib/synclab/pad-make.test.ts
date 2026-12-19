import { describe, expect, it } from "vitest";
import { firstFreePad, makePad, padName } from "./pad-make";

const sound = { url: "blob:x", name: "A very long robot saying name", peaks: [0.5], duration: 1.2 };

describe("putting a new sound on a pad", () => {
  it("fills bank A before B, C and D, and reports when all 64 pads are loaded", () => {
    const pad = makePad(sound);
    expect(firstFreePad({})).toBe(0);
    expect(firstFreePad({ 0: pad, 1: pad, 3: pad })).toBe(2);
    const bankA = Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i, pad]));
    expect(firstFreePad(bankA)).toBe(16);
    const all = Object.fromEntries(Array.from({ length: 64 }, (_, i) => [i, pad]));
    expect(firstFreePad(all)).toBe(-1);
  });
  it("names pads by bank and number", () => {
    expect(padName(0)).toBe("A1");
    expect(padName(15)).toBe("A16");
    expect(padName(16)).toBe("B1");
    expect(padName(63)).toBe("D16");
  });
  it("loads the whole sound, stopping when the pad is let go", () => {
    const pad = makePad(sound);
    expect([pad.start, pad.end, pad.oneShot, pad.gain]).toEqual([0, 1, false, 1]);
    expect(pad.name.length).toBeLessThanOrEqual(18);
    expect(pad.steps).toHaveLength(16);
    expect(pad.steps.every((s) => s === 0)).toBe(true);
  });
});
