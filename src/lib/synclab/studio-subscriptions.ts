/** Stable dispatchers always call the newest implementation without subscribing controls to unrelated state. */
export function stableActions<T extends object>(
  api: T,
  latest: { current: T },
  actions: Map<keyof T, (...args: unknown[]) => unknown>,
): T {
  latest.current = api;
  const result = { ...api };
  for (const rawKey of Object.keys(api)) {
    const key = rawKey as keyof T;
    if (typeof api[key] !== "function") continue;
    let action = actions.get(key);
    if (!action) {
      action = (...args: unknown[]) => {
        const current = latest.current[key];
        if (typeof current !== "function")
          throw new Error(`Studio action ${String(key)} is unavailable`);
        return Reflect.apply(current, undefined, args);
      };
      actions.set(key, action);
    }
    Reflect.set(result, key, action);
  }
  return result;
}

/** A selector returns its prior object when all of its requested fields are unchanged. */
export function selectedFields<T extends object, K extends keyof T>(
  api: T,
  keys: readonly K[],
  previous: Pick<T, K> | null,
): Pick<T, K> {
  if (
    previous &&
    Object.keys(previous).length === keys.length &&
    keys.every((key) => Object.is(previous[key], api[key]))
  )
    return previous;
  return Object.fromEntries(keys.map((key) => [key, api[key]])) as Pick<T, K>;
}

type OutlineTrack = {
  id: string;
  name: string;
  kind: string;
  hidden?: boolean | undefined;
  muted?: boolean | undefined;
  color?: string | undefined;
  folderId?: string | undefined;
};

/** True when two channel lists show the same rows: same order, names, kinds, colours and mutes. */
export function sameOutline(a: readonly OutlineTrack[], b: readonly OutlineTrack[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  return a.every((t, i) => {
    const o = b[i];
    return (
      !!o &&
      (t === o ||
        (t.id === o.id &&
          t.name === o.name &&
          t.kind === o.kind &&
          t.hidden === o.hidden &&
          t.muted === o.muted &&
          t.color === o.color &&
          t.folderId === o.folderId))
    );
  });
}

/**
 * Holds the newest studio state for selective subscribers. A screen that reads through this store
 * is not run at all when the values it picked are unchanged, unlike a context consumer, whose
 * whole body runs again on every change before React can skip it.
 */
export type ApiStore<T> = {
  current: T | null;
  subscribe: (listener: () => void) => () => void;
  notify: () => void;
};

export function createApiStore<T>(): ApiStore<T> {
  const listeners = new Set<() => void>();
  return {
    current: null,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    notify: () => {
      for (const listener of [...listeners]) listener();
    },
  };
}

/** True when two lists hold the very same items in the same order. */
export function sameItems<T>(a: readonly T[], b: readonly T[]): boolean {
  return a === b || (a.length === b.length && a.every((item, i) => Object.is(item, b[i])));
}
