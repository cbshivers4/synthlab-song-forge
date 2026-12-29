import { afterEach, expect, it, vi } from "vitest";
import { startArmedMetronome } from "./armed-metronome";

afterEach(() => vi.useRealTimers());

it("sounds the armed tempo at 120 BPM with an accented first beat in 3/4", () => {
  vi.useFakeTimers();
  const clicks: { accent: boolean; at: number }[] = [];
  const stop = startArmedMetronome(
    () => Date.now() / 1000,
    (accent, at) => { clicks.push({ accent, at }); },
    120,
    3,
  );
  vi.advanceTimersByTime(1600);
  expect(clicks.map((c) => c.accent)).toEqual([true, false, false, true]);
  expect(clicks[1]!.at - clicks[0]!.at).toBeCloseTo(0.5);
  stop();
});

it("cancels queued clicks on disarm, Stop or recording handoff", () => {
  vi.useFakeTimers();
  const cancel = vi.fn();
  const click = vi.fn(() => cancel);
  const stop = startArmedMetronome(() => Date.now() / 1000, click, 60, 4);
  expect(click).toHaveBeenCalledTimes(1);
  stop();
  expect(cancel).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(3000);
  expect(click).toHaveBeenCalledTimes(1);
});

it("skips missed beats rather than sounding a burst after a stall", () => {
  vi.useFakeTimers();
  let time = 0;
  const click = vi.fn();
  const stop = startArmedMetronome(() => time, click, 120, 4);
  time = 3;
  vi.advanceTimersByTime(25);
  expect(click).toHaveBeenCalledTimes(2);
  expect(click.mock.calls[1]).toEqual([false, 3.02]);
  stop();
});