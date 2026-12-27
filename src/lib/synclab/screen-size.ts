import { useSyncExternalStore } from "react";
import { braceForStall } from "./smooth-control";

const KEY = "synclab.desktop-screen-size";
const listeners = new Set<() => void>();
let size = 100;
let dragging = false;
let finishDrag: (() => void) | undefined;
let dragControl: HTMLElement | undefined;
export function beginScreenSizeDrag(control?: HTMLElement) {
  dragControl = control;
  dragging = true;
}
export function endScreenSizeDrag() {
  dragging = false;
  finishDrag?.();
  dragControl?.style.removeProperty("--desktop-screen-zoom");
  dragControl = undefined;
}
export function clampScreenSize(value: number) {
  return Number.isFinite(value) ? Math.min(150, Math.max(75, Math.round(value / 5) * 5)) : 100;
}
/** Pointer coordinates stay in the original screen-space rail, even as the studio zooms. */
export function draggedScreenSize(value: number, deltaX: number, railWidth: number) {
  return clampScreenSize(value + (deltaX / Math.max(1, railWidth)) * 75);
}
export function setScreenSize(value: number) {
  const next = clampScreenSize(value);
  if (next === size) return;
  braceForStall();
  size = next;
  try {
    localStorage.setItem(KEY, String(size));
  } catch {
    /* device storage blocked */
  }
  for (const listener of listeners) listener();
}
export function useScreenSize() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    () => size,
    () => 100,
  );
}
/** Mounted only for the desktop studio; portals share the same body zoom. */
export function startScreenSize() {
  try {
    size = clampScreenSize(Number(localStorage.getItem(KEY) ?? 100));
  } catch {
    size = 100;
  }
  let displayed = size;
  let frame = 0;
  let previousTime: number | undefined;
  let layoutSize = size;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const paint = () => {
    // Scope the moving value to the small controller, not the entire studio's style tree.
    dragControl?.style.setProperty("--desktop-screen-zoom", String(displayed / 100));
    document.body.style.transformOrigin = "0 0";
    document.body.style.transform = `scale(${displayed / layoutSize})`;
  };
  const commit = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    displayed = size;
    layoutSize = size;
    document.body.style.zoom = String(size / 100);
    document.body.style.removeProperty("transform");
    document.body.style.removeProperty("transform-origin");
    document.body.style.removeProperty("will-change");
    document.documentElement.style.setProperty("--desktop-screen-zoom", String(size / 100));
    document.documentElement.style.setProperty(
      "--desktop-screen-height",
      `${(window.innerHeight * 100) / size}px`,
    );
  };
  finishDrag = commit;
  const apply = () => {
    if (motion.matches || document.documentElement.hasAttribute("data-reduce-motion")) {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = undefined;
      displayed = size;
      if (dragging) paint();
      else commit();
      return;
    }
    // A drag changes the destination, not the running animation. Never restart its clock.
    if (frame) return;
    document.body.style.willChange = "transform";
    previousTime = undefined;
    const tick = (now: number) => {
      // Bound delayed frames so a busy editor cannot make one huge visual jump.
      const elapsed =
        previousTime === undefined ? 16 : Math.min(32, Math.max(0, now - previousTime));
      previousTime = now;
      displayed += (size - displayed) * (1 - Math.exp(-elapsed / 50));
      const settled = Math.abs(size - displayed) < 0.02;
      if (settled) displayed = size;
      paint();
      if (settled && !dragging) commit();
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
  listeners.add(apply);
  window.addEventListener("resize", commit);
  motion.addEventListener("change", apply);
  commit();
  for (const listener of listeners) if (listener !== apply) listener();
  return () => {
    cancelAnimationFrame(frame);
    listeners.delete(apply);
    window.removeEventListener("resize", commit);
    motion.removeEventListener("change", apply);
    document.body.style.removeProperty("zoom");
    document.body.style.removeProperty("transform");
    document.body.style.removeProperty("transform-origin");
    document.body.style.removeProperty("will-change");
    dragging = false;
    dragControl = undefined;
    finishDrag = undefined;
    document.documentElement.style.removeProperty("--desktop-screen-height");
    document.documentElement.style.removeProperty("--desktop-screen-zoom");
  };
}
