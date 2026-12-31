/**
 * Live DJ — the pure mixing rules (no browser APIs), shared by the player and tests.
 *
 * The Live DJ plays a list across the two decks: it works out where on the playing song to start
 * bringing the next one in, how the crossfader and bass move during a blend, and — for hip hop —
 * whether to scratch the next song in or juggle its first beats before dropping it.
 */
export type TrickMode = "auto" | "always" | "never";
export type TransitionKind = "blend" | "cut" | "scratch" | "juggle";

/** Tempos that read as hip hop / boom bap / R&B. Music files rarely say their style, so tempo decides. */
export const HIPHOP_BPM: readonly [number, number] = [70, 115];
export const hipHopTempo = (bpm: number) => bpm >= HIPHOP_BPM[0] && bpm <= HIPHOP_BPM[1];

/** Widest pitch change the DJ will use to match two songs. */
export const MATCH_RANGE = 0.16;

/** The speed that makes `bpm` play at `targetBpm` (half/double tempos count), and whether it is in reach. */
export function tempoMatch(bpm: number, targetBpm: number): { rate: number; ok: boolean } {
  if (!(bpm > 0) || !(targetBpm > 0)) return { rate: 1, ok: false };
  let target = targetBpm;
  while (target / bpm > 1.5) target /= 2;
  while (bpm / target > 1.5) target *= 2;
  const rate = target / bpm;
  return Math.abs(rate - 1) <= MATCH_RANGE ? { rate, ok: true } : { rate: 1, ok: false };
}

function rand01(seed: number) {
  let t = (seed + 0x6d2b79f5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * How the next song comes in. Songs whose tempos can be matched are blended beat on beat; hip hop
 * (or every song, when tricks are set to always) is sometimes scratched or juggled in instead,
 * the way a DJ varies a set. Songs that can't be matched are cut in on a bar line.
 */
export function pickTransition(o: {
  tricks: TrickMode;
  inBpm: number;
  matchable: boolean;
  seed: number;
}): TransitionKind {
  const tricks = o.tricks === "always" || (o.tricks === "auto" && hipHopTempo(o.inBpm));
  if (!tricks) return o.matchable ? "blend" : "cut";
  const r = rand01(o.seed);
  if (!o.matchable) return r < 0.7 ? "scratch" : "cut";
  return r < 0.4 ? "scratch" : r < 0.7 ? "juggle" : "blend";
}

/** How many beats each kind of transition takes on the playing song. */
export const TRICK_BEATS = 8;
export function transitionBeats(kind: TransitionKind, blendBars: number) {
  return kind === "blend" ? blendBars * 4 : kind === "cut" ? 4 : TRICK_BEATS;
}

export interface MixPlan {
  /** playing-song position (seconds) where the next song starts to come in */
  start: number;
  /** playing-song position where it has gone */
  end: number;
}

/**
 * Where on the playing song the transition happens: it ends on a bar line a few seconds before the
 * song runs out and starts the needed beats earlier. `now` (Mix now) starts on the next bar line.
 * Short songs get a shorter transition rather than one that starts in the past.
 */
export function planMix(o: {
  duration: number;
  firstBeat: number;
  bpm: number;
  position: number;
  beats: number;
  now?: boolean;
  tail?: number;
}): MixPlan {
  const beat = 60 / (o.bpm > 0 ? o.bpm : 120);
  const bar = beat * 4;
  const barAt = (pos: number) => o.firstBeat + Math.floor((pos - o.firstBeat) / bar + 1e-6) * bar;
  const lastEnd = Math.max(0, o.duration - 0.3);
  const soon = barAt(o.position + 0.25) + bar; // the next bar line that is still ahead
  let len = o.beats * beat;
  let start: number;
  if (o.now) start = soon;
  else {
    const end = barAt(Math.max(0, o.duration - (o.tail ?? 6)));
    start = end - len;
    if (start < soon) start = soon;
  }
  if (start + len > lastEnd) {
    // not enough song left: shorten in whole bars, or start right away as a last resort
    const bars = Math.floor((lastEnd - start) / bar);
    if (bars >= 1) len = bars * bar;
    else {
      start = Math.min(start, Math.max(o.position, lastEnd - beat));
      len = Math.max(0.05, lastEnd - start);
    }
  }
  return { start, end: start + len };
}

/**
 * A beat-matched blend at `u` (0 start … 1 end): the new song is brought up to ride with the old
 * one, the bass is swapped in the middle so two basslines never fight, then the old song is taken out.
 * `fade` is the crossfader travel (0 = old side, 1 = new side); lows are EQ knob values (0.5 = flat).
 */
export function blendAt(u: number, swapBass = true): { fade: number; lowOut: number; lowIn: number } {
  const t = Math.max(0, Math.min(1, u));
  const ease = (x: number) => x * x * (3 - 2 * x);
  const fade =
    t < 0.35 ? 0.5 * ease(t / 0.35) : t < 0.65 ? 0.5 : 0.5 + 0.5 * ease((t - 0.65) / 0.35);
  if (!swapBass) return { fade: ease(t), lowOut: 0.5, lowIn: 0.5 };
  const swap = Math.max(0, Math.min(1, (t - 0.45) / 0.1));
  const cut = 0.12;
  return { fade, lowOut: 0.5 - (0.5 - cut) * swap, lowIn: cut + (0.5 - cut) * swap };
}

/** One hit of a beat juggle: at beat `at`, play the song from its beat `src` for `len` beats. */
export interface JuggleHit {
  at: number;
  src: number;
  len: number;
}
const hits = (rows: [number, number, number][]): JuggleHit[] =>
  rows.map(([at, src, len]) => ({ at, src, len }));
/** Two-bar juggles of a song's first beats: doubles, back-to-the-one and a roll into the drop. */
const JUGGLES: JuggleHit[][] = [
  hits([
    [0, 0, 0.5], [0.5, 0, 0.5], [1, 0, 1], [2, 0, 0.5], [2.5, 0, 0.5], [3, 0, 1],
    [4, 0, 1], [5, 1, 1], [6, 0, 0.5], [6.5, 0, 0.5], [7, 0, 0.5], [7.5, 0, 0.5],
  ]),
  hits([
    [0, 0, 1], [1, 1, 1], [2, 0, 1], [3, 1, 1],
    [4, 0, 0.5], [4.5, 0, 0.5], [5, 1, 1], [6, 0, 0.5], [6.5, 1, 0.5], [7, 0, 1],
  ]),
  hits([
    [0, 0, 1], [1, 0, 1], [2, 0, 1], [3, 1, 1], [4, 0, 2],
    [6, 0, 0.5], [6.5, 0, 0.5], [7, 0, 0.25], [7.25, 0, 0.25], [7.5, 0, 0.25], [7.75, 0, 0.25],
  ]),
];
export const jugglePattern = (seed: number): JuggleHit[] =>
  JUGGLES[Math.abs(Math.floor(seed)) % JUGGLES.length] ?? JUGGLES[0]!;
export const juggleHitAt = (pattern: JuggleHit[], beat: number) =>
  pattern.find((h) => beat >= h.at && beat < h.at + h.len) ?? null;

/**
 * Renders a juggle from the song's audio (starting at its cue). `srcBeat` is the song's own beat
 * length, `outBeat` the beat it must land on, so the juggle sits on the playing song's tempo.
 */
export function renderJuggle(
  channels: Float32Array[],
  sampleRate: number,
  o: { srcBeat: number; outBeat: number; pattern: JuggleHit[]; beats?: number },
): { left: Float32Array; right: Float32Array; sampleRate: number } {
  const beats = o.beats ?? TRICK_BEATS;
  const outFrames = Math.max(1, Math.round(o.outBeat * sampleRate));
  const left = new Float32Array(outFrames * beats),
    right = new Float32Array(outFrames * beats);
  const srcL = channels[0],
    srcR = channels[1] ?? channels[0];
  if (!srcL || !srcR || !srcL.length) return { left, right, sampleRate };
  const rate = o.srcBeat / o.outBeat;
  const edge = Math.max(1, Math.round(0.003 * sampleRate));
  for (const h of o.pattern) {
    const base = Math.round(h.at * outFrames);
    const n = Math.min(left.length - base, Math.round(h.len * outFrames));
    const from = h.src * o.srcBeat * sampleRate;
    for (let i = 0; i < n; i++) {
      const pos = from + i * rate;
      const k = Math.floor(pos);
      if (k + 1 >= srcL.length) break;
      const f = pos - k;
      const g = Math.min(1, i / edge, (n - 1 - i) / edge);
      left[base + i] = ((srcL[k] ?? 0) * (1 - f) + (srcL[k + 1] ?? 0) * f) * g;
      right[base + i] = ((srcR[k] ?? 0) * (1 - f) + (srcR[k + 1] ?? 0) * f) * g;
    }
  }
  return { left, right, sampleRate };
}

/**
 * The next song to load. In order: the one after the last loaded (wrapping when Repeat is on).
 * Shuffle: any song not yet played this round. Songs already on a deck are never picked.
 */
export function nextInList(o: {
  ids: string[];
  lastId: string | null;
  played: ReadonlySet<string>;
  busy: ReadonlySet<string>;
  shuffle: boolean;
  repeat: boolean;
  seed: number;
}): { id: string | null; newRound: boolean } {
  const free = o.ids.filter((id) => !o.busy.has(id));
  if (!free.length) return { id: null, newRound: false };
  if (o.shuffle) {
    let pool = free.filter((id) => !o.played.has(id));
    let newRound = false;
    if (!pool.length) {
      if (!o.repeat) return { id: null, newRound: false };
      pool = free;
      newRound = true;
    }
    return { id: pool[Math.floor(rand01(o.seed) * pool.length)] ?? pool[0]!, newRound };
  }
  const at = o.lastId ? o.ids.indexOf(o.lastId) : -1;
  for (let n = 1; n <= o.ids.length; n++) {
    const i = at + n;
    if (i >= o.ids.length && !o.repeat) break;
    const id = o.ids[i % o.ids.length];
    if (id && !o.busy.has(id)) return { id, newRound: i >= o.ids.length };
  }
  return { id: null, newRound: false };
}
