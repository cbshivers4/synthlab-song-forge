import { afterEach, describe, expect, it } from "vitest";
import { clearLiveMix, liveMixValue, showLiveMix, showLiveMixChanges } from "./live-mix";

afterEach(clearLiveMix);

describe("hardware fader and knob positions shown before the studio redraws", () => {
  it("a controller move is available to the on-screen fader immediately", () => {
    showLiveMix("t1", "volume", 0.4);
    expect(liveMixValue("t1", "volume")).toBe(0.4);
    expect(liveMixValue("t1", "pan")).toBeUndefined();
  });
  it("only the channels and controls that moved are published", () => {
    const a = { id: "a", volume: 0.8, pan: 0, gain: 1 };
    const b = { id: "b", volume: 0.8, pan: 0, gain: 1 };
    showLiveMixChanges([a, b], [a, { ...b, pan: -0.5 }]);
    expect(liveMixValue("b", "pan")).toBe(-0.5);
    expect(liveMixValue("b", "volume")).toBeUndefined();
    expect(liveMixValue("a", "pan")).toBeUndefined();
  });
  it("once the studio has redrawn, the saved value is the only one left", () => {
    showLiveMix("master", "volume", 0.5);
    clearLiveMix();
    expect(liveMixValue("master", "volume")).toBeUndefined();
  });
});
