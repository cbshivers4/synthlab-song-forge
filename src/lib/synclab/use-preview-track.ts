import { useCallback, useEffect, useRef, useState } from "react";
import { useStudio } from "@/lib/synclab/store";
import { holdSongOpen } from "@/lib/synclab/recording-region";

const PREFIX = "PREVIEW · ";

/**
 * Audition generator output as a real temporary track so it plays in sync with
 * the song through the normal engine. Stop removes it; Keep turns it into a
 * normal project track.
 */
export function usePreviewTrack(options: { loopUntilStop?: boolean } = {}) {
  const {
    transport,
    togglePlay,
    stop: stopTransport,
    removeTrack,
    updateTrack,
    setTransport,
  } = useStudio();
  const previousLoop = useRef<boolean | null>(null);
  const setTransportRef = useRef(setTransport);
  setTransportRef.current = setTransport;
  const restoreLoop = useCallback(() => {
    if (previousLoop.current === null) return;
    setTransportRef.current({ loop: previousLoop.current });
    previousLoop.current = null;
  }, []);
  const [previewId, setPreviewId] = useState<string | null>(null);
  // A part being tried keeps going round with the song until Stop preview, even with Loop off
  // (never during a take, which must end where the song ends).
  useEffect(() => {
    holdSongOpen(previewId !== null && !transport.recording, "preview");
  }, [previewId, transport.recording]);
  useEffect(() => () => holdSongOpen(false, "preview"), []);
  const idRef = useRef<string | null>(null);
  const startedPlay = useRef(false);
  const removeRef = useRef(removeTrack);
  removeRef.current = removeTrack;
  const stopRef = useRef(stopTransport);
  stopRef.current = stopTransport;

  const clear = useCallback(() => {
    if (idRef.current) removeRef.current(idRef.current);
    idRef.current = null;
    setPreviewId(null);
  }, []);

  const start = useCallback(
    (build: (name: (n: string) => string) => string) => {
      clear();
      const id = build((n) => `${PREFIX}${n}`.slice(0, 40));
      idRef.current = id;
      setPreviewId(id);
      if (!transport.recording) holdSongOpen(true, "preview");
      if (options.loopUntilStop) {
        previousLoop.current ??= transport.loop;
        setTransportRef.current({ loop: true });
      }
      if (!transport.playing) {
        togglePlay();
        startedPlay.current = true;
      }
    },
    [
      clear,
      transport.playing,
      transport.loop,
      transport.recording,
      togglePlay,
      options.loopUntilStop,
    ],
  );

  const stop = useCallback(() => {
    clear();
    if (startedPlay.current) {
      stopRef.current();
      startedPlay.current = false;
    }
    restoreLoop();
  }, [clear, restoreLoop]);

  /** Keep the previewed track in the project. Returns true if there was one. */
  const keep = useCallback(
    (name: string) => {
      const id = idRef.current;
      if (!id) return false;
      updateTrack(id, { name: name.slice(0, 40) });
      idRef.current = null;
      startedPlay.current = false;
      setPreviewId(null);
      restoreLoop();
      return true;
    },
    [updateTrack, restoreLoop],
  );

  /** Change the track being auditioned (e.g. a regenerated pattern) without restarting playback. */
  const update = useCallback(
    (patch: Parameters<typeof updateTrack>[1]) => {
      if (idRef.current) updateTrack(idRef.current, patch);
    },
    [updateTrack],
  );

  // Leaving the panel discards an un-kept preview.
  useEffect(
    () => () => {
      if (idRef.current) removeRef.current(idRef.current);
      restoreLoop();
    },
    [restoreLoop],
  );

  return { previewing: previewId !== null, previewTrackId: previewId, start, stop, keep, update };
}
