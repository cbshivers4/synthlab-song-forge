/**
 * Sample finding for the Pad Sampler: where the hits are, which are worth a pad, the sample's
 * tempo grid and its musical key. Pure maths on decoded audio; positions are fractions of the
 * whole source so they can be stored as chop starts.
 */

export interface SampleOnset {
  at: number;
  strength: number;
}

/** Every attack inside the trim with how hard it hits, in time order. */
export function sampleOnsets(
  channels: Float32Array[],
  sampleRate: number,
  start: number,
  end: number,
): SampleOnset[] {
  const length = channels[0]?.length ?? 0;
  if (!length || sampleRate <= 0 || end <= start) return [];
  const window = Math.max(1, Math.round(sampleRate * 0.01));
  const from = Math.floor(start * length),
    to = Math.floor(end * length);
  const energy: number[] = [];
  for (let frame = from; frame < to; frame += window) {
    let sum = 0,
      count = 0;
    for (const channel of channels)
      for (let j = frame; j < Math.min(to, frame + window); j++) {
        sum += (channel[j] ?? 0) ** 2;
        count++;
      }
    energy.push(Math.sqrt(sum / Math.max(1, count)));
  }
  const peak = energy.reduce((max, e) => Math.max(max, e), 0);
  if (peak <= 0) return [];
  const floor = peak * 0.06;
  const merge = sampleRate * 0.05;
  const onsets: SampleOnset[] = [];
  let lastFrame = -Infinity;
  for (let i = 1; i < energy.length; i++) {
    const rise = (energy[i] ?? 0) - (energy[i - 1] ?? 0);
    if (rise <= floor) continue;
    const frame = from + i * window;
    const last = onsets[onsets.length - 1];
    if (last && frame - lastFrame < merge) {
      // one attack spread over a few windows: keep its start, remember its hardest rise
      last.strength = Math.max(last.strength, rise / peak);
      lastFrame = frame;
      continue;
    }
    onsets.push({ at: frame / length, strength: rise / peak });
    lastFrame = frame;
  }
  return onsets;
}

/** Picks from `order` in turn, keeping picks at least `gap` apart, and returns them in time order. */
function spaced(order: number[], count: number, gap: number): number[] {
  const picked: number[] = [];
  for (const at of order) {
    if (picked.length >= count) break;
    if (picked.every((p) => Math.abs(p - at) >= gap)) picked.push(at);
  }
  return picked.sort((a, b) => a - b);
}

/** The hardest-hitting moments of the sample, spread out so pads don't sit on top of each other. */
export function findBestSamples(
  onsets: SampleOnset[],
  start: number,
  end: number,
  count = 16,
): number[] {
  const gap = (end - start) / (count * 3);
  const order = [...onsets].sort((a, b) => b.strength - a.strength).map((o) => o.at);
  return spaced(order, count, gap);
}

/** A random pick of hits (random spots when the sample has too few), a new set every press. */
export function randomSamples(
  onsets: SampleOnset[],
  start: number,
  end: number,
  count = 16,
  rng: () => number = Math.random,
): number[] {
  const gap = (end - start) / (count * 3);
  const order = onsets.map((o) => o.at);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  // too few hits to fill the pads: add random spots, tried after the real hits
  for (let i = 0; i < count * 4; i++) order.push(start + rng() * (end - start) * 0.97);
  return spaced(order, count, gap);
}

/** Cuts on the sample's beats. With more beats than pads it cuts every 2, 4, 8… beats instead. */
export function beatCuts(
  duration: number,
  start: number,
  end: number,
  bpm: number,
  firstBeat: number,
  max = 16,
): number[] {
  if (!(duration > 0) || !(bpm > 0) || end <= start) return [];
  const beat = 60 / bpm;
  const a = start * duration,
    b = end * duration;
  let first = firstBeat + Math.ceil((a - firstBeat) / beat - 1e-6) * beat;
  if (first < a) first = a;
  const beats = Math.floor((b - first) / beat - 1e-6) + 1;
  if (beats < 1) return [];
  let every = 1;
  while (beats / every > max) every *= 2;
  const cuts: number[] = [];
  for (let t = first; t < b - 0.01 && cuts.length < max; t += beat * every) cuts.push(t / duration);
  return cuts;
}

/** Trimmed audio as one channel, limited to `maxSeconds`. */
export function trimmedMono(
  channels: Float32Array[],
  sampleRate: number,
  start: number,
  end: number,
  maxSeconds = 90,
): Float32Array {
  const length = channels[0]?.length ?? 0;
  const from = Math.floor(start * length);
  const to = Math.min(Math.floor(end * length), from + Math.floor(maxSeconds * sampleRate));
  const mono = new Float32Array(Math.max(0, to - from));
  for (const channel of channels)
    for (let i = 0; i < mono.length; i++) mono[i]! += (channel[from + i] ?? 0) / channels.length;
  return mono;
}

export interface SampleKey {
  /** 0 = C … 11 = B */
  root: number;
  minor: boolean;
  /** 0…1: how clearly this key beat the next best guess */
  confidence: number;
}

const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const NOTE_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];

function correlation(a: number[], b: number[], shift: number) {
  let ma = 0,
    mb = 0;
  for (let i = 0; i < 12; i++) {
    ma += a[i]! / 12;
    mb += b[i]! / 12;
  }
  let num = 0,
    da = 0,
    db = 0;
  for (let i = 0; i < 12; i++) {
    const x = a[(i + shift) % 12]! - ma,
      y = b[i]! - mb;
    num += x * y;
    da += x * x;
    db += y * y;
  }
  return da > 0 && db > 0 ? num / Math.sqrt(da * db) : 0;
}

/** Musical key estimate from the notes that carry the most energy. Null when there are no clear notes. */
export function detectSampleKey(mono: Float32Array, sampleRate: number): SampleKey | null {
  const factor = Math.max(1, Math.floor(sampleRate / 11025));
  const rate = sampleRate / factor;
  const total = Math.min(Math.floor(mono.length / factor), Math.floor(rate * 40));
  const size = 4096;
  if (total < size) return null;
  const down = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    let sum = 0;
    for (let j = 0; j < factor; j++) sum += mono[i * factor + j] ?? 0;
    down[i] = sum / factor;
  }
  const hann = new Float32Array(size);
  for (let i = 0; i < size; i++) hann[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1));
  const notes: { pitch: number; coeff: number }[] = [];
  for (let midi = 48; midi <= 95; midi++) {
    const freq = 440 * 2 ** ((midi - 69) / 12);
    if (freq < rate / 2)
      notes.push({ pitch: midi % 12, coeff: 2 * Math.cos((2 * Math.PI * freq) / rate) });
  }
  const chroma = new Array<number>(12).fill(0);
  const frame = new Float32Array(size);
  for (let at = 0; at + size <= total; at += size) {
    let level = 0;
    for (let i = 0; i < size; i++) {
      const x = down[at + i]! * hann[i]!;
      frame[i] = x;
      level += x * x;
    }
    if (level / size < 1e-7) continue;
    for (const note of notes) {
      let s1 = 0,
        s2 = 0;
      for (let i = 0; i < size; i++) {
        const s0 = frame[i]! + note.coeff * s1 - s2;
        s2 = s1;
        s1 = s0;
      }
      chroma[note.pitch]! += Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - note.coeff * s1 * s2));
    }
  }
  if (!chroma.some((v) => v > 0)) return null;
  let best: SampleKey = { root: 0, minor: false, confidence: 0 },
    top = -Infinity,
    second = -Infinity;
  for (let root = 0; root < 12; root++)
    for (const minor of [false, true]) {
      const score = correlation(chroma, minor ? MINOR : MAJOR, root);
      if (score > top) {
        second = top;
        top = score;
        best = { root, minor, confidence: 0 };
      } else if (score > second) second = score;
    }
  if (top <= 0) return null;
  return { ...best, confidence: Math.max(0, Math.min(1, (top - second) * 4)) };
}

/** "A minor", moved by `shift` semitones (the pad's tune changes the key that is heard). */
export function sampleKeyName(root: number, minor: boolean, shift = 0) {
  const note = NOTE_NAMES[(((root + Math.round(shift)) % 12) + 12) % 12];
  return `${note} ${minor ? "minor" : "major"}`;
}

/** Tempo that is heard once the pad's tune (which also changes speed) is applied. */
export const heardBpm = (sampleBpm: number, pitch: number) => sampleBpm * 2 ** (pitch / 12);

/**
 * New length, in percent, that makes a sample at `bpm` fit `songBpm` with its pitch kept.
 * Half and double time are folded so a 60 BPM loop in a 120 BPM song is left alone.
 */
export function tempoMatchPercent(bpm: number, songBpm: number) {
  if (!(bpm > 0) || !(songBpm > 0)) return 100;
  let percent = (bpm / songBpm) * 100;
  while (percent > 141.5) percent /= 2;
  while (percent < 70.7) percent *= 2;
  return percent;
}

/** New length, in percent, that cancels the speed change of tuning a pad by `semitones`. */
export const keyShiftPercent = (semitones: number) => 100 * 2 ** (semitones / 12);
