import type { DrumPad } from "./types";

/**
 * A drum pad control that depends on a switched-off part switches that part on, so the move is
 * heard: the filter knobs open the low-pass filter, WIDTH brings in the noise layer it spreads.
 * Choosing OFF (or a noise amount) by hand is always respected.
 */
export function wakePad(pad: DrumPad, edit: Partial<DrumPad>): Partial<DrumPad> {
  const out = { ...edit };
  const filterKnob =
    (edit.cutoff !== undefined && edit.cutoff !== pad.cutoff) ||
    (edit.resonance !== undefined && edit.resonance !== pad.resonance) ||
    (edit.filterEnv !== undefined && edit.filterEnv !== pad.filterEnv);
  if (filterKnob && edit.filterType === undefined && (pad.filterType ?? "off") === "off") {
    out.filterType = "lowpass";
    // Resonance and the filter envelope are inaudible on a fully open filter: bring it into range.
    if (edit.cutoff === undefined && (pad.cutoff ?? 1) > 0.85) out.cutoff = 0.7;
  }
  if (
    edit.width !== undefined &&
    edit.width !== pad.width &&
    edit.width > 0 &&
    edit.noise === undefined &&
    (pad.noise ?? 0) <= 0
  )
    out.noise = 0.25;
  return out;
}

/**
 * Built-in drum voices are finished recordings of a synthesis, so Hold and a long Release are
 * heard as a longer ring: both add to the decay the voice is rendered with. A short Release
 * (below the 0.2 default) cuts the tail instead. Defaults leave every saved kit sounding the same.
 */
export function builtInDecay(pad: Pick<DrumPad, "decay" | "sustain" | "release">): number {
  const hold = Math.max(0, Math.min(1, pad.sustain ?? 0));
  const longer = Math.max(0, (pad.release ?? 0.2) - 0.2) * 0.75;
  return Math.round((pad.decay + hold + longer) * 10000) / 10000;
}

/** Share of a built-in voice's length that plays before a short Release fades it (1 = all). */
export function builtInTail(release: number | undefined): number {
  const r = release ?? 0.2;
  return r >= 0.2 ? 1 : 0.12 + (Math.max(0, r) / 0.2) * 0.88;
}
