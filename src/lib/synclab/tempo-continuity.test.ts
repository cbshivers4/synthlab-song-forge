import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Run the real hooks with a small effect lifecycle harness, without a browser/audio device.
const h = vi.hoisted(() => ({
  refs: [] as { current: unknown }[],
  effects: [] as { deps: unknown[]; cleanup?: () => void }[],
  pending: [] as (() => void)[],
  refIndex: 0,
  effectIndex: 0,
  song: null as { step: number; time: number; dur: number } | null,
  playNote: vi.fn(),
  silence: vi.fn(),
}));
vi.mock("react", () => ({
  useRef: (value: unknown) => {
    const i = h.refIndex++;
    h.refs[i] ??= { current: value };
    return h.refs[i];
  },
  useState: (value: unknown) => [value, vi.fn()],
  useCallback: (fn: unknown) => fn,
  useEffect: (fn: () => (() => void) | undefined, deps: unknown[]) => {
    const i = h.effectIndex++;
    const old = h.effects[i];
    if (old && deps.every((value, index) => Object.is(value, old.deps[index]))) return;
    h.pending.push(() => {
      old?.cleanup?.();
      const cleanup = fn();
      h.effects[i] = { deps, ...(cleanup ? { cleanup } : {}) };
    });
  },
}));
vi.mock("./audio-engine", () => {
  const ctx = {
    get currentTime() {
      return Date.now() / 1000;
    },
  };
  return {
    getEngine: () => ({ ctx, init: () => ctx, playNote: h.playNote, silenceChannels: h.silence }),
  };
});
vi.mock("./presets", () => ({ applyPreset: () => ({}) }));
vi.mock("./song-clock", () => ({ activeSongClock: () => h.song }));
vi.mock("./smooth-control", () => ({
  onBrace: () => () => {},
  scheduleAhead: (ahead: number) => ahead,
  trackStall: () => 0,
}));
import { useLoopPreview } from "./use-loop-preview";
import { usePadSequencer } from "./use-pad-sequencer";

function render<T>(hook: () => T): T {
  h.refIndex = 0;
  h.effectIndex = 0;
  const result = hook();
  for (const effect of h.pending.splice(0)) effect();
  return result;
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  h.refs = [];
  h.effects = [];
  h.pending = [];
  h.song = null;
  vi.clearAllMocks();
});
afterEach(() => {
  for (const effect of h.effects) effect.cleanup?.();
  vi.useRealTimers();
});

describe("tempo changes keep music running until Stop", () => {
  it("keeps Melody Generator Run scheduling at a new BPM without silencing or restarting", () => {
    const pattern = {
      steps: 16,
      notes: [
        { step: 0, pitch: 60, length: 1, velocity: 1 },
        { step: 4, pitch: 64, length: 1, velocity: 1 },
      ],
    };
    let preview = render(useLoopPreview);
    preview.play(pattern, 120);
    vi.advanceTimersByTime(350);
    preview = render(useLoopPreview);
    preview.play(pattern, 180);
    vi.advanceTimersByTime(1600);
    expect(vi.getTimerCount()).toBe(1);
    expect(h.silence).not.toHaveBeenCalled();
    expect(h.playNote.mock.calls.length).toBeGreaterThan(2);
    const times = h.playNote.mock.calls.map((call) => Number(call[5]));
    expect(new Set(times).size).toBe(times.length);
    preview.stop();
    const count = h.playNote.mock.calls.length;
    vi.advanceTimersByTime(2000);
    expect(h.playNote).toHaveBeenCalledTimes(count);
    expect(h.silence).toHaveBeenCalledWith(["bassgen-run"]);
  });

  it("keeps pad steps in order across faster and slower tempo edits and stops only when disabled", () => {
    const calls: { step: number; time: number; duration: number }[] = [];
    const heard = vi.fn();
    const schedule = (step: number, time: number, duration: number) => {
      calls.push({ step, time, duration });
      return time;
    };
    render(() => usePadSequencer(true, 120, 16, -1, schedule, heard));
    vi.advanceTimersByTime(300);
    render(() => usePadSequencer(true, 180, 16, -1, schedule, heard));
    vi.advanceTimersByTime(500);
    render(() => usePadSequencer(true, 90, 16, -1, schedule, heard));
    vi.advanceTimersByTime(700);
    expect(calls.some((call) => call.duration === 60 / 180 / 4)).toBe(true);
    expect(calls.some((call) => call.duration === 60 / 90 / 4)).toBe(true);
    for (let i = 1; i < calls.length; i++) {
      const previous = calls[i - 1];
      const next = calls[i];
      if (!previous || !next) throw new Error("Missing scheduled step");
      expect(next.step).toBe((previous.step + 1) % 16);
      expect(next.time - previous.time).toBeCloseTo(previous.duration);
    }
    render(() => usePadSequencer(false, 90, 16, -1, schedule, heard));
    const count = calls.length;
    vi.advanceTimersByTime(1000);
    expect(calls).toHaveLength(count);
    expect(vi.getTimerCount()).toBe(0);
  });
});
