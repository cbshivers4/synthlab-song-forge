import { afterEach, describe, expect, it, vi } from "vitest";
import { subscribeMeterClock } from "./meter-clock";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("shared meter clock", () => {
  it("shares one timer, stops in a hidden tab and resumes visible listeners", () => {
    vi.useFakeTimers();
    let hidden = false;
    let visibility: (() => void) | undefined;
    const documentMock = {
      get hidden() {
        return hidden;
      },
      addEventListener: vi.fn((name: string, listener: () => void) => {
        if (name === "visibilitychange") visibility = listener;
      }),
      removeEventListener: vi.fn(),
    };
    vi.stubGlobal("document", documentMock);
    vi.stubGlobal("window", {
      setInterval: vi.fn(setInterval),
      clearInterval: vi.fn(clearInterval),
    });
    const first = vi.fn();
    const second = vi.fn();
    const stopFirst = subscribeMeterClock(first);
    const stopSecond = subscribeMeterClock(second);

    expect(first).toHaveBeenCalledOnce();
    expect(second).toHaveBeenCalledOnce();
    expect(window.setInterval).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(100);
    expect(first).toHaveBeenCalledTimes(3);
    expect(second).toHaveBeenCalledTimes(3);

    hidden = true;
    visibility?.();
    vi.advanceTimersByTime(500);
    expect(first).toHaveBeenCalledTimes(3);
    expect(second).toHaveBeenCalledTimes(3);

    hidden = false;
    visibility?.();
    expect(first).toHaveBeenCalledTimes(4);
    expect(second).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(50);
    expect(first).toHaveBeenCalledTimes(5);

    stopFirst();
    stopSecond();
    expect(documentMock.removeEventListener).toHaveBeenCalledWith("visibilitychange", visibility);
  });
});
