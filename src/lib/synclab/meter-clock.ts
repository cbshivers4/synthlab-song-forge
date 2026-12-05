const FPS_MS = 50;
const listeners = new Set<() => void>();
let timer: number | null = null;

const tick = () => {
  for (const listener of listeners) listener();
};

const stop = () => {
  if (timer !== null) window.clearInterval(timer);
  timer = null;
};

const start = () => {
  if (timer !== null || document.hidden || listeners.size === 0) return;
  timer = window.setInterval(tick, FPS_MS);
};

const visibility = () => {
  if (document.hidden) stop();
  else {
    tick();
    start();
  }
};

/** One 20 fps display clock; no timers or analyser reads run while the tab is hidden. */
export function subscribeMeterClock(listener: () => void) {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};
  listeners.add(listener);
  if (listeners.size === 1) document.addEventListener("visibilitychange", visibility);
  if (!document.hidden) listener();
  start();
  return () => {
    listeners.delete(listener);
    if (listeners.size) return;
    stop();
    document.removeEventListener("visibilitychange", visibility);
  };
}
