import { describe, expect, it, vi } from "vitest";
import {
  createApiStore,
  sameItems,
  sameOutline,
  selectedFields,
  stableActions,
} from "./studio-subscriptions";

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

describe("screens that ignore sound edits", () => {
  const row = (id: string, extra: object = {}) => ({ id, name: id, kind: "drum", ...extra });
  it("treats a fader or knob move on a channel as the same channel list", () => {
    const before = [row("a", { volume: 1 }), row("b")];
    const after = [row("a", { volume: 0.4 }), before[1]!];
    expect(sameOutline(before, after)).toBe(true);
  });
  it("sees a rename, mute, reorder, added or removed channel as a change", () => {
    const list = [row("a"), row("b")];
    expect(sameOutline(list, [row("a", { name: "KICK" }), row("b")])).toBe(false);
    expect(sameOutline(list, [row("a", { muted: true }), row("b")])).toBe(false);
    expect(sameOutline(list, [row("b"), row("a")])).toBe(false);
    expect(sameOutline(list, [row("a")])).toBe(false);
    expect(sameOutline(list, [...list, row("c")])).toBe(false);
  });
  it("compares lists by their items", () => {
    const a = {};
    const b = {};
    expect(sameItems([a, b], [a, b])).toBe(true);
    expect(sameItems([a, b], [b, a])).toBe(false);
    expect(sameItems([a], [a, b])).toBe(false);
  });
  it("tells every subscriber once per change and stops after unsubscribing", () => {
    const store = createApiStore<{ n: number }>();
    const heard = vi.fn();
    const off = store.subscribe(heard);
    store.current = { n: 1 };
    store.notify();
    expect(heard).toHaveBeenCalledOnce();
    off();
    store.notify();
    expect(heard).toHaveBeenCalledOnce();
  });
});
