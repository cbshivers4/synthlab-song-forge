import { useSyncExternalStore } from "react";

const KEY = "synclab.generatorBassFavorites";
const EMPTY: string[] = [];
let cached: string[] | null = null;
const subscribers = new Set<() => void>();

export function normalizeGeneratorFavorites(raw: unknown): string[] {
  return Array.isArray(raw)
    ? [
        ...new Set(
          raw.filter(
            (id): id is string => typeof id === "string" && /^(bass|melody|my):.+/.test(id),
          ),
        ),
      ]
    : [];
}

export function toggleGeneratorFavorite(ids: string[], id: string): string[] {
  return normalizeGeneratorFavorites(
    ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id],
  );
}

function read(): string[] {
  if (cached) return cached;
  try {
    cached = normalizeGeneratorFavorites(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
  } catch {
    cached = [];
  }
  return cached;
}

function subscribe(listener: () => void) {
  subscribers.add(listener);
  return () => {
    subscribers.delete(listener);
  };
}

export function useGeneratorFavorites() {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function setGeneratorFavorites(ids: string[]): boolean {
  cached = normalizeGeneratorFavorites(ids);
  let persisted = true;
  try {
    localStorage.setItem(KEY, JSON.stringify(cached));
  } catch {
    persisted = false;
  }
  for (const listener of subscribers) listener();
  return persisted;
}
