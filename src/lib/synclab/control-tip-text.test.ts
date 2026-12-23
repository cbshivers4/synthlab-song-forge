import { describe, expect, it } from "vitest";
import { panWords, stateWords, valueWords } from "./control-tip-text";

describe("on-screen control readout", () => {
  it("says which side a pan is on and how far", () => {
    expect(valueWords({ label: "Pan", now: 0, min: -1, max: 1 })).toBe("Center");
    expect(valueWords({ label: "Pan", now: -0.35, min: -1, max: 1 })).toBe("Left 35%");
    expect(valueWords({ label: "Pan", now: 1, min: -1, max: 1 })).toBe("Right 100%");
    expect(valueWords({ label: "KICK pan", text: "L20", now: -0.2 })).toBe("Left 20%");
    expect(valueWords({ label: "Pan", text: "R7" })).toBe("Right 7%");
    expect(valueWords({ label: "Pan", text: "C" })).toBe("Center");
    expect(panWords({ label: "Balance", now: 25, min: 0, max: 100 })).toBe("Left 50%");
  });
  it("shows how much a knob or slider is set to", () => {
    expect(valueWords({ label: "Cutoff", text: "1200 Hz", now: 1200 })).toBe("1200 Hz");
    expect(valueWords({ label: "Mix", now: 0.42, min: 0, max: 1 })).toBe("42%");
    expect(valueWords({ label: "Width", now: -0.5, min: -1, max: 1 })).toBe("-50%");
    expect(valueWords({ label: "Tempo", now: 126, min: 40, max: 220 })).toBe("126");
    expect(valueWords({ label: "Tempo", now: 120, min: 40, max: 220 })).toBe("120");
    expect(valueWords({ label: "Gain", now: 2.5, min: -12, max: 12 })).toBe("2.5");
    expect(valueWords({ label: "Fine", now: 3.25, min: -12, max: 12 })).toBe("3.25");
    expect(valueWords({ label: "DRUMS volume", text: "-0.7 decibels" })).toBe("-0.7 dB");
    expect(valueWords({ label: "Level" })).toBe("");
  });
  it("says whether a switch is on", () => {
    expect(stateWords("true", null)).toBe("On");
    expect(stateWords(null, "false")).toBe("Off");
    expect(stateWords(null, null)).toBe("");
  });
});
