import { describe, expect, it } from "vitest";
import { bassPlaybackSound } from "./bass-playback-sound";
import { applyPreset, SYNTH_PRESETS } from "./presets";
import { bassSoundsFor } from "./bass-synths";

describe("Bass Generator follows the synth preset", () => {
  it("plays every factory preset without cleaning or replacing the synth patch", () => {
    expect(SYNTH_PRESETS.length).toBeGreaterThan(100);
    for (const preset of SYNTH_PRESETS) {
      const patch = applyPreset(preset.name);
      const resolved = bassPlaybackSound("spec4", "Init Saw", { instrument: preset.name, patch });
      expect(resolved.patch).toBe(patch);
      expect(resolved.instrument).toBe(preset.name);
    }
  });

  it("follows later preset and custom knob changes on the same channel", () => {
    const original = applyPreset("Init Saw");
    const edited = { ...original, cutoff: 1234, drive: 0.6 };
    const before = bassPlaybackSound("spec4", "Init Saw", { patch: original });
    const after = bassPlaybackSound("spec4", "Init Saw", { patch: edited });
    expect(before.patch).toBe(original);
    expect(after.patch.cutoff).toBe(1234);
    expect(after.patch.drive).toBe(0.6);
  });

  it("keeps clean bass presets for new Sync 4 bass tracks", () => {
    const bass = bassSoundsFor("spec4")[0];
    if (!bass) throw new Error("Missing bass presets");
    expect(bassPlaybackSound("spec4", bass).patch.clean).toBe(true);
    expect(bassPlaybackSound("spec4", bass).instrument).toBe(bass);
  });

  it("uses the channel instrument if a legacy channel has no stored patch", () => {
    expect(bassPlaybackSound("spec4", "unrelated", { instrument: "Init Saw" }).patch).toEqual(
      applyPreset("Init Saw"),
    );
  });
});
