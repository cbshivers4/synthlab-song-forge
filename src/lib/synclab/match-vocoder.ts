/** Twelve-band speech-envelope vocoder. Original PCM is the modulator; a saw is the carrier. */
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
function band(hz: number, sr: number) {
  const w = (2 * Math.PI * clamp(hz, 40, sr * 0.45)) / sr,
    alpha = Math.sin(w) / 4,
    a = 1 + alpha;
  const b0 = alpha / a,
    a1 = (-2 * Math.cos(w)) / a,
    a2 = (1 - alpha) / a;
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0;
  return (x: number) => {
    const y = b0 * (x - x2) - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}
export function matchVocoder(
  input: Float32Array,
  sampleRate: number,
  hz: number,
  formant = 0,
  amount = 1,
): Float32Array {
  const mix = clamp(amount, 0, 1);
  if (!mix) return input.slice();
  const out = new Float32Array(input.length);
  const bands = Array.from({ length: 12 }, (_, i) => {
    const centre = 120 * Math.pow(6000 / 120, i / 11);
    return {
      mod: band(centre, sampleRate),
      carrier: band(centre * Math.pow(2, clamp(formant, -12, 12) / 12), sampleRate),
      env: 0,
    };
  });
  const attack = 1 - Math.exp(-1 / (sampleRate * 0.003)),
    release = Math.exp(-1 / (sampleRate * 0.025));
  let phase = 0,
    peak = 0,
    sourcePeak = 0;
  for (let i = 0; i < input.length; i++) {
    const x = input[i]!;
    phase = (phase + clamp(hz, 40, 2000) / sampleRate) % 1;
    // Harmonic carrier; the per-band speech envelope suppresses it during silence.
    const carrier = 2 * phase - 1;
    let y = 0;
    for (const b of bands) {
      const e = Math.abs(b.mod(x));
      b.env = e > b.env ? b.env + (e - b.env) * attack : b.env * release;
      y += b.carrier(carrier) * b.env;
    }
    out[i] = y;
    peak = Math.max(peak, Math.abs(y));
    sourcePeak = Math.max(sourcePeak, Math.abs(x));
  }
  const gain = peak > 0 ? sourcePeak / peak : 0;
  for (let i = 0; i < out.length; i++) out[i] = input[i]! * (1 - mix) + out[i]! * gain * mix;
  return out;
}
