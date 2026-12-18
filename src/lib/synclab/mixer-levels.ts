export interface MixerLevels {
  tracks: Record<string, number>;
  buses: Record<string, number>;
  vcas: Record<string, number>;
  aux: Record<string, number>;
  master: number;
}

const sameRecord = (a: Record<string, number>, b: Record<string, number>) => {
  const aKeys = Object.keys(a);
  const bKeys = Object.keys(b);
  return aKeys.length === bKeys.length && aKeys.every((key) => Object.is(a[key], b[key]));
};

/** Preserve the previous state identity when no visible meter value changed. */
export function sameMixerLevels(a: MixerLevels, b: MixerLevels) {
  return (
    Object.is(a.master, b.master) &&
    sameRecord(a.tracks, b.tracks) &&
    sameRecord(a.buses, b.buses) &&
    sameRecord(a.vcas, b.vcas) &&
    sameRecord(a.aux, b.aux)
  );
}

/*
 * Live meter readings, one value per meter id (a track id, `bus:…`, `vca:…`, `aux:…`, `master`).
 * Each meter listens to its own value, so 20 readings a second redraw only the lit segments —
 * never the mixer, its faders, knobs or menus, which would leave the song clock no room to run.
 */
const meterValues = new Map<string, number>();
const meterListeners = new Map<string, Set<() => void>>();

export function setMeterLevel(id: string, value: number) {
  if (Object.is(meterValues.get(id) ?? 0, value)) return;
  meterValues.set(id, value);
  const listeners = meterListeners.get(id);
  if (listeners) for (const listener of [...listeners]) listener();
}

export const meterLevel = (id: string) => meterValues.get(id) ?? 0;

export function subscribeMeterLevel(id: string, listener: () => void): () => void {
  let listeners = meterListeners.get(id);
  if (!listeners) meterListeners.set(id, (listeners = new Set()));
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) meterListeners.delete(id);
  };
}
