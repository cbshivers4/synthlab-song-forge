/**
 * Last steps before an export is written to a file: studio-grade sample-rate conversion,
 * a clip-proof level and the rate the song is rendered at. Pure, so it is tested and can run anywhere.
 */
import type { Capture } from "./bounce";
import { truePeak } from "./mastering";

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

/** Zeroth-order modified Bessel function, for the Kaiser window. */
function bessel0(x: number) {
  let sum = 1;
  let term = 1;
  for (let k = 1; k < 40; k++) {
    term *= (x / (2 * k)) ** 2;
    sum += term;
    if (term < 1e-12 * sum) break;
  }
  return sum;
}

/** Zero crossings each side and window shape: stop-band about 100 dB down. */
const ZEROS = 32;
const BETA = 10;
/** Pass-band edge as a share of the lower rate's limit, leaving room for the filter slope. */
const EDGE = 0.94;
const MAX_PHASES = 4096;

/**
 * Converts the sample rate with a windowed-sinc filter (what studio converters use).
 * The browser's own conversion draws straight lines between samples, which dulls the top end
 * and folds false tones back into the song.
 */
export async function resampleSinc(
  cap: Capture,
  rate: number,
  pause: () => Promise<void> = () => Promise.resolve(),
): Promise<Capture> {
  if (rate === cap.sampleRate || !cap.left.length) return cap;
  const inRate = cap.sampleRate;
  const g = gcd(Math.round(rate), Math.round(inRate));
  const exact = rate / g <= MAX_PHASES;
  const phases = exact ? Math.round(rate / g) : MAX_PHASES;
  const scale = Math.min(1, rate / inRate); // below 1 when going down: filter at the new limit
  const half = Math.ceil(ZEROS / scale);
  const taps = half * 2;
  const cutoff = scale * EDGE;
  const i0 = bessel0(BETA);
  // one filter per fractional position between two input samples
  const bank = new Float32Array(phases * taps);
  for (let p = 0; p < phases; p++) {
    const frac = p / phases;
    let sum = 0;
    for (let k = 0; k < taps; k++) {
      const t = k - half + 1 - frac; // distance from the output point, in input samples
      const w = t / half;
      const win = Math.abs(w) >= 1 ? 0 : bessel0(BETA * Math.sqrt(1 - w * w)) / i0;
      const x = Math.PI * cutoff * t;
      const v = (Math.abs(x) < 1e-9 ? 1 : Math.sin(x) / x) * cutoff * win;
      bank[p * taps + k] = v;
      sum += v;
    }
    for (let k = 0; k < taps; k++) bank[p * taps + k] = (bank[p * taps + k] ?? 0) / sum;
  }
  const n = cap.left.length;
  const outLen = Math.max(1, Math.round((n * rate) / inRate));
  const step = inRate / rate;
  const convert = async (src: Float32Array) => {
    const out = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const pos = exact ? (i * (inRate / g)) / (rate / g) : i * step;
      const base = Math.floor(pos);
      const p = Math.min(phases - 1, Math.round((pos - base) * phases));
      const row = p * taps;
      const first = base - half + 1;
      let acc = 0;
      for (let k = 0; k < taps; k++) {
        const j = first + k;
        if (j >= 0 && j < n) acc += (src[j] ?? 0) * (bank[row + k] ?? 0);
      }
      out[i] = acc;
      if ((i & 0x3ffff) === 0x3ffff) await pause();
    }
    return out;
  };
  const left = await convert(cap.left);
  const right = cap.right.length === n ? await convert(cap.right) : new Float32Array(left);
  return { left, right, sampleRate: rate };
}

/**
 * The rate the song is rendered at. Samples and recordings play back exactly as heard only at
 * the studio's own rate (or a whole multiple of it); the file's rate is reached afterwards with
 * resampleSinc, never by letting every sample be re-pitched on the way in.
 */
export function renderRateFor(studioRate: number, fileRate: number): number {
  if (!(studioRate > 0)) return fileRate;
  const multiple = Math.max(1, Math.min(2, Math.round(fileRate / studioRate)));
  return studioRate * multiple;
}

const toDb = (x: number) => 20 * Math.log10(Math.max(x, 1e-9));

/**
 * Sets the final level against the true peak (the curve between samples, which is what a
 * player or an MP3 decoder reproduces). With lift the song is brought up to the ceiling;
 * without it the song is only turned down, and only when it would otherwise clip.
 */
export function fitPeak(
  cap: Capture,
  opts: { lift: boolean; ceilingDb?: number },
): { audio: Capture; gainDb: number; truePeakDb: number } {
  const ceilingDb = opts.ceilingDb ?? -1;
  const peak = truePeak(cap);
  const peakDb = toDb(peak);
  if (peak <= 0) return { audio: cap, gainDb: 0, truePeakDb: peakDb };
  const gainDb = ceilingDb - peakDb;
  if (Math.abs(gainDb) < 0.01 || (gainDb > 0 && !opts.lift))
    return { audio: cap, gainDb: 0, truePeakDb: peakDb };
  const g = 10 ** (gainDb / 20);
  const left = new Float32Array(cap.left.length);
  const right = new Float32Array(cap.right.length);
  for (let i = 0; i < left.length; i++) left[i] = (cap.left[i] ?? 0) * g;
  for (let i = 0; i < right.length; i++) right[i] = (cap.right[i] ?? 0) * g;
  return {
    audio: { left, right, sampleRate: cap.sampleRate },
    gainDb,
    truePeakDb: peakDb + gainDb,
  };
}
