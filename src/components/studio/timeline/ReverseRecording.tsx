import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useStudioFields } from "@/lib/synclab/store";
import { getEngine } from "@/lib/synclab/audio-engine";
import { pcmWavBytes } from "@/lib/synclab/pcm-capture";
import { fitPeak } from "@/lib/synclab/export-finish";
import { uid } from "@/lib/synclab/presets";
import { stepsPerBar } from "@/lib/synclab/timebase";
import { loopRegion } from "@/lib/synclab/recording-region";
import { capturePeaks, reverseCapture, reverseRange } from "@/lib/synclab/reverse-recording";
import type { Track } from "@/lib/synclab/types";

export function ReverseRecording({ track, onClose }: { track: Track; onClose: () => void }) {
  const { transport, currentTracks, addTrack, addClip, updateTrack } = useStudioFields([
    "transport",
    "currentTracks",
    "addTrack",
    "addClip",
    "updateTrack",
  ]);
  const [start, setStart] = useState("1");
  const [end, setEnd] = useState(String(transport.bars + 1));
  const [busy, setBusy] = useState(false);
  const record = async () => {
    if (busy) return;
    let url: string | undefined;
    try {
      const range = reverseRange(Number(start), Number(end), transport.bars, stepsPerBar());
      const source = currentTracks().find((t) => t.id === track.id);
      if (!source) throw new Error("This track is no longer in the song.");
      setBusy(true);
      const { renderSong } = await import("@/lib/synclab/song-render");
      // Render only this channel. Its inserts are printed once; returns/master are not reprinted.
      const cap = await renderSong({
        tracks: [
          {
            ...structuredClone(source),
            muted: false,
            solo: false,
            frozen: false,
            muteEvents: [],
            soloEvents: [],
            bus: "master",
            vca: undefined,
            sends: { reverb: 0, delay: 0, chorus: 0 },
          },
        ],
        transport: { ...transport, fadeInBars: 0, fadeOutBars: 0 },
        buses: {},
        vcas: {},
        auxReturns: {},
        fxChains: {},
        ...range,
        tail: 0,
        sampleRate: getEngine().init().sampleRate,
      });
      if (!cap) throw new Error("This browser cannot render a reversed recording.");
      const audio = fitPeak(reverseCapture(cap), { lift: false, ceilingDb: -1 }).audio;
      const duration = audio.left.length / audio.sampleRate;
      url = URL.createObjectURL(
        new Blob([pcmWavBytes([audio.left, audio.right], audio.sampleRate, 24) as BlobPart], {
          type: "audio/wav",
        }),
      );
      const decoded = await getEngine().ensureBuffer(url);
      if (!decoded) throw new Error("The reversed audio could not be loaded.");
      if (!currentTracks().some((t) => t.id === track.id))
        throw new Error("The original track was removed.");
      const id = addTrack("audio", `${track.name} REVERSE`, undefined, { keepPanel: true });
      // A copy starts muted so creating it never doubles the currently playing song.
      updateTrack(id, {
        muted: true,
        color: track.color,
        volume: 1,
        gain: 1,
        pan: 0,
        sends: { reverb: 0, delay: 0, chorus: 0 },
      });
      addClip(id, {
        id: uid(),
        name: `${track.name} REVERSE`,
        url,
        duration,
        length: duration,
        start: range.startStep,
        peaks: capturePeaks(audio),
      });
      url = undefined;
      toast.success("Reversed recording added", {
        description: "Unmute the REVERSE track to hear it. Your original stays unchanged.",
      });
      onClose();
    } catch (error) {
      if (url) URL.revokeObjectURL(url);
      toast.error(error instanceof Error ? error.message : "Could not record in reverse.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        className="max-h-[85%] max-w-sm overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <DialogHeader>
          <DialogTitle>Record track in reverse</DialogTitle>
          <DialogDescription>
            {track.name} — keep a whole track or a short/long portion as reversed audio.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              setStart("1");
              setEnd(String(transport.bars + 1));
            }}
          >
            Whole track
          </Button>
          <Button
            variant="outline"
            disabled={busy}
            onClick={() => {
              const [a, b] = loopRegion(transport);
              setStart(String(1 + a / stepsPerBar()));
              setEnd(String(1 + b / stepsPerBar()));
            }}
          >
            Loop portion
          </Button>
        </div>
        <label className="grid gap-1 text-sm font-semibold">
          Start bar
          <Input
            type="number"
            min={1}
            max={transport.bars + 1}
            step={0.0625}
            value={start}
            disabled={busy}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        <label className="grid gap-1 text-sm font-semibold">
          End bar (not included)
          <Input
            type="number"
            min={1}
            max={transport.bars + 1}
            step={0.0625}
            value={end}
            disabled={busy}
            onChange={(e) => setEnd(e.target.value)}
          />
        </label>
        <p className="text-sm text-muted-foreground">
          1 to 5 records four bars. Use fractions for shorter pieces. A new muted REVERSE track
          appears at the same position; unmute it and mute the original to compare. Your original is
          never replaced. Channel effects are included, master and send effects are not.
        </p>
        <Button disabled={busy} onClick={() => void record()}>
          {busy ? "Recording reverse…" : "Record reversed audio"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
