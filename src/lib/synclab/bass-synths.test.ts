import { describe, expect, it } from "vitest";
import {
  BASS_SYNTHS,
  bassPatchFor,
  bassSoundsFor,
  bassSynthOfSound,
  bassTrackName,
} from "./bass-synths";

describe("Bass Generator synth choice", () => {
  it("offers sounds for every synth", () => {
    for (const s of BASS_SYNTHS) expect(bassSoundsFor(s.id).length).toBeGreaterThan(0);
  });

  it("plays the chosen synth's own sound, and only cleans the Sync 4 bass", () => {
    const modular = bassPatchFor("modular", bassSoundsFor("modular")[0]!);
    expect(modular.modular).toBeTruthy();
    expect(modular.clean).toBeFalsy();
    const granular = bassPatchFor("granular", bassSoundsFor("granular")[0]!);
    expect(granular.granular).toBeTruthy();
    expect(bassPatchFor("spec4", bassSoundsFor("spec4")[0]!).clean).toBe(true);
  });

  it("names the channel so the matching synth opens", () => {
    expect(bassTrackName("acid", "X")).toMatch(/ACID/);
    expect(bassTrackName("poly", "X")).toMatch(/POLY/);
    expect(bassTrackName("spec4", "X")).toBe("BASS · X");
  });

  it("finds the synth a sound belongs to", () => {
    expect(bassSynthOfSound(bassSoundsFor("acid")[0]!)).toBe("acid");
    expect(bassSynthOfSound("no such sound")).toBe("spec4");
  });
});
