/**
 * Lets a Melody Match voice preview change while the song plays: the song scheduler only starts
 * an audio clip at its first step, so a clip that is made or replaced mid-loop would stay silent
 * (or keep its old sound) until the loop comes round. This starts the new audio at the position
 * the song is at right now, and again at any loop start the scheduler had already queued.
 */
import { getEngine } from "./audio-engine";
import { activeSongClock, type SongClock } from "./song-clock";

export interface LiveStart {
  /** seconds from now */
  delay: number;
  /** seconds into the audio */
  offset: number;
  /** seconds to play */
  length: number;
}

/** Where a loop of `loopSteps`, tiled from step 0, has to start so it is heard at once. Pure. */
export function liveStarts(
  clock: SongClock,
  now: number,
  loopSteps: number,
  duration: number,
): LiveStart[] {
  if (!(loopSteps > 0) || !(duration > 0) || !(clock.dur > 0)) return [];
  const sec = clock.dur;
  const out: LiveStart[] = [];
  const timeOf = (step: number) => clock.time + (step - clock.step) * sec;
  let pos = clock.step + (now - clock.time) / sec;
  let from = Math.floor(pos / loopSteps) * loopSteps + loopSteps;
  let room = Infinity;
  const loop = clock.loopRange;
  if (loop && pos < loop[0]) {
    // The scheduler has already wrapped: we are still hearing the end of the loop.
    const [lo, hi] = loop;
    pos += hi - lo;
    room = (hi - pos) * sec;
    const into = (lo % loopSteps) * sec;
    if (into < duration - 0.03)
      out.push({ delay: Math.max(0, timeOf(lo) - now), offset: into, length: duration - into });
    from = Math.floor(lo / loopSteps) * loopSteps + loopSteps;
  } else if (loop && pos < loop[1]) room = (loop[1] - pos) * sec;
  if (pos >= 0) {
    const into = (pos % loopSteps) * sec;
    const length = Math.min(duration - into, room);
    if (length > 0.03) out.push({ delay: 0, offset: into, length });
  }
  // Loop starts the scheduler queued before it knew about the new audio.
  for (let b = Math.max(0, from); b <= clock.step; b += loopSteps)
    out.push({ delay: Math.max(0, timeOf(b) - now), offset: 0, length: duration });
  return out;
}

/** Swaps what a preview channel is playing for `url`, in time with the song, without a gap. */
export function playLoopNow(trackId: string, url: string, loopSteps: number, duration: number) {
  const engine = getEngine();
  const ctx = engine.ctx;
  if (!ctx) return;
  const now = ctx.currentTime + 0.03;
  const clock = activeSongClock(ctx.currentTime);
  if (!clock) return;
  engine.stopSamples(trackId);
  for (const s of liveStarts(clock, now, loopSteps, duration))
    engine.playClip(
      trackId,
      { url, offset: s.offset, length: s.length, fadeIn: 0.01 },
      now + s.delay,
    );
}
