import type { Track } from "./types";

/** A sampler channel made by (or for) the Pad Sampler: it opens the Pad Sampler, never the one-shot Sampler. */
export const isPadSamplerTrack = (t: Pick<Track, "kind" | "name" | "padSampler">) =>
  t.kind === "sampler" && (t.padSampler === true || /\bpad sampler\b/i.test(t.name));

/** The channel the Video Sampler plays through: it opens the Video Sampler, never the Sampler. */
export const isVideoSamplerTrack = (t: Pick<Track, "kind" | "name">) =>
  t.kind === "sampler" && /\bvideo sampler\b/i.test(t.name);

/** A channel left over from the removed one-shot Sampler: it has no editor of its own any more. */
export const isRetiredSamplerTrack = (t: Pick<Track, "kind" | "name" | "padSampler">) =>
  t.kind === "sampler" && !isPadSamplerTrack(t) && !isVideoSamplerTrack(t);

/** Which editor a channel opens: drums → drum machine, pad-sampler channel → pad sampler, synths → synth; a retired Sampler channel opens the mixer. */
export function editorPanelFor(
  t: Pick<Track, "kind" | "name" | "padSampler">,
): "drums" | "pads" | "mixer" | "video-sampler" | "synth" | null {
  if (t.kind === "drum") return "drums";
  if (t.kind === "sampler")
    return isPadSamplerTrack(t) ? "pads" : isVideoSamplerTrack(t) ? "video-sampler" : "mixer";
  if (t.kind === "instrument" || t.kind === "midi") return "synth";
  return null;
}
