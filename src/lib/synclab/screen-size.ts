import { useSyncExternalStore } from "react";
import { braceForStall } from "./smooth-control";

const KEY = "synclab.desktop-screen-size";
const listeners = new Set<() => void>();
let size = 100;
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
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const paint = () => {
    document.body.style.zoom = String(displayed / 100);
    document.documentElement.style.setProperty("--desktop-screen-zoom", String(displayed / 100));
    document.documentElement.style.setProperty(
      "--desktop-screen-height",
      `${(window.innerHeight * 100) / displayed}px`,
    );
  };
  const apply = () => {
    if (motion.matches || document.documentElement.hasAttribute("data-reduce-motion")) {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = undefined;
      displayed = size;
      paint();
      return;
    }
    // A drag changes the destination, not the running animation. Never restart its clock.
    if (frame) return;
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
      frame = settled ? 0 : requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };
  listeners.add(apply);
  window.addEventListener("resize", paint);
  motion.addEventListener("change", apply);
  paint();
  for (const listener of listeners) if (listener !== apply) listener();
  return () => {
    cancelAnimationFrame(frame);
    listeners.delete(apply);
    window.removeEventListener("resize", paint);
    motion.removeEventListener("change", apply);
    document.body.style.removeProperty("zoom");
    document.documentElement.style.removeProperty("--desktop-screen-height");
    document.documentElement.style.removeProperty("--desktop-screen-zoom");
  };
}
