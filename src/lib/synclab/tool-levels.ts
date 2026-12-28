/**
 * Starting fader levels for channels that the creative tools add (Melody Match, Melody Generator,
 * Robot Voice, Live Drummer). Each part lands with headroom, so several of them stacked stay under
 * the clip light; the fader is only a starting point and stays the producer's to move.
 */

/** The normal starting fader of a new channel. */
export const NORMAL_VOLUME = 0.8;
/** Peak a tool-made voice or sample should reach on its channel (≈ −12 dBFS). */
export const PART_PEAK = 0.25;
/** A whole drum kit from Melody Match: hits that land together add up, so it starts lower. */
export const DRUM_KIT_VOLUME = 0.22;
/** One drum sound on its own channel. */
export const DRUM_SOUND_VOLUME = 0.4;
/** A Melody Generator line on a new channel. */
export const MELODY_GENERATOR_VOLUME = 0.33;
/** Level the master is brought to by the clip warning's one-press turn-down (≈ −3 dBFS). */
export const MASTER_SAFE_PEAK = 0.7;

/** Melody Match synth parts: levels measured so each one peaks near −12 dBFS with its first sound. */
const MATCH_SYNTH_VOLUME: Record<string, number> = {
  bass: 0.4,
  lead: 0.3,
  chords: 0.45,
  answer: 0.3,
  arp: 0.45,
  stabs: 0.22,
  fx: 0.6,
};
export const matchSynthVolume = (part?: string) => MATCH_SYNTH_VOLUME[part ?? ""] ?? 0.4;

/** Loudest sample across the given channels (linear, 0 when silent). */
export function samplePeak(...channels: ArrayLike<number>[]): number {
  let peak = 0;
  for (const data of channels)
    for (let i = 0; i < data.length; i++) {
      const a = Math.abs(data[i] ?? 0);
      if (a > peak) peak = a;
    }
  return peak;
}

/** Fader that puts a recording with this peak at PART_PEAK; never above the normal level. */
export function clipStartVolume(peak: number): number {
  if (!(peak > 0)) return NORMAL_VOLUME;
  return Math.round(Math.min(NORMAL_VOLUME, Math.max(0.05, PART_PEAK / peak)) * 100) / 100;
}

/** Master fader that brings a clipping peak down to MASTER_SAFE_PEAK; unchanged when already under it. */
export function masterTurnDown(volume: number, peak: number): number {
  if (!(peak > MASTER_SAFE_PEAK) || !(volume > 0)) return volume;
  return Math.max(0.05, (volume * MASTER_SAFE_PEAK) / peak);
}
