import { describe, expect, it } from "vitest";
import { defaultPads } from "./presets";
import { builtInDecay, builtInTail, wakePad } from "./pad-wake";

const pad = defaultPads(16, "909")[0]!;

describe("drum pad controls are always heard", () => {
  it("turning cutoff, resonance or filter envelope opens the filter when it is off", () => {
    expect(wakePad(pad, { cutoff: 0.4 }).filterType).toBe("lowpass");
    expect(wakePad(pad, { resonance: 0.6 })).toMatchObject({ filterType: "lowpass", cutoff: 0.7 });
    expect(wakePad(pad, { cutoff: 0.4 }).cutoff).toBe(0.4);
    expect(wakePad(pad, { filterEnv: 0.5 }).filterType).toBe("lowpass");
  });
  it("keeps a filter the user chose, and respects choosing OFF", () => {
    expect(wakePad({ ...pad, filterType: "highpass" }, { cutoff: 0.4 }).filterType).toBeUndefined();
    expect(wakePad(pad, { filterType: "off" }).filterType).toBe("off");
  });
  it("WIDTH brings in the noise layer it spreads", () => {
    expect(wakePad(pad, { width: 0.8 }).noise).toBe(0.25);
    expect(wakePad({ ...pad, noise: 0.5 }, { width: 0.8 }).noise).toBeUndefined();
  });
  it("other edits pass through untouched", () => {
    expect(wakePad(pad, { volume: 0.3 })).toEqual({ volume: 0.3 });
  });
  it("defaults keep the built-in voice as it was", () => {
    expect(builtInDecay({ decay: 0.5 })).toBe(0.5);
    expect(builtInDecay({ decay: 0.5, sustain: 0, release: 0.2 })).toBe(0.5);
    expect(builtInTail(undefined)).toBe(1);
    expect(builtInTail(0.2)).toBe(1);
  });
  it("Hold and a long Release lengthen the ring; a short Release cuts the tail", () => {
    expect(builtInDecay({ decay: 0.5, sustain: 0.6 })).toBeGreaterThan(0.5);
    expect(builtInDecay({ decay: 0.5, release: 1 })).toBeGreaterThan(0.5);
    expect(builtInTail(0)).toBeLessThan(0.2);
    expect(builtInTail(0.1)).toBeGreaterThan(builtInTail(0));
  });
});
