import { describe, expect, it, vi } from "vitest";
import { selectedFields, stableActions } from "./studio-subscriptions";

describe("selective studio subscriptions", () => {
  it("keeps action identity and dispatches to the latest implementation", () => {
    const first = { play: vi.fn(() => "old"), transport: { playing: false } };
    const latest = { current: first };
    const actions = new Map<keyof typeof first, (...args: unknown[]) => unknown>();
    const initial = stableActions(first, latest, actions);
    const second = { play: vi.fn(() => "new"), transport: { playing: true } };
    const next = stableActions(second, latest, actions);
    expect(next.play).toBe(initial.play);
    expect(initial.play()).toBe("new");
    expect(first.play).not.toHaveBeenCalled();
    expect(second.play).toHaveBeenCalledOnce();
  });
  it("a transport-only subscriber ignores track edits but receives transport changes", () => {
    const api = { tracks: [{ volume: 1 }], transport: { playing: false } };
    const initial = selectedFields(api, ["transport"], null);
    const trackEdit = { ...api, tracks: [{ volume: 0.5 }] };
    expect(selectedFields(trackEdit, ["transport"], initial)).toBe(initial);
    const transportEdit = { ...trackEdit, transport: { playing: true } };
    expect(selectedFields(transportEdit, ["transport"], initial)).not.toBe(initial);
  });
});
