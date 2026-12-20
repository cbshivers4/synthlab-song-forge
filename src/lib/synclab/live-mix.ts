import { useSyncExternalStore } from "react";

/**
 * Where a hardware fader or knob is right now, shown before the studio redraws.
 * A controller move is heard at once, but redrawing the whole studio for every message would
 * starve the song, so that redraw waits until the hand rests. These values let just the one
 * on-screen fader or knob follow the hand in the meantime. Keys: a track id, `bus:<id>` or
 * `master`. Cleared as soon as the saved state holds the same values.
 */
export type LiveMixParam = "volume" | "pan" | "gain";
const values = new Map<string, number>();
const listeners = new Map<string, Set<() => void>>();
const keyOf = (id: string, param: LiveMixParam) => `${id}|${param}`;
const tell = (key: string) => {
  const set = listeners.get(key);
  if (set) for (const listener of [...set]) listener();
};

export function showLiveMix(id: string, param: LiveMixParam, value: number) {
  const key = keyOf(id, param);
  if (values.get(key) === value) return;
  values.set(key, value);
  tell(key);
}

export function liveMixValue(id: string, param: LiveMixParam): number | undefined {
  return values.get(keyOf(id, param));
}

export function clearLiveMix() {
  if (!values.size) return;
  const keys = [...values.keys()];
  values.clear();
  keys.forEach(tell);
}

type MixRow = { id: string; volume: number; pan: number; gain?: number | undefined };
/** Publish every level, pan or input gain that differs between two versions of the channels. */
export function showLiveMixChanges(before: readonly MixRow[], next: readonly MixRow[]) {
  const old = new Map(before.map((t) => [t.id, t]));
  for (const t of next) {
    const was = old.get(t.id);
    if (!was || was === t) continue;
    if (was.volume !== t.volume) showLiveMix(t.id, "volume", t.volume);
    if (was.pan !== t.pan) showLiveMix(t.id, "pan", t.pan);
    if (was.gain !== t.gain && t.gain !== undefined) showLiveMix(t.id, "gain", t.gain);
  }
}

/** The control's position: the hardware's while a move is waiting to be drawn, else the saved one. */
export function useLiveMix(id: string, param: LiveMixParam, saved: number): number {
  const key = keyOf(id, param);
  const live = useSyncExternalStore(
    (listener) => {
      let set = listeners.get(key);
      if (!set) listeners.set(key, (set = new Set()));
      set.add(listener);
      return () => {
        set.delete(listener);
        if (!set.size) listeners.delete(key);
      };
    },
    () => values.get(key),
    () => undefined,
  );
  return live ?? saved;
}
