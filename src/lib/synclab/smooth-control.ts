import { useCallback, useEffect, useRef, useState } from "react";

/** A studio update that lands within this many ms (one frame plus a little) needs no pacing. */
export const FREE_MS = 24;
/** Longest pause between two pushes while a control is held. */
export const MAX_REST_MS = 250;
/** A wheel turn only moves a knob once nothing else has been scrolled for this long. */
export const WHEEL_SETTLE_MS = 350;
/** Steps queued ahead for an announced redraw never exceed this… */
export const MAX_AHEAD = 1.25;
/** …except while the page really is stalling longer than that (a slow phone redrawing the desk). */
export const MAX_STALL_AHEAD = 2.5;

/**
 * How long a held control waits before pushing its next value, given how long the last push kept
 * the page busy. Cheap updates go out every frame; expensive ones leave the page as much free time
 * as they took, so the song scheduler, playhead and meters keep running during a drag.
 */
export function restAfter(costMs: number): number {
  if (!(costMs > FREE_MS)) return 0;
  return Math.min(MAX_REST_MS, costMs);
}

/**
 * Seconds of song to queue ahead, given the longest recent main-thread stall (ms). Grows with the
 * stall so busy moments never reach the audio, and falls back to the base as the page recovers.
 * During a brace pass it also covers the announced redraw, once: the announced stall is never
 * remembered, so the look-ahead is back to normal as soon as that queue has played out.
 */
export function scheduleAhead(base: number, stallMs: number): number {
  const ahead = (stall: number, cap: number) =>
    stall > 0 ? Math.min(Math.max(base, cap), base + (stall / 1000) * 1.25) : base;
  return Math.max(ahead(braced, MAX_AHEAD), ahead(stallMs, MAX_STALL_AHEAD));
}

/** Stall (ms) every scheduler assumes when the app announces a heavy redraw (braceForStall). */
export const BRACE_MS = 800;
/**
 * Stall (ms) assumed for an edit to what the beat plays (a drum step). Kept short: whatever is
 * queued ahead can no longer change, so a long queue would make the next step edit heard late.
 */
export const EDIT_BRACE_MS = 240;
let braced = 0;
const bracePumps = new Set<() => void>();

/** Longest recent measured stall, fading by half roughly every 0.7 s of 20 ms scheduler passes. */
export function trackStall(previousMs: number, lateMs: number): number {
  return Math.max(lateMs > 0 ? lateMs : 0, previousMs * 0.98);
}

let missed = 0;
/** A scheduler had to drop steps that were already too late to play (an audible gap). */
export function noteMissedSteps(count: number) {
  if (count > 0) missed += count;
}
/** Steps dropped since the page opened; diagnostics and tests read this, it is never stored. */
export const missedSteps = () => missed;

/** A running scheduler registers its pass here so it can queue ahead before a known stall. */
export function onBrace(pump: () => void): () => void {
  watchHeavyClicks();
  bracePumps.add(pump);
  return () => {
    bracePumps.delete(pump);
  };
}

/**
 * Call right before something known to keep the page busy that does not change what is heard
 * (opening a screen, picking a channel): every running scheduler queues its full look-ahead now,
 * so the sound carries on through the redraw instead of waiting to find out the page stalled.
 * Edits to the song itself use braceAfterEdit, or the old notes would be queued first.
 */
export function braceForStall(ms: number = BRACE_MS) {
  if (bracePumps.size === 0) return;
  braced = ms;
  try {
    for (const pump of [...bracePumps]) pump();
  } finally {
    braced = 0;
  }
}

let pendingEdit = 0;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Call around an edit that changes what the song plays. The song is queued ahead only once the
 * edit has reached the scheduler (editApplied, called by the store as it takes the new tracks,
 * before the rest of the studio redraws), so the queue holds the edited beat, never the old one.
 */
export function braceAfterEdit(ms: number = BRACE_MS) {
  if (bracePumps.size === 0) return;
  pendingEdit = Math.max(pendingEdit, ms);
  // An edit that changes nothing never redraws the store: brace anyway on the next turn.
  if (!pendingTimer) pendingTimer = setTimeout(editApplied, 0);
}

/** The store has taken the edited tracks: queue ahead now if an edit asked for it. */
export function editApplied() {
  if (pendingTimer) clearTimeout(pendingTimer);
  pendingTimer = null;
  if (!(pendingEdit > 0)) return;
  const ms = pendingEdit;
  pendingEdit = 0;
  braceForStall(ms);
}

/** Surfaces whose buttons open windows, swap effects or redraw the desk in one go (.fx-face = a rack effect). */
const HEAVY_SURFACES =
  '[role="dialog"],[role="menu"],[role="listbox"],[data-radix-popper-content-wrapper],.mx-console,.fx-face';
const HEAVY_CONTROLS =
  'button,[role="menuitem"],[role="menuitemradio"],[role="menuitemcheckbox"],[role="option"],[role="tab"]';

/**
 * True when a press on this element should queue the song ahead first: a button, menu item,
 * option or tab on the mixer or inside a menu/window. Knobs and faders never count; they are
 * paced instead and must be heard at once.
 */
export function shouldBraceClick(target: unknown): boolean {
  const el = target as { closest?: (selector: string) => unknown } | null;
  if (typeof el?.closest !== "function") return false;
  // Step cells change the beat itself: they brace after the edit lands (braceAfterEdit).
  if (el.closest('[role="slider"],input[type="range"],[data-song-edit]')) return false;
  return !!el.closest(HEAVY_CONTROLS) && !!el.closest(HEAVY_SURFACES);
}

let clickWatch = false;
/** Braces before any mixer/menu/window button acts (once; started with the first scheduler). */
function watchHeavyClicks() {
  if (typeof window === "undefined" || clickWatch) return;
  clickWatch = true;
  const brace = (e: Event) => {
    if (shouldBraceClick(e.target)) braceForStall();
  };
  // Capture on window runs before the app's own handlers; menus act on pointerup, buttons on click.
  window.addEventListener("pointerup", brace, { capture: true, passive: true });
  window.addEventListener("click", brace, { capture: true, passive: true });
}

/** Whether a wheel event may turn a control: not while (or just after) something else scrolled. */
export function wheelMayTurn(now: number, lastForeignWheel: number): boolean {
  return now - lastForeignWheel > WHEEL_SETTLE_MS;
}

let lastForeignWheel = -Infinity;
let wheelWatch = false;
/** Starts noticing page scrolling (once); controls call this when they appear. */
export function watchWheel() {
  if (typeof window === "undefined" || wheelWatch) return;
  wheelWatch = true;
  window.addEventListener(
    "wheel",
    (e) => {
      const target = e.target as Element | null;
      if (!target?.closest?.("[data-wheel-control]")) noteForeignWheel();
    },
    { capture: true, passive: true },
  );
}
/** Marks wheel activity that belongs to scrolling, not to a control. */
export function noteForeignWheel(now = performance.now()) {
  lastForeignWheel = now;
}
/** True when a wheel event over a control is a deliberate turn rather than a passing scroll. */
export function controlWheelAllowed(now = performance.now()): boolean {
  watchWheel();
  if (wheelMayTurn(now, lastForeignWheel)) return true;
  // Still part of the same scroll: keep ignoring until the scrolling really stops.
  noteForeignWheel(now);
  return false;
}

interface Pace<T> {
  send: (v: T) => void;
  pending: { v: T } | null;
  busyUntil: number;
  timer: ReturnType<typeof setTimeout> | null;
  idle: ReturnType<typeof setTimeout> | null;
  settled: boolean;
}

/**
 * Keeps a held knob or slider under the hand: the control shows its own value at once, while the
 * studio (and through it the sound) gets values no faster than it can take them. `settle` sends the
 * last value when the gesture ends, so nothing is lost.
 */
export function usePacedValue<T>(
  value: T,
  send: (v: T) => void,
  same: (a: T, b: T) => boolean = Object.is,
) {
  const [local, setLocal] = useState<{ v: T } | null>(null);
  const pace = useRef<Pace<T>>({
    send,
    pending: null,
    busyUntil: 0,
    timer: null,
    idle: null,
    settled: true,
  });
  pace.current.send = send;

  const dispatch = useCallback((v: T) => {
    const p = pace.current;
    if (p.timer) clearTimeout(p.timer);
    p.timer = null;
    p.pending = null;
    const t0 = performance.now();
    p.busyUntil = t0 + MAX_REST_MS;
    p.send(v);
    const measured = () => {
      const now = performance.now();
      p.busyUntil = now + restAfter(now - t0);
      if (p.pending) arm();
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(measured);
    else p.busyUntil = t0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const arm = useCallback(() => {
    const p = pace.current;
    if (p.timer) clearTimeout(p.timer);
    p.timer = setTimeout(
      () => {
        p.timer = null;
        if (p.pending) dispatch(p.pending.v);
      },
      Math.max(0, p.busyUntil - performance.now()),
    );
  }, [dispatch]);

  const hold = useCallback((ms: number) => {
    const p = pace.current;
    if (p.idle) clearTimeout(p.idle);
    p.idle = setTimeout(() => {
      p.idle = null;
      setLocal(null);
    }, ms);
  }, []);

  /** A new value from the hand: shown at once, pushed to the studio as fast as it can follow. */
  const change = useCallback(
    (v: T) => {
      const p = pace.current;
      p.settled = false;
      setLocal({ v });
      // A gesture whose end never arrives must not keep the control deaf to the studio.
      hold(1500);
      if (performance.now() >= p.busyUntil) dispatch(v);
      else {
        p.pending = { v };
        arm();
      }
    },
    [arm, dispatch, hold],
  );

  /** The gesture ended: send the last value now and hand the display back to the studio. */
  const settle = useCallback(() => {
    const p = pace.current;
    if (p.pending) dispatch(p.pending.v);
    p.settled = true;
    hold(400);
  }, [dispatch, hold]);

  // Once the studio shows what the hand set, follow the studio again.
  useEffect(() => {
    const p = pace.current;
    if (!p.settled || !local || !same(value, local.v)) return;
    if (p.idle) clearTimeout(p.idle);
    p.idle = null;
    setLocal(null);
  }, [value, local, same]);

  useEffect(() => {
    const p = pace.current;
    return () => {
      if (p.timer) clearTimeout(p.timer);
      if (p.idle) clearTimeout(p.idle);
      if (p.pending) p.send(p.pending.v);
      p.pending = null;
    };
  }, []);

  return { shown: local ? local.v : value, change, settle };
}

/**
 * Edits that are heard now and drawn a moment later (hardware knobs and faders, held controls).
 * `view` is the saved state with every waiting edit applied — what the audio engine and the song
 * scheduler read — and `take` hands the waiting edits to the screen as one update.
 */
export function liveEdits<T>() {
  let edits: ((value: T) => T)[] = [];
  let base: T | undefined;
  let out: T | undefined;
  let done = 0;
  return {
    add(edit: (value: T) => T) {
      edits.push(edit);
    },
    view(state: T): T {
      if (!edits.length) return state;
      if (base !== state) {
        base = state;
        out = state;
        done = 0;
      }
      for (; done < edits.length; done += 1) out = edits[done]!(out as T);
      return out as T;
    },
    take(): (value: T) => T {
      const run = edits;
      edits = [];
      base = undefined;
      out = undefined;
      done = 0;
      return (value) => run.reduce((v, edit) => edit(v), value);
    },
    get size() {
      return edits.length;
    },
  };
}

/** The next painted frame, or soon after when the window is hidden and frames are not drawn. */
function nextFrame(run: () => void) {
  let ran = false;
  const once = () => {
    if (ran) return;
    ran = true;
    clearTimeout(timer);
    run();
  };
  const timer = setTimeout(once, 120);
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(once);
}

/** Longest pause between two paced redraws. */
export const COMMIT_REST_MS = 600;
/** A stream of hardware moves is drawn once the hand rests this long… */
export const STREAM_QUIET_MS = 60;
/** …or at the latest this long after the first undrawn move. */
export const STREAM_HOLD_MS = 900;
/** While a hardware knob keeps turning, the studio is redrawn at most this often. */
export const STREAM_MIN_HOLD_MS = 150;
/** While an on-screen knob or fader is held and redraws are slow, the studio is redrawn at most this often. */
export const SCREEN_MIN_HOLD_MS = 100;
/**
 * Mixer faders and pan knobs show their own position straight away (live-mix.ts), so the studio
 * itself is redrawn only once the hand has rested this long, or after a very long move.
 */
export const REST_QUIET_MS = 250;
export const REST_HOLD_MS = 4000;

/**
 * Gathers screen updates into one per frame and, when drawing one kept the page busy, rests as
 * long as it took (restAfter). A stream of controller messages therefore costs one redraw at a
 * time instead of one each, so they never queue up behind the screen or starve the song clock.
 *
 * `stream` marks hardware knob/fader moves, which are already heard: they are drawn when the hand
 * rests (STREAM_QUIET_MS) or a little after the first undrawn move, never once per message or per
 * frame, because every redraw is a moment in which the next message cannot be heard.
 * `"rest"` is for moves whose own control already follows the hand: drawn only when it rests.
 */
export function pacedCommits({
  frame = nextFrame,
  now = () => performance.now(),
  later = (run, ms) => {
    const id = setTimeout(run, ms);
    return () => clearTimeout(id);
  },
  before,
}: {
  frame?: (run: () => void) => void;
  now?: () => number;
  later?: (run: () => void, ms: number) => () => void;
  /** Called just before a redraw expected to keep the page busy, with how long the last one took. */
  before?: (expectedMs: number) => void;
} = {}) {
  let queue: (() => void)[] = [];
  let scheduled = false;
  let framed = false;
  let cancel: (() => void) | null = null;
  let busyUntil = 0;
  let lastCost = 0;
  let deadline = 0;
  const flush = () => {
    scheduled = false;
    framed = false;
    cancel?.();
    cancel = null;
    if (!queue.length) return;
    const run = queue;
    queue = [];
    if (lastCost > FREE_MS) before?.(lastCost);
    const t0 = now();
    for (const commit of run) commit();
    frame(() => {
      lastCost = now() - t0;
      // A slow redraw is followed by as much free time as it took, so the page stays usable.
      busyUntil = now() + (lastCost > FREE_MS ? Math.min(COMMIT_REST_MS, lastCost) : 0);
    });
  };
  const toFrame = () => {
    framed = true;
    cancel = null;
    frame(flush);
  };
  return {
    add(commit: () => void, stream: boolean | "rest" = false) {
      queue.push(commit);
      const t = now();
      if (stream) {
        if (framed) return;
        const rest = stream === "rest";
        if (!scheduled) {
          scheduled = true;
          deadline =
            t +
            (rest
              ? REST_HOLD_MS
              : Math.min(STREAM_HOLD_MS, Math.max(STREAM_MIN_HOLD_MS, lastCost * 3)));
        }
        cancel?.();
        cancel = later(
          toFrame,
          Math.max(
            0,
            busyUntil - t,
            Math.min(rest ? REST_QUIET_MS : STREAM_QUIET_MS, deadline - t),
          ),
        );
        return;
      }
      if (framed) return;
      // An on-screen edit never waits behind a controller move that is still being held back.
      cancel?.();
      cancel = null;
      if (lastCost > FREE_MS) {
        // Redrawing is slow here, and the move is already heard and shown by its own control:
        // draw when the hand rests, or now and then during a long move, so the playhead, meters
        // and song clock get most of the time instead of half of it.
        const hold = t + Math.min(STREAM_HOLD_MS, Math.max(SCREEN_MIN_HOLD_MS, lastCost * 3));
        deadline = scheduled ? Math.min(deadline, hold) : hold;
        scheduled = true;
        cancel = later(
          toFrame,
          Math.max(0, busyUntil - t, Math.min(STREAM_QUIET_MS, deadline - t)),
        );
        return;
      }
      scheduled = true;
      const wait = busyUntil - t;
      if (wait > 0) cancel = later(toFrame, wait);
      else toFrame();
    },
    /** Draw everything waiting right now. */
    flush,
  };
}
