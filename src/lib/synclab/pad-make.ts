import type { SavedPad } from "./pad-session";

export const PAD_STEPS = 16;
export const PAD_TOTAL = 64;
export const emptyPadSteps = () => Array.from({ length: PAD_STEPS }, () => 0);

/** A freshly loaded sound as a pad: whole length, Gate (stops when you let go), no steps. */
export function makePad(
  loaded: { url: string; name: string; peaks: number[]; duration: number },
  start = 0,
  end = 1,
) {
  return {
    name: loaded.name.slice(0, 18),
    url: loaded.url,
    duration: loaded.duration,
    peaks: loaded.peaks,
    start,
    end,
    gain: 1,
    pitch: 0,
    reverse: false,
    loop: false,
    // Gate: new pads stop when you let go (One-shot is one click away in the pad's sound).
    oneShot: false,
    attack: 0.002,
    release: 0.08,
    choke: 0,
    steps: emptyPadSteps(),
  } satisfies SavedPad;
}

/** First empty pad, filling bank A before B, C and D; -1 when all 64 are loaded. */
export function firstFreePad(pads: Record<number, SavedPad>): number {
  for (let i = 0; i < PAD_TOTAL; i++) if (!pads[i]) return i;
  return -1;
}

/** 0 → "A1", 17 → "B2". */
export const padName = (index: number) =>
  `${"ABCD"[Math.floor(index / 16)] ?? "A"}${(index % 16) + 1}`;
