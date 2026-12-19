import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStudioFields } from "@/lib/synclab/store";
import { useLoopPreview } from "@/lib/synclab/use-loop-preview";
import {
  BRIDGE_MUSIC_STYLES,
  makeBridgeMusic,
  bridgeMusicNotes,
  bridgeMusicOff,
  type BridgeMusicKind,
} from "@/lib/synclab/bridge-music";
import { NOTE_NAMES, type BassStyle } from "@/lib/synclab/bass-gen";
import type { SongSection } from "@/lib/synclab/types";

const FIELDS = ["tracks", "transport", "addTrack", "updateTrack", "updateSection"] as const;

export function BridgeMusic({
  part,
  bar,
  preview,
  previewPart,
  selectPreview,
}: {
  part: SongSection;
  bar: number;
  preview: ReturnType<typeof useLoopPreview>;
  previewPart: string | null;
  selectPreview: (id: string) => void;
}) {
  const { tracks, transport, addTrack, updateTrack, updateSection } = useStudioFields(FIELDS);
  const sources = tracks.filter(
    (t) => !t.hidden && t.notes?.length && !t.notes.some((n) => n.id.startsWith("bridge:")),
  );
  const [sourceId, setSourceId] = useState(sources[0]?.id ?? "manual");
  const [style, setStyle] = useState<BassStyle>("electro");
  const [kind, setKind] = useState<BridgeMusicKind>("bass");
  const [choice, setChoice] = useState(0);
  const [key, setKey] = useState(0);
  const { play, stop } = preview;
  const playing = preview.playing && previewPart === part.id;
  const source = sources.find((t) => t.id === sourceId);
  const pattern = useMemo(
    () => makeBridgeMusic(source, part, bar, style, kind, choice, key),
    [source, part, bar, style, kind, choice, key],
  );
  useEffect(() => {
    if (playing) play(pattern, transport.bpm);
  }, [pattern, transport.bpm, playing, play]);
  const add = () => {
    const existing = tracks.find((t) =>
      t.notes?.some((n) => n.id.startsWith(`bridge:${part.id}:${kind}:`)),
    );
    const id =
      existing?.id ??
      addTrack(
        "instrument",
        `${part.name} · Bridge ${kind === "bass" ? "bassline" : "music"}`,
        pattern.instrument,
        { keepPanel: true },
      );
    updateTrack(id, {
      notes: bridgeMusicNotes(pattern, part, kind),
      patch: pattern.patch!,
      steps: part.length,
      cuts: [part.start, part.start + part.length],
      printedAudio: false,
      ...(!existing ? { volume: 0.65 } : {}),
    });
    updateSection(part.id, { off: bridgeMusicOff(tracks, part, kind, id) });
    if (playing) stop();
    toast.success(`${kind === "bass" ? "Bassline" : "Music"} added to ${part.name}`, {
      description:
        "Only this bridge plays the new notes. Your recordings are kept. Save the song when ready.",
    });
  };
  return (
    <section
      aria-label={`New matching music for ${part.name}`}
      className="mt-3 rounded-md border border-border bg-background p-3"
    >
      <h4 className="text-sm font-semibold">New matching basslines & music</h4>
      <p className="mt-1 text-xs text-muted-foreground">
        Choose your song’s style. Match the notes from a recorded track, preview a new part, then
        add it only to this bridge.
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div>
          <span className="text-xs text-muted-foreground">Style of music</span>
          <Select value={style} onValueChange={(v) => setStyle(v as BassStyle)}>
            <SelectTrigger className="h-11" aria-label={`Music style for ${part.name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {BRIDGE_MUSIC_STYLES.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <span className="text-xs text-muted-foreground">Match notes from</span>
          <Select value={source?.id ?? "manual"} onValueChange={setSourceId}>
            <SelectTrigger className="h-11" aria-label={`Match recording for ${part.name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="manual">Choose a key instead</SelectItem>
              {sources.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {!source && (
          <div>
            <span className="text-xs text-muted-foreground">Key</span>
            <Select value={String(key)} onValueChange={(v) => setKey(Number(v))}>
              <SelectTrigger className="h-11" aria-label={`Music key for ${part.name}`}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {NOTE_NAMES.map((n, i) => (
                  <SelectItem key={n} value={String(i)}>
                    {n}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div>
          <span className="text-xs text-muted-foreground">New part</span>
          <Select
            value={kind}
            onValueChange={(v) => {
              setKind(v as BridgeMusicKind);
              setChoice(0);
            }}
          >
            <SelectTrigger className="h-11" aria-label={`New part for ${part.name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="bass">Bassline</SelectItem>
              <SelectItem value="melody">Music / melody</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <span className="text-xs text-muted-foreground">Pattern</span>
          <Select value={String(choice)} onValueChange={(v) => setChoice(Number(v))}>
            <SelectTrigger className="h-11" aria-label={`New pattern for ${part.name}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(kind === "bass"
                ? ["Main groove", "Funky answer", "Octave bounce"]
                : ["Lead melody", "Fifth stabs", "Octave melody"]
              ).map((n, i) => (
                <SelectItem key={n} value={String(i)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          className="min-h-11"
          variant="secondary"
          onClick={() => {
            if (playing) stop();
            else {
              selectPreview(part.id);
              play(pattern, transport.bpm);
            }
          }}
        >
          {playing ? "Stop music preview" : "Preview new music"}
        </Button>
        <Button className="min-h-11" onClick={add}>
          Use in this bridge
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Original synth patterns at your song’s tempo, not copies of records. Note matching follows
        the lowest notes; audio-only recordings need a key chosen above. New bass replaces the
        bridge’s bass choice; music layers with the tracks you leave ON.
      </p>
    </section>
  );
}
