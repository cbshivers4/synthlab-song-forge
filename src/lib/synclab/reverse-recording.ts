import type { Capture } from "./bounce";
import type { AudioClip } from "./types";

/** Reverse the playable trim, not the source peaks (the waveform reader mirrors those). */
export function toggleClipReverse(clip: AudioClip): AudioClip {
  return { ...clip, reverse: !clip.reverse };
}

export function reverseCapture(cap: Capture): Capture {
  return {
    left: cap.left.slice().reverse(),
    right: cap.right.slice().reverse(),
    sampleRate: cap.sampleRate,
  };
}

/** Bar numbers are one-based; End is exclusive. Fractions allow sub-bar portions. */
export function reverseRange(startBar: number, endBar: number, bars: number, perBar: number) {
  if (!Number.isFinite(startBar) || !Number.isFinite(endBar) || endBar <= startBar)
    throw new Error("End must be after Start.");
  const startStep = Math.max(0, Math.min(bars * perBar - 1, Math.round((startBar - 1) * perBar)));
  const endStep = Math.min(bars * perBar, Math.round((endBar - 1) * perBar));
  if (endStep <= startStep) throw new Error("Choose a portion inside the song.");
  return { startStep, lengthSteps: endStep - startStep };
}

export function capturePeaks(cap: Capture, count = 512): number[] {
  const frames = Math.min(cap.left.length, cap.right.length);
  const size = Math.max(1, Math.ceil(frames / count));
  const peaks: number[] = [];
  for (let a = 0; a < frames; a += size) {
    let peak = 0;
    for (let i = a; i < Math.min(frames, a + size); i++)
      peak = Math.max(peak, Math.abs(cap.left[i] ?? 0), Math.abs(cap.right[i] ?? 0));
    peaks.push(peak);
  }
  return peaks;
}
