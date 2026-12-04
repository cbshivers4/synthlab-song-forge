import { bassPatchFor, type BassSynthId } from "./bass-synths";
import { applyPreset } from "./presets";
import type { Track } from "./types";

/** Existing channels own their sound; only a new bass channel uses the generator's bass voice. */
export function bassPlaybackSound(
  synth: BassSynthId,
  sound: string,
  track?: Pick<Track, "instrument" | "patch">,
) {
  return track
    ? {
        instrument: track.instrument,
        patch: track.patch ?? applyPreset(track.instrument ?? "Init Saw"),
      }
    : { instrument: sound, patch: bassPatchFor(synth, sound) };
}
