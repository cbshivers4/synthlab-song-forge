import type { Track } from "./types";

/** Seconds kept after the song end so reverb and delay tails on the channel are not chopped. */
export const BOUNCE_TAIL_SECONDS = 2;

/**
 * The channel as it is printed: sound, notes, clips and inserts stay; fader, pan, routing and sends
 * are left out because the new recording's own channel takes them over (printing them twice would
 * double the level change or the send effect).
 */
export function bounceSource(track: Track): Track {
  return {
    ...structuredClone(track),
    muted: false,
    solo: false,
    frozen: false,
    muteEvents: [],
    soloEvents: [],
    volume: 1,
    pan: 0,
    bus: "master",
    vca: undefined,
    sends: { reverb: 0, delay: 0, chorus: 0 },
  };
}

/** Mixer settings the recording inherits, so it sits in the mix exactly where the original did. */
export function bounceChannel(track: Track, printGainDb: number) {
  return {
    color: track.color,
    volume: track.volume,
    pan: track.pan,
    bus: track.bus,
    vca: track.vca,
    sends: track.sends ? { ...track.sends } : undefined,
    folderId: track.folderId,
    muted: false,
    // The print was turned down to avoid clipping the file; the channel turns it back up.
    gain: 10 ** (-Math.min(0, printGainDb) / 20),
  };
}

export function bounceTail(track: Track): number {
  return (track.plugins ?? []).some((p) => !p.bypass) ? BOUNCE_TAIL_SECONDS : 0;
}

export function bounceName(name: string, taken: string[]): string {
  const base = `${name} BOUNCE`;
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base} ${n}`)) n++;
  return `${base} ${n}`;
}
