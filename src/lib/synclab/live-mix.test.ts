import { afterEach, describe, expect, it } from "vitest";
import { trimFromCc } from "./trim-gain";
import {
  acknowledgeLiveMix,
  acknowledgeLiveTracks,
  shownFaderValue,
  clearLiveMix,
  liveKnobSavedValue,
  liveKnobShownValue,
  liveMixValue,
  showLiveMix,
  showLiveMixChanges,
  showLiveSoundChanges,
} from "./live-mix";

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

describe("MIDI feedback survives delayed studio commits", () => {
  it("keeps the latest fader position until that value is actually painted", () => {
    showLiveMix("t1", "volume", 0.3);
    acknowledgeLiveMix("t1", "volume", 0.8);
    expect(liveMixValue("t1", "volume")).toBe(0.3);
    showLiveMix("t1", "volume", 0.5);
    acknowledgeLiveMix("t1", "volume", 0.3);
    expect(liveMixValue("t1", "volume")).toBe(0.5);
    acknowledgeLiveMix("t1", "volume", 0.5);
    expect(liveMixValue("t1", "volume")).toBeUndefined();
  });
  it("publishes learned synth knobs and envelope sliders before the studio redraw", () => {
    const old = { cutoff: 200, amp: { attack: 0.01 }, oscillators: [{ level: 0.5 }], macros: [0] };
    showLiveSoundChanges(
      "s",
      old,
      { ...old, cutoff: 800, amp: { attack: 0.4 }, oscillators: [{ level: 0.8 }], macros: [0.6] },
      "synth",
    );
    expect(liveMixValue("s", "synth:cutoff")).toBe(800);
    expect(liveMixValue("s", "synth:amp:attack")).toBe(0.4);
    expect(liveMixValue("s", "synth:osc:0:level")).toBe(0.8);
    expect(liveMixValue("s", "synth:macro:0")).toBe(0.6);
  });
  it("publishes sampler and per-drum knobs without touching an unchanged branch", () => {
    const old = { pitch: 0, gain: 1 };
    showLiveSoundChanges("s", old, { ...old, pitch: 12 }, "sampler");
    showLiveSoundChanges("d", old, { ...old, gain: 0.4 }, "drum:kick");
    expect(liveMixValue("s", "sampler:pitch")).toBe(12);
    expect(liveMixValue("s", "sampler:gain")).toBeUndefined();
    expect(liveMixValue("d", "drum:kick:gain")).toBe(0.4);
  });
});

it("clears committed hidden knobs without clearing a newer move", () => {
  showLiveMix("s", "synth:cutoff", 800);
  showLiveMix("s", "volume", 0.2);
  acknowledgeLiveTracks([
    { id: "s", patch: { cutoff: 800 }, volume: 0.8 },
  ] as unknown as import("./types").Track[]);
  expect(liveMixValue("s", "synth:cutoff")).toBeUndefined();
  expect(liveMixValue("s", "volume")).toBe(0.2);
});
it("a hardware fader follows the hand even when read automation has a position", () => {
  showLiveMix("s", "volume", 0.2);
  expect(shownFaderValue("s", 0.8, 0.6)).toBe(0.2);
  acknowledgeLiveMix("s", "volume", 0.2);
  expect(shownFaderValue("s", 0.2, 0.6)).toBe(0.6);
});

describe("MIDI input gain shown by a knob", () => {
  it("converts the live linear multiplier to dB, including cuts", () => {
    expect(liveKnobShownValue("gain", trimFromCc(0.75))).toBe(12);
    expect(liveKnobShownValue("gain", trimFromCc(0.25))).toBe(-12);
    expect(liveKnobShownValue("pan", -0.5)).toBe(-0.5);
  });

  it("acknowledges the committed linear gain behind the dB reading", () => {
    const gain = trimFromCc(0.75);
    showLiveMix("t1", "gain", gain);
    acknowledgeLiveMix("t1", "gain", liveKnobSavedValue("gain", 12));
    expect(liveMixValue("t1", "gain")).toBeUndefined();
  });
});
