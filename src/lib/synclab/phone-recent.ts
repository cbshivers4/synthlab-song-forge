/** Recently opened phone sounds/tools: a device-only preference, never project data. */
const KEY = "synclab.phone.recent";
const MAX = 6;

export function pushRecent(list: readonly string[], id: string): string[] {
  return [id, ...list.filter((entry) => entry !== id)].slice(0, MAX);
}

export function readRecent(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string").slice(0, MAX)
      : [];
  } catch {
    return [];
  }
}

export function rememberRecent(id: string): string[] {
  const next = pushRecent(readRecent(), id);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable: recents simply stay for this visit */
  }
  return next;
}
