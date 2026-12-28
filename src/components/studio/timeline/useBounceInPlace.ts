import { useRef, useState } from "react";
import { toast } from "sonner";
import { useStudioFields, useStudioLatest } from "@/lib/synclab/store";
import { getEngine } from "@/lib/synclab/audio-engine";
import { pcmWavBytes } from "@/lib/synclab/pcm-capture";
import { fitPeak } from "@/lib/synclab/export-finish";
import { uid } from "@/lib/synclab/presets";
import { stepsPerBar } from "@/lib/synclab/timebase";
import { capturePeaks } from "@/lib/synclab/reverse-recording";
import { bounceChannel, bounceName, bounceSource, bounceTail } from "@/lib/synclab/bounce-in-place";

/** One click: print a channel with its effects onto a new audio channel and silence the original. */
export function useBounceInPlace() {
  // Song settings are read when Bounce is pressed: listening to them here would redraw every
  // track row each time Play or Stop changes the transport.
  const latest = useStudioLatest();
  const { currentTracks, addTrack, addClip, updateTrack } = useStudioFields([
    "currentTracks",
    "addTrack",
    "addClip",
    "updateTrack",
  ]);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const bounce = async (trackId: string) => {
    if (running.current) return;
    const source = currentTracks().find((t) => t.id === trackId);
    if (!source) return;
    const transport = latest().transport;
    running.current = true;
    setBusy(true);
    const note = toast.loading(`Bouncing ${source.name}…`);
    let url: string | undefined;
    try {
      const { renderSong } = await import("@/lib/synclab/song-render");
      const cap = await renderSong({
        tracks: [bounceSource(source)],
        transport: { ...transport, fadeInBars: 0, fadeOutBars: 0 },
        buses: {},
        vcas: {},
        auxReturns: {},
        fxChains: {},
        startStep: 0,
        lengthSteps: transport.bars * stepsPerBar(),
        tail: bounceTail(source),
        sampleRate: getEngine().init().sampleRate,
      });
      if (!cap) throw new Error("This browser cannot bounce a track.");
      const fit = fitPeak(cap, { lift: false, ceilingDb: -0.1 });
      if (!(fit.truePeakDb > -90)) throw new Error("This track is silent, so nothing was bounced.");
      const audio = fit.audio;
      const duration = audio.left.length / audio.sampleRate;
      url = URL.createObjectURL(
        new Blob([pcmWavBytes([audio.left, audio.right], audio.sampleRate, 24) as BlobPart], {
          type: "audio/wav",
        }),
      );
      if (!(await getEngine().ensureBuffer(url)))
        throw new Error("The bounced audio could not be loaded.");
      const now = currentTracks();
      const original = now.find((t) => t.id === trackId);
      if (!original) throw new Error("The original track was removed.");
      const name = bounceName(
        original.name,
        now.map((t) => t.name),
      );
      const id = addTrack("audio", name, undefined, { keepPanel: true });
      updateTrack(id, bounceChannel(original, fit.gainDb));
      addClip(id, {
        id: uid(),
        name,
        url,
        duration,
        length: duration,
        start: 0,
        peaks: capturePeaks(audio),
      });
      // Swap in one go so the part is never heard twice.
      updateTrack(trackId, { muted: true });
      url = undefined;
      toast.success(`${name} added`, {
        id: note,
        description:
          "The original is muted, not removed. Unmute it and mute the bounce to go back. Save to keep it.",
      });
    } catch (error) {
      if (url) URL.revokeObjectURL(url);
      toast.error(error instanceof Error ? error.message : "Could not bounce this track.", {
        id: note,
      });
    } finally {
      running.current = false;
      setBusy(false);
    }
  };
  return { bounce, busy };
}
