/**
 * Robot voice: re-builds a spoken recording on one steady note (the classic "robotization" —
 * every short slice keeps its tone colour but loses its own pitch), so words stay understandable
 * while the voice sits on a note of the song. Pure maths, tested; no audio nodes.
 */

function fft(re: Float32Array, im: Float32Array, inverse: boolean) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const tr = re[i]!;
      re[i] = re[j]!;
      re[j] = tr;
      const ti = im[i]!;
      im[i] = im[j]!;
      im[j] = ti;
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k;
        const b = a + len / 2;
        const xr = re[b]! * cr - im[b]! * ci;
        const xi = re[b]! * ci + im[b]! * cr;
        re[b] = re[a]! - xr;
        im[b] = im[a]! - xi;
        re[a] = re[a]! + xr;
        im[a] = im[a]! + xi;
        const nr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = nr;
      }
    }
  }
  if (inverse)
    for (let i = 0; i < n; i++) {
      re[i] = re[i]! / n;
      im[i] = im[i]! / n;
    }
}

const peak = (d: Float32Array) => {
  let p = 0;
  for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i]!));
  return p;
};

/** The same words on one steady note of `hz`; output has the input's length and peak level. */
export function robotize(input: Float32Array, sampleRate: number, hz: number): Float32Array {
  const size = 1024;
  const half = size / 2;
  const hop = Math.max(16, Math.min(half, Math.round(sampleRate / Math.max(40, hz))));
  const win = Float32Array.from(
    { length: size },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size),
  );
  const out = new Float32Array(input.length + size);
  const re = new Float32Array(size);
  const im = new Float32Array(size);
  for (let pos = -half; pos < input.length; pos += hop) {
    for (let i = 0; i < size; i++) {
      re[i] = (input[pos + i] ?? 0) * win[i]!;
      im[i] = 0;
    }
    fft(re, im, false);
    // Keep each slice's loudness per frequency, drop its own pitch (zero phase).
    for (let i = 0; i < size; i++) {
      re[i] = Math.hypot(re[i]!, im[i]!);
      im[i] = 0;
    }
    fft(re, im, true);
    for (let i = 0; i < size; i++) {
      const at = pos + i;
      if (at >= 0 && at < out.length) out[at] = out[at]! + re[(i + half) % size]! * win[i]!;
    }
  }
  const result = out.subarray(0, input.length).slice();
  const scale = peak(result) > 0 ? peak(input) / peak(result) : 1;
  for (let i = 0; i < result.length; i++) result[i] = result[i]! * scale;
  return result;
}

/** Cuts the silence before and after the words (keeps a few milliseconds of lead-in). */
export function trimSilence(data: Float32Array, sampleRate: number, floor = 0.02): Float32Array {
  const level = peak(data) * floor;
  let a = 0;
  let b = data.length - 1;
  while (a < data.length && Math.abs(data[a]!) <= level) a++;
  while (b > a && Math.abs(data[b]!) <= level) b--;
  if (a >= b) return data.slice();
  const pad = Math.round(sampleRate * 0.004);
  return data.slice(Math.max(0, a - pad), Math.min(data.length, b + pad * 8));
}

/** Scales to a peak level so every generated voice lands at the same loudness. */
export function toPeak(data: Float32Array, target = 0.85): Float32Array {
  const p = peak(data);
  if (!(p > 0)) return data;
  const out = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) out[i] = (data[i]! / p) * target;
  return out;
}

/**
 * Adds air to a voice: hiss that follows the voice's own loudness, so it is only heard while the
 * voice sounds. `amount` 0 returns the input unchanged; the noise is the same every time.
 */
export function airy(data: Float32Array, sampleRate: number, amount: number): Float32Array {
  if (!(amount > 0)) return data;
  const out = new Float32Array(data.length);
  const fall = Math.exp(-1 / (sampleRate * 0.02));
  let env = 0;
  let low = 0;
  let seed = 0x2545f491;
  for (let i = 0; i < data.length; i++) {
    const x = data[i]!;
    env = Math.max(Math.abs(x), env * fall);
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    const noise = seed / 0x80000000;
    // keep only the bright part of the noise
    low += (noise - low) * 0.25;
    out[i] = x + (noise - low) * env * Math.min(1, amount) * 0.35;
  }
  return out;
}
