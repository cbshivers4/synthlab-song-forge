import type { Track } from "./types";

/** All instrument sound replacements, including whole drum-kit loads, use the same take handover. */
export function changesTrackSound(patch: Partial<Track>): boolean {
  return (
    patch.patch !== undefined ||
    patch.instrument !== undefined ||
    patch.pads !== undefined ||
    patch.sampler !== undefined
  );
}

/** Keep the printed take as an alternative, but let retained notes follow sound edits. */
export function editableTakeSound(track: Track): Track {
  if (!track.printedAudio || track.recording) return track;
  const hasNotes = (track.notes?.length ?? 0) > 0;
  const hasHits = track.pads?.some((pad) => pad.steps.some((value) => value > 0)) ?? false;
  if (!hasNotes && !hasHits) return track;
  return { ...track, printedAudio: false };
}
