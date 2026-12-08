/**
 * Extra shaping stages of the built-in synth voice (Sync 4 Synth, Acid Bass, Poly Synth):
 * a wavefolder in front of the filter, a lowpass gate after the amplifier and a master stage.
 * Pure maths lives here so the engine, the panel and the tests agree.
 */
import type { SynthPatch } from "./types";

export type WavefolderParams = NonNullable<SynthPatch["wavefolder"]>;
export type LowpassGateParams = NonNullable<SynthPatch["lpg"]>;
export type MasterParams = NonNullable<SynthPatch["master"]>;

export const DEFAULT_WAVEFOLDER: WavefolderParams = { on: false, amount: 0.4, mix: 1 };
export const DEFAULT_LPG: LowpassGateParams = { on: false, amount: 0.7, tone: 9000, resonance: 1 };
export const DEFAULT_MASTER: MasterParams = { level: 1, tune: 0 };

/** Real input range (±) the fold curve covers; the shaper input is scaled down by this. */
export const FOLD_RANGE = 16;
const FOLD_POINTS = 8193;

/** Folded output for a real input sample: the wave turns back on itself every time it passes ±1. */
export const wavefold = (x: number) => Math.sin((x * Math.PI) / 2);

/** Gain in front of the fold shaper: more FOLD pushes the wave through more turns. */
export const foldDrive = (amount: number) =>
  (1 + Math.min(1, Math.max(0, amount)) * 7) / FOLD_RANGE;

let curve: Float32Array<ArrayBuffer> | null = null;
/** One shared WaveShaper curve; FOLD is a gain in front of it, so it never needs rebuilding. */
export function wavefoldCurve(): Float32Array<ArrayBuffer> {
  if (curve) return curve;
  curve = new Float32Array(FOLD_POINTS);
  for (let i = 0; i < FOLD_POINTS; i++)
    curve[i] = wavefold(((i * 2) / (FOLD_POINTS - 1) - 1) * FOLD_RANGE);
  return curve;
}

/**
 * Lowpass-gate filter frequency for an amplifier-envelope level (0..1): fully open at TONE when the
 * note is loud, closing by up to 8 octaves as it fades, so quiet tails also get darker.
 */
export function lpgFrequency(lpg: LowpassGateParams, level: number): number {
  const top = Math.min(18000, Math.max(200, lpg.tone));
  const floor = Math.max(40, top * Math.pow(2, -8 * Math.min(1, Math.max(0, lpg.amount))));
  return floor * Math.pow(top / floor, Math.min(1, Math.max(0, level)));
}

/** Master volume as a gain (0..1.5). */
export const masterLevel = (patch: Pick<SynthPatch, "master">) =>
  Math.min(1.5, Math.max(0, patch.master?.level ?? 1));
/** Master tune in cents (±100). */
export const masterTune = (patch: Pick<SynthPatch, "master">) =>
  Math.min(100, Math.max(-100, patch.master?.tune ?? 0));
