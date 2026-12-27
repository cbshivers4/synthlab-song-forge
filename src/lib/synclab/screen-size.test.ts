import { afterEach, describe, expect, it, vi } from "vitest";
import { clampScreenSize, draggedScreenSize, setScreenSize, startScreenSize } from "./screen-size";

vi.mock("./smooth-control", () => ({ braceForStall: vi.fn() }));

afterEach(() => vi.unstubAllGlobals());

describe("desktop screen size", () => {
  it("keeps screen size in the usable 75–150 percent range", () => {
    expect(clampScreenSize(40)).toBe(75);
    expect(clampScreenSize(200)).toBe(150);
    expect(clampScreenSize(85)).toBe(85);
  });
  it("uses five percent steps and a safe default", () => {
    expect(clampScreenSize(103)).toBe(105);
    expect(clampScreenSize(NaN)).toBe(100);
  });
  it("maps a drag against its original rail, independent of changing zoom", () => {
    expect(draggedScreenSize(100, 40, 120)).toBe(125);
    expect(draggedScreenSize(100, -40, 120)).toBe(75);
    expect(draggedScreenSize(125, 1000, 120)).toBe(150);
  });
});

function screen(reduced = false) {
  let clock = 0;
  let nextId = 0;
  const frames = new Map<number, FrameRequestCallback>();
  const properties = new Map<string, string>();
  const body = { style: { zoom: "", removeProperty: vi.fn() } };
  vi.stubGlobal("localStorage", { getItem: () => "100", setItem: vi.fn() });
  vi.stubGlobal("performance", { now: () => clock });
  vi.stubGlobal("requestAnimationFrame", (fn: FrameRequestCallback) => {
    frames.set(++nextId, fn);
    return nextId;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("window", {
    innerHeight: 1800,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    matchMedia: () => ({
      matches: reduced,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
  vi.stubGlobal("document", {
    body,
    documentElement: {
      hasAttribute: () => false,
      style: {
        setProperty: (key: string, value: string) => properties.set(key, value),
        removeProperty: vi.fn(),
      },
    },
  });
  const stop = startScreenSize();
  return {
    body,
    properties,
    frames,
    stop,
    advance: (ms: number) => {
      clock += ms;
      const pending = [...frames.values()];
      frames.clear();
      pending.forEach((fn) => fn(clock));
    },
  };
}

describe("smooth desktop screen sizing", () => {
  it("eases through intermediate sizes while keeping the workspace height matched", () => {
    const s = screen();
    setScreenSize(150);
    expect(s.body.style.zoom).toBe("1");
    s.advance(16);
    s.advance(74);
    expect(Number(s.body.style.zoom)).toBeGreaterThan(1);
    expect(Number(s.body.style.zoom)).toBeLessThan(1.5);
    expect(
      parseFloat(s.properties.get("--desktop-screen-height")!) * Number(s.body.style.zoom),
    ).toBeCloseTo(1800);
    for (let i = 0; i < 30; i++) s.advance(16);
    expect(s.body.style.zoom).toBe("1.5");
    s.stop();
  });
  it("reverses from the current visible size and cancels frames on exit", () => {
    const s = screen();
    setScreenSize(150);
    s.advance(60);
    const current = Number(s.body.style.zoom);
    setScreenSize(75);
    expect(Number(s.body.style.zoom)).toBe(current);
    s.advance(90);
    expect(Number(s.body.style.zoom)).toBeLessThan(current);
    s.stop();
    expect(s.frames.size).toBe(0);
  });
  it("applies immediately for reduced motion", () => {
    const s = screen(true);
    setScreenSize(125);
    expect(s.body.style.zoom).toBe("1.25");
    expect(s.frames.size).toBe(0);
    s.stop();
  });
  it("does not skip the transition when the editor delays the first frame", () => {
    const s = screen();
    setScreenSize(150);
    s.advance(250);
    expect(Number(s.body.style.zoom)).toBeGreaterThan(1);
    expect(Number(s.body.style.zoom)).toBeLessThan(1.5);
    for (let i = 0; i < 30; i++) s.advance(16);
    expect(s.body.style.zoom).toBe("1.5");
    s.stop();
  });
  it("retargets one running frame without restarting or jumping", () => {
    const s = screen();
    setScreenSize(125);
    s.advance(16);
    const scheduled = [...s.frames.keys()];
    const current = Number(s.body.style.zoom);
    setScreenSize(150);
    expect([...s.frames.keys()]).toEqual(scheduled);
    expect(Number(s.body.style.zoom)).toBe(current);
    s.advance(16);
    expect(Number(s.body.style.zoom)).toBeGreaterThan(current);
    expect(Number(s.body.style.zoom)).toBeLessThan(1.5);
    setScreenSize(75);
    const before = Number(s.body.style.zoom);
    s.advance(1000);
    expect(before - Number(s.body.style.zoom)).toBeLessThan((before - 0.75) / 2);
    for (let i = 0; i < 30; i++) s.advance(16);
    expect(s.body.style.zoom).toBe("0.75");
    s.stop();
  });
});
