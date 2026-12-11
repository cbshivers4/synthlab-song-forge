import { describe, expect, it } from "vitest";
import { isEditorShortcutTarget } from "./editor-shortcut-target";

describe("Drum Roll shortcut ownership", () => {
  it("yields to timeline paste after clicking outside the editor, even with old copied hits", () => {
    expect(isEditorShortcutTarget(false, true, false)).toBe(false);
  });
  it("keeps hit paste available on a non-focusable drum grid after dismissing selection", () => {
    expect(isEditorShortcutTarget(false, true, true)).toBe(true);
  });
  it("handles keys from focused drum controls", () => {
    expect(isEditorShortcutTarget(true, false, false)).toBe(true);
  });
  it("yields to a focused timeline control even if the previous pointer was in Drum Roll", () => {
    expect(isEditorShortcutTarget(false, false, true)).toBe(false);
  });
});
