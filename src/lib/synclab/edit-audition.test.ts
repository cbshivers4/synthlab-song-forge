import { describe, expect, it } from "vitest";
import { soundEditKind } from "./edit-audition";
import { defaultPatch } from "./presets";
import type { SynthPatch } from "./types";

const base = (): SynthPatch => structuredClone(defaultPatch("Init Saw"));

describe("soundEditKind", () => {
  it("hears nothing in a rename or an untouched sound", () => {
    const patch = base();
    expect(soundEditKind(patch, patch)).toBe("none");
    expect(soundEditKind(patch, { ...patch, name: "Mine" })).toBe("none");
  });

  it("lets a sounding note follow knob and slider moves", () => {
    const patch = { ...base(), cutoff: 800 };
    expect(soundEditKind(patch, { ...patch, cutoff: 2400 })).toBe("smooth");
    expect(soundEditKind(patch, { ...patch, amp: { ...patch.amp, release: 1.2 } })).toBe("smooth");
  });

  it("plays a new note for switches, wave shapes and parts raised from zero", () => {
    const patch = base();
    const oscillators = patch.oscillators.map((osc, i) =>
      i === 1 ? { ...osc, on: !osc.on } : osc,
    );
    expect(soundEditKind(patch, { ...patch, oscillators })).toBe("retrigger");
    expect(soundEditKind(patch, { ...patch, filterType: "highpass" })).toBe("retrigger");
    const dry = { ...patch, fx: { ...patch.fx, delay: 0 } };
    expect(soundEditKind(dry, { ...dry, fx: { ...dry.fx, delay: 0.4 } })).toBe("retrigger");
  });

  it("leaves Touch Synth loop and lane edits to the Touch Synth's own previews", () => {
    const patch = base();
    const touch = { root: 0, octave: 3, scale: "Minor", rate: 2, gate: 0.6 };
    expect(soundEditKind(patch, { ...patch, cutoff: 5000, touch })).toBe("none");
  });
});
