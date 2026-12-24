import { useCallback, useEffect, useRef, useState } from "react";
import { getEngine } from "./audio-engine";
import { applyPreset } from "./presets";
import type { GeneratedPattern } from "./generated-pattern";
import { loopNotesInWindow } from "./loop-window";
import { activeSongClock } from "./song-clock";
import { onBrace, scheduleAhead, trackStall } from "./smooth-control";
import { keyShiftAt, songParts } from "./song-arranger";

/** How far ahead notes are handed to the audio engine; edits are heard within this time. */
const AHEAD = 0.1;
const TICK_MS = 25;
const VOICE = "bassgen-run";

/** Use the song position at the note's audio time, not the unwrapped preview loop. */
function arrangedPitch(pitch: number, when: number, now: number): number {
  const song = activeSongClock(now);
  if (!song) return pitch;
  let step = Math.floor(song.step + (when - song.time) / song.dur + 1e-6);
  if (song.loopRange) {
    const [lo, hi] = song.loopRange;
    const length = hi - lo;
    if (length > 0 && (step >= hi || step < lo))
      step = lo + ((((step - lo) % length) + length) % length);
  }
  return pitch + keyShiftAt(songParts(), step);
}

/**
 * Plays a generated pattern on its own, looped — the song on the timeline is not started,
 * and nothing is added to the project. Used by the Bass Generator "Run (bass only)".
 * Notes are played live through the real synth voice a few moments ahead, so a knob turn,
 * another sound or another synth is heard on the very next note instead of after a re-render.
 * While the song plays, the loop sits on the song's grid.
 */
export function useLoopPreview() {
  const live = useRef<{ pattern: GeneratedPattern; bpm: number } | null>(null);
  /** Loop position (absolute steps) scheduled so far, and the audio time it falls on. */
  const cursor = useRef({ pos: 0, time: 0 });
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const offBrace = useRef<(() => void) | null>(null);
  /** Longest recent page stall (ms): notes are queued further ahead while the page is busy. */
  const stall = useRef({ ms: 0, last: 0 });
  const [playing, setPlaying] = useState(false);

  const tick = useCallback(() => {
    const cur = live.current;
    const engine = getEngine();
    const ctx = engine.ctx;
    if (!cur || !ctx) return;
    const { pattern, bpm } = cur;
    const now = ctx.currentTime;
    const wall = performance.now();
    const st = stall.current;
    st.ms = st.last ? trackStall(st.ms, wall - st.last - TICK_MS) : 0;
    st.last = wall;
    const song = activeSongClock(now);
    const stepSec = song?.dur ?? 60 / Math.max(1, bpm) / 4;
    engine.tempo = 60 / stepSec / 4;
    const c = cursor.current;
    // Keep an unwrapped audio clock. The song step wraps at its loop boundary,
    // but our position keeps counting; remapping it every tick would postpone
    // the next bass note by another whole song loop on each pass.
    if (c.time < now) {
      // Fell behind (first tick, or a sleeping tab): pick up from now rather than replaying a burst.
      c.pos = song ? song.step + (now - song.time) / song.dur : c.pos + (now - c.time) / stepSec;
      c.time = now;
    }
    const to = c.pos + (now + scheduleAhead(AHEAD, st.ms) - c.time) / stepSec;
    if (!(to > c.pos)) return;
    const patch = pattern.patch ?? applyPreset(pattern.instrument ?? "Init Saw");
    for (const { note, at } of loopNotesInWindow(pattern.notes ?? [], pattern.steps, c.pos, to)) {
      const when = c.time + (at - c.pos) * stepSec + 0.002;
      engine.playNote(
        VOICE,
        patch,
        arrangedPitch(note.pitch, when, now),
        Math.max(0.01, note.length * stepSec),
        note.velocity,
        when,
      );
    }
    c.time += (to - c.pos) * stepSec;
    c.pos = to;
  }, []);

  const halt = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    offBrace.current?.();
    offBrace.current = null;
    live.current = null;
  };

  const stop = useCallback(() => {
    halt();
    getEngine().silenceChannels([VOICE]);
    setPlaying(false);
  }, []);

  /** Start, or swap in new notes/sound while running. Call from the tap itself so phone audio unlocks. */
  const play = useCallback(
    (pattern: GeneratedPattern, bpm: number) => {
      const ctx = getEngine().init();
      const previous = live.current;
      if (timer.current) {
        // Tempo changes keep the queued boundary and absolute step intact: never
        // restart the loop, replay its first note, or retire held voices.
        live.current = { pattern, bpm };
        if (
          previous &&
          (previous.pattern.notes !== pattern.notes || previous.pattern.patch !== pattern.patch)
        ) {
          // Replace old sounding/queued voices at the current loop position, not at
          // the next note (a sustained chord could otherwise keep the old preset for bars).
          const now = ctx.currentTime;
          const stepSec = activeSongClock(now)?.dur ?? 60 / Math.max(1, previous.bpm) / 4;
          const pos = cursor.current.pos - (cursor.current.time - now) / stepSec;
          const nextStepSec = activeSongClock(now)?.dur ?? 60 / Math.max(1, bpm) / 4;
          const engine = getEngine();
          engine.silenceChannels([VOICE]);
          const patch = pattern.patch ?? applyPreset(pattern.instrument ?? "Init Saw");
          for (const note of pattern.notes ?? []) {
            if (note.step < 0 || note.step >= pattern.steps || !(pattern.steps > 0)) continue;
            const start = Math.floor((pos - note.step) / pattern.steps) * pattern.steps + note.step;
            const remaining = start + note.length - pos;
            if (start < pos - 1e-9 && remaining > 1e-9)
              engine.playNote(
                VOICE,
                patch,
                arrangedPitch(note.pitch, now + 0.002, now),
                remaining * nextStepSec,
                note.velocity,
                now + 0.002,
              );
          }
          cursor.current = { pos, time: now };
          tick();
        }
        return;
      }
      live.current = { pattern, bpm };
      const first = pattern.notes?.length ? Math.min(...pattern.notes.map((n) => n.step)) : 0;
      const when = ctx.currentTime + 0.03;
      const song = activeSongClock(ctx.currentTime);
      // Align once to the song, then continue across any number of song wraps.
      cursor.current = {
        pos: song ? song.step + (when - song.time) / song.dur : Math.floor(first),
        time: when,
      };
      timer.current = setInterval(tick, TICK_MS);
      offBrace.current?.();
      offBrace.current = onBrace(tick);
      setPlaying(true);
      tick();
    },
    [tick],
  );

  useEffect(() => halt, []);

  /** Where the looping preview is right now, 0–1 through the loop (null when silent). For step lights. */
  const phase = useCallback((): number | null => {
    const cur = live.current;
    const now = getEngine().ctx?.currentTime;
    if (!cur || now == null || !(cur.pattern.steps > 0)) return null;
    const stepSec = activeSongClock(now)?.dur ?? 60 / Math.max(1, cur.bpm) / 4;
    const pos = cursor.current.pos - (cursor.current.time - now) / stepSec;
    const steps = cur.pattern.steps;
    return (((pos % steps) + steps) % steps) / steps;
  }, []);

  return { playing, play, stop, phase };
}
