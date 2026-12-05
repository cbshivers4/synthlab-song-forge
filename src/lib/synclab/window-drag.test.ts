import { describe, expect, it } from "vitest";
import { dragWindowOffset, KEEP_HEADER, KEEP_VISIBLE } from "./window-drag";

const box = { left: 260, top: 200, width: 760 };
const view = { w: 1280, h: 900 };

describe("dragWindowOffset", () => {
  it("follows the pointer inside the screen", () => {
    expect(dragWindowOffset({ x: 0, y: 0 }, -120, 80, box, view)).toEqual({ x: -120, y: 80 });
    expect(dragWindowOffset({ x: 10, y: -5 }, 30, 40, box, view)).toEqual({ x: 40, y: 35 });
  });
  it("keeps the top bar on screen", () => {
    expect(dragWindowOffset({ x: 0, y: 0 }, 0, -5000, box, view).y).toBe(-box.top);
    expect(dragWindowOffset({ x: 0, y: 0 }, 0, 5000, box, view).y).toBe(
      view.h - KEEP_HEADER - box.top,
    );
  });
  it("always leaves a strip of the window visible at the sides", () => {
    expect(dragWindowOffset({ x: 0, y: 0 }, -5000, 0, box, view).x).toBe(
      KEEP_VISIBLE - box.width - box.left,
    );
    expect(dragWindowOffset({ x: 0, y: 0 }, 5000, 0, box, view).x).toBe(
      view.w - KEEP_VISIBLE - box.left,
    );
  });
});
