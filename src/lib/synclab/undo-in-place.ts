/** What is happening right now in the transport, as opposed to what a saved song says. */
export interface LiveTransport {
  playing: boolean;
  recording: boolean;
  paused?: boolean | undefined;
  step: number;
  countInLeft?: number | null | undefined;
}

/**
 * Undo and Redo bring back the song's settings (tempo, bars, loop…) but never touch what the
 * transport is doing: a playing song keeps playing from where it is, a stopped one stays put.
 */
export function undoTransport<T extends LiveTransport>(saved: T, live: LiveTransport): T {
  return {
    ...saved,
    playing: live.playing,
    recording: live.recording,
    paused: live.paused ?? false,
    step: live.step,
    countInLeft: live.countInLeft ?? null,
  };
}

/** The channel that stays selected after Undo/Redo: the same one when it still exists. */
export function undoSelection(current: string | null, ids: readonly string[]): string | null {
  return current && ids.includes(current) ? current : (ids[0] ?? null);
}
