import { useCallback, useEffect, useRef, useState } from "react";

/** A studio update that lands within this many ms (one frame plus a little) needs no pacing. */
export const FREE_MS = 24;
/** Longest pause between two pushes while a control is held. */
export const MAX_REST_MS = 250;
/** A wheel turn only moves a knob once nothing else has been scrolled for this long. */
export const WHEEL_SETTLE_MS = 350;
/** Steps scheduled ahead never exceed this, however long the page stalls. */
export const MAX_AHEAD = 1.25;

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
  const stall = Math.max(stallMs > 0 ? stallMs : 0, braced);
  if (!(stall > 0)) return base;
  return Math.min(Math.max(base, MAX_AHEAD), Math.max(base, base + (stall / 1000) * 1.25));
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
