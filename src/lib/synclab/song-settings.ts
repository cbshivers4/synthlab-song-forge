import type { Transport } from "./types";

/** Transport fields that only say where the song is or whether it runs, not how it is set up. */
const RUN_STATE: ReadonlySet<string> = new Set(["playing", "paused", "step"]);

/**
 * True when two transports differ only in run state (playing, paused, position).
 * Screens that draw song settings (tempo, length, loop, grid, recording) compare with this so
 * pressing Play or Stop does not redraw every track row.
 */
export function sameSongSettings(a: Transport, b: Transport): boolean {
  if (a === b) return true;
  const x = a as unknown as Record<string, unknown>;
  const y = b as unknown as Record<string, unknown>;
  for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) {
    if (RUN_STATE.has(key)) continue;
    if (!Object.is(x[key], y[key])) return false;
  }
  return true;
}
