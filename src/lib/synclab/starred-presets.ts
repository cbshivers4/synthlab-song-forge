/**
 * Starred presets for every preset menu (synths, effects, drum machine, Touch Synth, timeline track menu).
 * This device only, never part of a project: starring must not change audio or mark a song as edited.
 * A scope names one menu's list ("synth:poly", "fx:<effect id>", "drum-kit"); ids are that menu's own values.
 */
import { useSyncExternalStore } from "react";

type StarMap = Record<string, string[]>;
const KEY = "synclab.starredPresets";
const EMPTY: string[] = [];

/** Unique non-empty string ids per scope; anything else is dropped. */
export function normalizeStarMap(raw: unknown): StarMap {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: StarMap = {};
  for (const [scope, ids] of Object.entries(raw as Record<string, unknown>)) {
    if (!Array.isArray(ids)) continue;
    const clean = [...new Set(ids.filter((v): v is string => typeof v === "string" && v !== ""))];
    if (clean.length) out[scope] = clean;
  }
  return out;
}
/** Star an id, or remove the star when it already has one. */
export function toggleStar(ids: readonly string[], id: string): string[] {
  if (!id) return [...ids];
  return ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id];
}
/** The starred ids that still exist in a menu, in the menu's own order. */
export function starredIn(ids: readonly string[], options: readonly string[]): string[] {
  const set = new Set(ids);
  return options.filter((o, i) => set.has(o) && options.indexOf(o) === i);
}

let cached: StarMap | null = null;
const subs = new Set<() => void>();
function read(): StarMap {
  if (cached) return cached;
  try {
    cached = normalizeStarMap(JSON.parse(localStorage.getItem(KEY) ?? "{}"));
  } catch {
    cached = {};
  }
  return cached;
}
const subscribe = (fn: () => void) => {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
};
export function starredPresets(scope: string): string[] {
  return read()[scope] ?? EMPTY;
}
/** Empty on the server and first paint, then this device's stars. */
export function useStarred(scope: string): string[] {
  return useSyncExternalStore(
    subscribe,
    () => starredPresets(scope),
    () => EMPTY,
  );
}
/** Returns false when the device could not store the change (it then lasts for this visit only). */
export function toggleStarred(scope: string, id: string): boolean {
  cached = normalizeStarMap({ ...read(), [scope]: toggleStar(starredPresets(scope), id) });
  let persisted = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(cached));
  } catch {
    persisted = false;
  }
  for (const fn of subs) fn();
  return persisted;
}
