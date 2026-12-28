import { sameSongSettings } from "./song-settings";
import { useStudioSelect } from "./store";
import type { Transport } from "./types";

/**
 * The song's settings (tempo, length, loop, grid, recording) without its run state: the caller
 * is not redrawn when Play, Pause or Stop is pressed. Never read playing, paused or step from it.
 */
export function useSongSettings(): Omit<Transport, "playing" | "paused" | "step"> {
  return useStudioSelect((api) => api.transport, sameSongSettings);
}
