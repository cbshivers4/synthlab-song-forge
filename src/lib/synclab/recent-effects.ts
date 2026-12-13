/** Recently added or opened effect devices: device-only, newest first, never project data. */
import { useSyncExternalStore } from "react";

const KEY = "synclab.recentEffects";
const MAX = 6;
const EMPTY: string[] = [];

export function pushRecentEffect(list: readonly string[], id: string): string[] {
  if (!id) return [...list].slice(0, MAX);
  return [id, ...list.filter((entry) => entry !== id && entry !== "")].slice(0, MAX);
}

export function normalizeRecentEffects(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const clean: string[] = [];
  for (const id of raw) {
    if (typeof id !== "string" || id === "" || clean.includes(id)) continue;
    clean.push(id);
    if (clean.length === MAX) break;
  }
  return clean;
}

/** Resolve stored ids, then devices already in this chain, against the current catalog. */
export function recentEffectDefs<T extends { id: string }>(
  ids: readonly string[],
  effects: readonly T[],
  inUse: readonly string[] = [],
): T[] {
  const byId = new Map(effects.map((effect) => [effect.id, effect]));
  const seen = new Set<string>();
  return [...ids, ...inUse].flatMap((id) => {
    if (seen.has(id)) return [];
    seen.add(id);
    const effect = byId.get(id);
    return effect ? [effect] : [];
  });
}

let cached: string[] | null = null;
const subscribers = new Set<() => void>();

function read(): string[] {
  if (cached) return cached;
  try {
    cached = normalizeRecentEffects(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    cached = [];
  }
  return cached;
}

const subscribe = (listener: () => void) => {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
};

export function useRecentEffectIds(): string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

/** Returns false when storage is unavailable; the new order still lasts for this visit. */
export function rememberRecentEffect(id: string): boolean {
  cached = pushRecentEffect(read(), id);
  let persisted = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(cached));
  } catch {
    persisted = false;
  }
  for (const listener of subscribers) listener();
  return persisted;
}
