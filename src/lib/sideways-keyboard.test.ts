import { describe, expect, it } from "vitest";
import { applyEditKey, dockFor, numberBoxValue } from "./sideways-keyboard";

describe("sideways phone keyboard editing", () => {
  it("types a letter at the caret", () => {
    expect(applyEditKey({ value: "bat", start: 1, end: 1 }, { text: "e" })).toEqual({
      value: "beat",
      start: 2,
      end: 2,
    });
  });

  it("replaces the selected text when typing", () => {
    expect(applyEditKey({ value: "My Song", start: 3, end: 7 }, { text: "B" })).toEqual({
      value: "My B",
      start: 4,
      end: 4,
    });
  });

  it("deletes the character before the caret, and nothing at the start", () => {
    expect(applyEditKey({ value: "kick", start: 4, end: 4 }, "backspace").value).toBe("kic");
    expect(applyEditKey({ value: "kick", start: 0, end: 0 }, "backspace")).toEqual({
      value: "kick",
      start: 0,
      end: 0,
    });
  });

  it("deletes a whole selection in one press", () => {
    expect(applyEditKey({ value: "snare", start: 1, end: 4 }, "backspace")).toEqual({
      value: "se",
      start: 1,
      end: 1,
    });
  });

  it("moves the caret left and right without leaving the text", () => {
    expect(applyEditKey({ value: "ab", start: 0, end: 0 }, "left").start).toBe(0);
    expect(applyEditKey({ value: "ab", start: 1, end: 1 }, "right").start).toBe(2);
    expect(applyEditKey({ value: "ab", start: 2, end: 2 }, "right").start).toBe(2);
  });

  it("keeps a half-typed number valid for number boxes", () => {
    expect(numberBoxValue("12.")).toBe("12");
    expect(numberBoxValue("12.5")).toBe("12.5");
    expect(numberBoxValue("-")).toBe("");
    expect(numberBoxValue("")).toBe("");
  });

  it("stays at the bottom when the box is clear of it, and moves to the top when it is not", () => {
    expect(dockFor({ top: 40, bottom: 80 }, 360, 155)).toBe("bottom");
    expect(dockFor({ top: 159, bottom: 195 }, 360, 155)).toBe("bottom");
    expect(dockFor({ top: 280, bottom: 320 }, 360, 155)).toBe("top");
    expect(dockFor({ top: 150, bottom: 300 }, 360, 155)).toBe("top");
  });
});
