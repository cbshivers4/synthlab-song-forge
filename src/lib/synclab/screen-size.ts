import { useSyncExternalStore } from "react";
import { braceForStall } from "./smooth-control";

const KEY = "synclab.desktop-screen-size";
const listeners = new Set<() => void>();
let size = 100;
export function clampScreenSize(value: number) {
  return Number.isFinite(value) ? Math.min(150, Math.max(75, Math.round(value / 5) * 5)) : 100;
}
export function setScreenSize(value: number) {
  braceForStall();
  size = clampScreenSize(value);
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
  const apply = () => {
    document.body.style.zoom = String(size / 100);
    document.documentElement.style.setProperty(
      "--desktop-screen-height",
      `${(window.innerHeight * 100) / size}px`,
    );
  };
  listeners.add(apply);
  window.addEventListener("resize", apply);
  apply();
  for (const listener of listeners) listener();
  return () => {
    listeners.delete(apply);
    window.removeEventListener("resize", apply);
    document.body.style.removeProperty("zoom");
    document.documentElement.style.removeProperty("--desktop-screen-height");
  };
}
