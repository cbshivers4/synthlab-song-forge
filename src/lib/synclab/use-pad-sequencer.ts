import { useEffect, useRef } from "react";
import { getEngine } from "./audio-engine";

/** Tempo and pad edits update a running clock; only the Play/Stop toggle owns its lifetime. */
export function usePadSequencer(
  enabled: boolean,
  bpm: number,
  steps: number,
  startStep: number,
  schedule: (step: number, when: number, stepDuration: number) => number,
  heard: (step: number) => void,
) {
  const live = useRef({ bpm, steps, startStep, schedule, heard });
  live.current = { bpm, steps, startStep, schedule, heard };
  useEffect(() => {
    if (!enabled) return;
    const ctx = getEngine().init();
    let nextTime = ctx.currentTime + 0.05;
    let nextStep = (live.current.startStep + 1) % live.current.steps;
    const pending = new Set<ReturnType<typeof setTimeout>>();
    const pump = () => {
      const now = ctx.currentTime;
      if (nextTime < now - 0.2) nextTime = now + 0.04;
      while (nextTime < now + 0.12) {
        const current = live.current;
        const duration = 60 / Math.max(40, current.bpm) / 4;
        const step = nextStep;
        const at = current.schedule(step, nextTime, duration);
        const timer = setTimeout(
          () => {
            pending.delete(timer);
            live.current.heard(step);
          },
          Math.max(0, (at - now) * 1000),
        );
        pending.add(timer);
        nextStep = (nextStep + 1) % current.steps;
        nextTime += duration;
      }
    };
    pump();
    const timer = setInterval(pump, 25);
    return () => {
      clearInterval(timer);
      for (const timeout of pending) clearTimeout(timeout);
    };
  }, [enabled]);
}
