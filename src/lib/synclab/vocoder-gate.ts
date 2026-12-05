/**
 * Vocoder noise gate. The engine follows the voice level (rectified, smoothed, multiplied by
 * `pre`) and reads this curve to get the gate's opening: fully shut below the threshold, fully
 * open one knee (6 dB) above it, so room noise between words never opens the robot voice.
 */
export const VOCODER_GATE_OFF_DB = -80;
const KNEE = 2;
/** A rectified sine of peak 1 averages 2/π; thresholds are given in peak dB. */
const RECTIFIED_MEAN = 2 / Math.PI;

/** Gate opening (0–1) for a followed level, both in the shaper's input units. */
export function vocoderGateOpening(level: number, thresholdDb: number, pre: number): number {
  if (thresholdDb <= VOCODER_GATE_OFF_DB + 0.5) return 1;
  const thr = Math.pow(10, thresholdDb / 20) * RECTIFIED_MEAN * pre;
  const x = Math.max(0, level);
  if (x <= thr) return 0;
  if (x >= thr * KNEE) return 1;
  const u = (x - thr) / (thr * (KNEE - 1));
  return u * u * (3 - 2 * u);
}

/** WaveShaper curve over −1…1 (the follower only produces the positive half). */
export function vocoderGateCurve(
  thresholdDb: number,
  pre: number,
  size = 8193,
): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(size);
  for (let i = 0; i < size; i++)
    curve[i] = vocoderGateOpening((i / (size - 1)) * 2 - 1, thresholdDb, pre);
  return curve;
}
