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
