import type { Track } from "./types";

/** Only currently playable media; alternate takes/banks are loaded when selected. */
export function playbackReady(
  engine: {
    hasSample: (url: string) => boolean;
    ensureBuffer: (url: string) => Promise<unknown>;
  },
  tracks: Track[],
): Promise<void> | null {
  const urls = new Set<string>();
  for (const track of tracks) {
    for (const clip of track.clips ?? []) if (clip.url) urls.add(clip.url);
    for (const pad of track.pads ?? []) if (pad.sampleUrl) urls.add(pad.sampleUrl);
    if (track.sampler?.url) urls.add(track.sampler.url);
    if (track.patch?.granular?.sampleUrl) urls.add(track.patch.granular.sampleUrl);
  }
  const missing = [...urls].filter((url) => !engine.hasSample(url));
  return missing.length
    ? Promise.all(missing.map((url) => engine.ensureBuffer(url))).then(() => undefined)
    : null;
}
