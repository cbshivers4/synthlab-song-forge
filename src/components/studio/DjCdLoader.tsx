import { useEffect, useRef, useState } from "react";
import { Circle, DiscAlbum, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { encodeWav } from "@/lib/synclab/bounce";
import { getEngine } from "@/lib/synclab/audio-engine";
import { openSampleSource, recordStream, useSampleSource } from "@/lib/synclab/sample-sources";
import { getTapeMedia, useTapeMedia } from "@/lib/synclab/tape-media";
import { playableDiscs, type CdTrack } from "@/lib/synclab/tape-media-model";
import { tapeClock } from "./TapeControls";
import { LineInControls } from "./SampleSourcePicker";

/**
 * CD button on a DJ deck: record a song live from a real CD player wired into the audio
 * interface and put it on the deck, or pick a track from a CD made in the Tape & CD Recorder.
 */
export function DjCdLoader({
  deckId,
  onLoad,
}: {
  deckId: string;
  onLoad: (blob: Blob, name: string) => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const { lineOn, lineLabel, lineHear } = useSampleSource();
  const media = useTapeMedia();
  const discs = playableDiscs(media.discs);
  const take = useRef<{ stop: () => Promise<Blob> } | null>(null);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [discId, setDiscId] = useState<string | null>(null);
  const [tracks, setTracks] = useState<CdTrack[] | null>(null);

  useEffect(() => {
    if (!recording) return;
    const started = Date.now();
    const id = window.setInterval(() => setSeconds((Date.now() - started) / 1000), 500);
    return () => window.clearInterval(id);
  }, [recording]);
  // Closing the window (or leaving DJ Decks) ends a running recording without keeping it.
  useEffect(
    () => () => {
      void take.current?.stop();
      take.current = null;
    },
    [],
  );

  const put = async (blob: Blob, title: string) => {
    setBusy(true);
    try {
      await onLoad(blob, title);
      toast.success(`${title} is on deck ${deckId}`);
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const record = async () => {
    void getEngine().init().resume?.();
    const res = await openSampleSource("line", "dj-cd");
    if ("error" in res) {
      toast.error("CD player not connected", { description: res.error, duration: 3000 });
      return;
    }
    take.current = recordStream(res.stream, { long: true });
    setSeconds(0);
    setRecording(true);
  };
  const stop = async () => {
    const t = take.current;
    if (!t) return;
    take.current = null;
    setRecording(false);
    const blob = await t.stop();
    if (!blob.size) {
      toast.error("Nothing was recorded", { description: "Record a little longer and try again." });
      return;
    }
    await put(blob, name.trim() || "CD track");
    setName("");
  };

  const openDisc = async (id: string) => {
    setDiscId(id);
    setTracks(null);
    setTracks((await getTapeMedia().discTracks(id)) ?? []);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && recording) return; // stop the recording first
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="secondary"
          className="dj-btn"
          aria-label={`Load from a CD on deck ${deckId}`}
          title="Record a song from a real CD player, or pick a track from one of your CDs"
        >
          <DiscAlbum className="size-4" />
          <span className="dj-btn-text">CD</span>
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel="Close" className="app-menu max-h-[90dvh] max-w-xl overflow-y-auto">
        <DialogHeader className="pr-24">
          <DialogTitle>Load from a CD · Deck {deckId}</DialogTitle>
          <DialogDescription>
            Record a song from a real CD player onto this deck, or pick a track from a CD you made
            in the Tape &amp; CD Recorder.
          </DialogDescription>
        </DialogHeader>

        <section aria-label="Record from a CD player" className="space-y-2">
          <h3 className="text-sm font-semibold">From a real CD player</h3>
          <p className="text-xs text-muted-foreground">
            Plug the CD player into your audio interface&apos;s line input and choose it here. Press
            Record, play the song on the CD player, then press Stop: the song lands on deck {deckId}{" "}
            with its tempo measured, ready to mix. It records in real time, so a 4-minute song takes
            4 minutes.
          </p>
          <LineInControls disabled={recording} on={lineOn} label={lineLabel} hear={lineHear} />
          <div className="flex flex-wrap items-center gap-2">
            <input
              aria-label="Song name"
              placeholder="Song name (optional)"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              className="h-11 min-w-0 flex-1 rounded border border-input bg-background px-2 text-sm text-foreground"
            />
            <Button
              variant={recording ? "destructive" : "default"}
              className="h-11 gap-2"
              disabled={busy}
              onClick={() => void (recording ? stop() : record())}
            >
              {recording ? <Square className="size-4" /> : <Circle className="size-4" />}
              {recording
                ? `Stop & load on deck ${deckId}`
                : busy
                  ? "Loading…"
                  : "Record from CD player"}
            </Button>
            {recording && (
              <output aria-label="Recorded time" className="font-mono text-sm tabular-nums">
                {tapeClock(Math.floor(seconds))}
              </output>
            )}
          </div>
        </section>

        <section aria-label="Your CDs" className="space-y-2 border-t border-border pt-3">
          <h3 className="text-sm font-semibold">From one of your CDs</h3>
          {discs.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No CD has tracks yet. In the Tape &amp; CD Recorder, load audio files as a CD or
              record one, and its tracks show up here.
            </p>
          ) : (
            <ul className="space-y-1">
              {discs.map((d) => (
                <li key={d.id} className="rounded border border-border">
                  <button
                    type="button"
                    aria-expanded={discId === d.id}
                    disabled={recording || busy}
                    onClick={() => (discId === d.id ? setDiscId(null) : void openDisc(d.id))}
                    className="flex min-h-11 w-full items-center gap-2 px-2 text-left text-sm"
                  >
                    <DiscAlbum className="size-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">{d.title}</span>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {d.tracks} {d.tracks === 1 ? "track" : "tracks"}
                    </span>
                  </button>
                  {discId === d.id && (
                    <ul className="border-t border-border p-1">
                      {tracks === null ? (
                        <li className="px-2 py-2 text-xs text-muted-foreground">Opening the CD…</li>
                      ) : (
                        tracks.map((t, i) => (
                          <li key={t.id}>
                            <button
                              type="button"
                              disabled={recording || busy}
                              aria-label={`Load track ${i + 1}, ${t.title || "untitled"}, on deck ${deckId}`}
                              onClick={() =>
                                void put(encodeWav(t.capture, 2), t.title || `Track ${i + 1}`)
                              }
                              className="flex min-h-11 w-full items-center gap-2 rounded px-2 text-left text-sm hover:bg-accent hover:text-accent-foreground"
                            >
                              <span className="w-6 shrink-0 font-mono text-xs">{i + 1}</span>
                              <span className="min-w-0 flex-1 truncate">
                                {t.title || `Track ${i + 1}`}
                              </span>
                              <span className="shrink-0 font-mono text-xs text-muted-foreground">
                                {tapeClock(
                                  Math.floor(t.capture.left.length / t.capture.sampleRate),
                                )}
                              </span>
                            </button>
                          </li>
                        ))
                      )}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
