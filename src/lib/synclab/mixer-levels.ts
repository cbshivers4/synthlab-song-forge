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
