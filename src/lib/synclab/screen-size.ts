import { useSyncExternalStore } from "react";
import { braceForStall } from "./smooth-control";

const KEY = "synclab.desktop-screen-size";
const listeners = new Set<() => void>();
let size = 100;
export function clampScreenSize(value: number) {
  return Number.isFinite(value) ? Math.min(150, Math.max(75, Math.round(value / 5) * 5)) : 100;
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
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const paint = () => {
    document.body.style.zoom = String(displayed / 100);
    document.documentElement.style.setProperty(
      "--desktop-screen-height",
      `${(window.innerHeight * 100) / displayed}px`,
    );
  };
  const apply = () => {
    cancelAnimationFrame(frame);
    const from = displayed;
    const target = size;
    if (motion.matches || document.documentElement.hasAttribute("data-reduce-motion")) {
      displayed = target;
      paint();
      return;
    }
    let started = performance.now();
    let firstFrame = true;
    const tick = (now: number) => {
      // A busy editor may delay the first paint; do not jump straight to the end.
      if (firstFrame) started = now - 16;
      firstFrame = false;
      const progress = Math.min(1, Math.max(0, (now - started) / 180));
      // Only zoom and its matching height change; no studio store updates per frame.
      displayed = from + (target - from) * (1 - (1 - progress) ** 3);
      paint();
      frame = progress < 1 ? requestAnimationFrame(tick) : 0;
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
  };
}
