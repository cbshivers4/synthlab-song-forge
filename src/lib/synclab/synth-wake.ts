import type { FilterStage, SynthPatch } from "./types";
import { DEFAULT_LPG, DEFAULT_WAVEFOLDER } from "./voice-shape";

/**
 * Turning a control of a switched-off synth section switches that section on, so every knob move
 * is heard: an oscillator, an LFO, filter 2, or the echo when only its feedback is turned.
 * Only a single hand edit qualifies (one element changed, its own switch untouched), so loading a
 * preset or switching a section off never wakes anything.
 */
const FILTER2_OFF: FilterStage = {
  on: false,
  type: "highpass",
  cutoff: 200,
  resonance: 1,
  routing: "series",
};

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Index of the only element that differs, or -1 when none or several do. */
function onlyChange<T>(prev: readonly T[], next: readonly T[]): number {
  if (prev.length !== next.length) return -1;
  let hit = -1;
  for (let i = 0; i < prev.length; i++) {
    if (same(prev[i], next[i])) continue;
    if (hit >= 0) return -1;
    hit = i;
  }
  return hit;
}

export function wakePatch(prev: SynthPatch, edit: Partial<SynthPatch>): Partial<SynthPatch> {
  const out: Partial<SynthPatch> = { ...edit };

  if (edit.oscillators) {
    const i = onlyChange(prev.oscillators, edit.oscillators);
    const was = prev.oscillators[i];
    const now = edit.oscillators[i];
    if (was && now && was.on === now.on) {
      let osc = now;
      if (!was.on) osc = { ...osc, on: true };
      // Pulse width only shapes the pulse wave; a square is the same wave at 50%.
      if (was.pulseWidth !== now.pulseWidth && now.wave === "square")
        osc = { ...osc, wave: "pulse" };
      if (osc !== now) out.oscillators = edit.oscillators.map((o, j) => (j === i ? osc : o));
    }
  }

  if (edit.lfos) {
    const i = onlyChange(prev.lfos, edit.lfos);
    const was = prev.lfos[i];
    const now = edit.lfos[i];
    if (was && now && !was.on && !now.on)
      out.lfos = edit.lfos.map((l, j) => (j === i ? { ...l, on: true } : l));
  }

  if (edit.filter2) {
    const was = prev.filter2 ?? FILTER2_OFF;
    const now = edit.filter2;
    if (!was.on && !now.on && !same(was, now)) out.filter2 = { ...now, on: true };
  }

  // Wavefolder / lowpass gate: a knob move while the section is off switches it on.
  if (edit.wavefolder) {
    const was = prev.wavefolder ?? DEFAULT_WAVEFOLDER;
    const now = edit.wavefolder;
    if (!was.on && !now.on && !same(was, now)) out.wavefolder = { ...now, on: true };
  }
  if (edit.lpg) {
    const was = prev.lpg ?? DEFAULT_LPG;
    const now = edit.lpg;
    if (!was.on && !now.on && !same(was, now)) out.lpg = { ...now, on: true };
  }

  if (edit.fx) {
    const was = prev.fx;
    const now = edit.fx;
    if (was.delayFeedback !== now.delayFeedback && was.delay <= 0 && now.delay <= 0)
      out.fx = { ...now, delay: 0.25 };
  }

  return out;
}
