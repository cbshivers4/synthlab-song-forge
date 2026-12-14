import { useEffect, useMemo, useState } from "react";
import { ListMusic, Plus, Wand2 } from "lucide-react";
import { useStudioFields } from "@/lib/synclab/store";
import { usePlayStep } from "@/lib/synclab/playhead";
import { stepSeconds, stepsPerBar, songSteps } from "@/lib/synclab/timebase";
import {
  hasMaterialAfter,
  resizeUnit,
  shapeLength,
  SONG_SHAPES,
} from "@/lib/synclab/song-arranger";
import { SECTION_NAMES, type SongSection } from "@/lib/synclab/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const ARRANGER_EVENT = "synclab:song-arranger";
export const openSongArranger = () => window.dispatchEvent(new CustomEvent(ARRANGER_EVENT));

const LOOP_BARS = [1, 2, 4, 8, 16] as const;
const FIELDS = [
  "tracks",
  "sections",
  "transport",
  "addSection",
  "updateSection",
  "duplicateSection",
  "gotoSection",
  "toggleSectionTrack",
  "moveSection",
  "deleteSectionBars",
  "resizeSection",
  "buildSong",
] as const;

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

/** Marks the part the song is playing right now. */
function PlayingMark({ part }: { part: SongSection }) {
  const step = usePlayStep();
  const here = step >= part.start && step < part.start + part.length;
  return here ? (
    <span className="text-[10px] font-bold text-primary" aria-label="Playing now">
      ▶
    </span>
  ) : null;
}

/**
 * Song Arranger: build a whole song from a loop, then decide which channels play in each part
 * and repeat, move, stretch or remove parts. Every button calls the same store action the song
 * strip uses, so the timeline, playback and export follow straight away.
 */
export function SongArranger() {
  const {
    tracks,
    sections,
    transport,
    addSection,
    updateSection,
    duplicateSection,
    gotoSection,
    toggleSectionTrack,
    moveSection,
    deleteSectionBars,
    resizeSection,
    buildSong,
  } = useStudioFields(FIELDS);
  const [open, setOpen] = useState(false);
  const [shapeId, setShapeId] = useState<string>(SONG_SHAPES[0]!.id);
  const [fromBar, setFromBar] = useState(1);
  const [loopBars, setLoopBars] = useState(4);

  const bar = stepsPerBar();
  const songBars = Math.max(1, transport.bars);

  useEffect(() => {
    const onOpen = () => {
      // start from the loop the producer has set, otherwise from the top of the song
      const tp = transport;
      if (tp.loop && tp.loopEnd != null) {
        const start = Math.max(0, Math.round((tp.loopStart ?? 0) / bar));
        const len = Math.max(1, Math.round((tp.loopEnd - (tp.loopStart ?? 0)) / bar));
        setFromBar(start + 1);
        setLoopBars(LOOP_BARS.reduce((best, n) => (n <= len ? n : best), 1 as number));
      } else {
        setFromBar(1);
        setLoopBars(
          songBars > 8 ? 4 : LOOP_BARS.reduce((best, n) => (n <= songBars ? n : best), 1 as number),
        );
      }
      setOpen(true);
    };
    window.addEventListener(ARRANGER_EVENT, onOpen);
    return () => window.removeEventListener(ARRANGER_EVENT, onOpen);
  }, [transport, bar, songBars]);

  const rows = useMemo(() => tracks.filter((t) => !t.hidden), [tracks]);
  const parts = useMemo(() => [...sections].sort((a, b) => a.start - b.start), [sections]);
  const from = (Math.max(1, fromBar) - 1) * bar;
  const loopLen = loopBars * bar;
  const replaces =
    parts.some((p) => p.start + p.length > from) || hasMaterialAfter(tracks, from + loopLen);
  const total = songSteps(songBars);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        closeLabel="Close"
        className="song-arranger app-menu max-h-[92vh] max-w-4xl grid-cols-[minmax(0,1fr)] gap-3 overflow-y-auto"
      >
        <DialogHeader>
          <DialogTitle className="font-display uppercase tracking-widest">
            Song Arranger
          </DialogTitle>
          <DialogDescription>
            Turn your loop into a whole song, then choose which tracks play in each part.
          </DialogDescription>
        </DialogHeader>

        <section aria-label="Build a full song" className="rounded-md border border-border p-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Wand2 className="size-4 text-primary" /> 1. Build a full song from your loop
          </h3>
          {rows.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Add a track and make a loop first, then come back here.
            </p>
          ) : (
            <>
              <div className="mt-2 flex flex-wrap items-end gap-3 text-sm">
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground" id="arr-loop-from">
                    Loop starts at bar
                  </span>
                  <div
                    role="group"
                    aria-labelledby="arr-loop-from"
                    className="flex items-center gap-1"
                  >
                    <button
                      type="button"
                      aria-label="Earlier bar"
                      disabled={fromBar <= 1}
                      onClick={() => setFromBar((n) => Math.max(1, n - 1))}
                      className="h-11 w-11 rounded-md border border-border bg-background text-lg font-semibold text-foreground disabled:opacity-40"
                    >
                      −
                    </button>
                    <output className="w-10 text-center font-mono text-base font-semibold">
                      {fromBar}
                    </output>
                    <button
                      type="button"
                      aria-label="Later bar"
                      disabled={fromBar >= songBars}
                      onClick={() => setFromBar((n) => Math.min(songBars, n + 1))}
                      className="h-11 w-11 rounded-md border border-border bg-background text-lg font-semibold text-foreground disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground" id="arr-loop-len">
                    Loop length
                  </span>
                  <div role="group" aria-labelledby="arr-loop-len" className="flex gap-1">
                    {LOOP_BARS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={loopBars === n}
                        onClick={() => setLoopBars(n)}
                        className="h-11 min-w-11 rounded-md border border-border bg-background px-2 text-sm font-semibold text-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                      >
                        {n} {n === 1 ? "bar" : "bars"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div
                role="radiogroup"
                aria-label="Song shape"
                className="mt-3 grid gap-2 sm:grid-cols-3"
              >
                {SONG_SHAPES.map((shape) => {
                  const steps = shapeLength(shape, loopLen, bar);
                  return (
                    <button
                      key={shape.id}
                      type="button"
                      role="radio"
                      aria-checked={shapeId === shape.id}
                      onClick={() => setShapeId(shape.id)}
                      className="rounded-md border border-border bg-background p-2 text-left text-foreground aria-checked:border-primary aria-checked:ring-2 aria-checked:ring-primary"
                    >
                      <span className="block text-sm font-semibold">{shape.name}</span>
                      <span className="block text-xs text-muted-foreground">{shape.blurb}</span>
                      <span className="mt-1 block font-mono text-[11px] text-muted-foreground">
                        {steps / bar} bars · about {clock(steps * stepSeconds(transport.bpm))}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  onClick={() => buildSong(shapeId, from, loopLen)}
                  className="min-h-11 font-semibold"
                >
                  <Wand2 className="size-4" /> Build song
                </Button>
                <p className="min-w-0 flex-1 text-xs text-muted-foreground">
                  {replaces
                    ? "This replaces the song parts you have now and anything placed after the loop. Undo brings it back."
                    : "Your loop is repeated along the song. Nothing is deleted."}
                </p>
              </div>
            </>
          )}
        </section>

        <section aria-label="Song parts" className="rounded-md border border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <ListMusic className="size-4 text-primary" /> 2. Choose what plays in each part
            </h3>
            <Button
              variant="secondary"
              size="sm"
              className="ml-auto min-h-11"
              onClick={() => addSection()}
            >
              <Plus className="size-4" /> Add part
            </Button>
          </div>
          {parts.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              No song parts yet. Build a song above, or add a part and it appears here.
            </p>
          ) : (
            <>
              <p className="mt-1 text-xs text-muted-foreground">
                Tap a box to switch a track on or off in that part. Tap a part name to repeat, move,
                stretch or remove it.
              </p>
              <div className="mt-2 overflow-x-auto pb-1">
                <table className="border-separate border-spacing-1 text-sm">
                  <thead>
                    <tr>
                      <th className="sticky left-0 z-10 min-w-28 bg-background text-left text-xs font-normal text-muted-foreground">
                        Track
                      </th>
                      {parts.map((p, i) => {
                        const bars = p.length / bar;
                        const shorter = resizeUnit(p.length, -1, bar) / bar;
                        const longer = resizeUnit(p.length, 1, bar) / bar;
                        return (
                          <th key={p.id} scope="col" className="min-w-24 p-0 align-bottom">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  aria-label={`${p.name}, ${bars} bars. Part options`}
                                  className="flex min-h-11 w-full flex-col items-center justify-center rounded-md border px-1 py-0.5 leading-tight text-foreground"
                                  style={{
                                    borderColor: p.color,
                                    background: `color-mix(in oklab, ${p.color} 24%, var(--background))`,
                                  }}
                                >
                                  <span className="flex max-w-full items-center gap-1 font-display text-[11px] font-semibold uppercase tracking-wider">
                                    <PlayingMark part={p} />
                                    <span className="truncate">{p.name}</span>
                                  </span>
                                  <span className="font-mono text-[10px] opacity-80">
                                    {bars} {bars === 1 ? "bar" : "bars"} ▾
                                  </span>
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="start" className="min-w-48">
                                <DropdownMenuLabel>{p.name}</DropdownMenuLabel>
                                <DropdownMenuItem onSelect={() => gotoSection(p.id)}>
                                  Go to this part
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => duplicateSection(p.id)}>
                                  Repeat this part
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={i === 0}
                                  onSelect={() => moveSection(p.id, -1)}
                                >
                                  Move earlier
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={i === parts.length - 1}
                                  onSelect={() => moveSection(p.id, 1)}
                                >
                                  Move later
                                </DropdownMenuItem>
                                <DropdownMenuItem onSelect={() => resizeSection(p.id, 1)}>
                                  Longer (+{longer} {longer === 1 ? "bar" : "bars"})
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  disabled={shorter === 0}
                                  onSelect={() => resizeSection(p.id, -1)}
                                >
                                  Shorter
                                  {shorter
                                    ? ` (−${shorter} ${shorter === 1 ? "bar" : "bars"})`
                                    : ""}
                                </DropdownMenuItem>
                                <DropdownMenuSub>
                                  <DropdownMenuSubTrigger>Rename</DropdownMenuSubTrigger>
                                  <DropdownMenuSubContent className="max-h-64 overflow-auto">
                                    {SECTION_NAMES.map((name) => (
                                      <DropdownMenuItem
                                        key={name}
                                        onSelect={() => updateSection(p.id, { name })}
                                      >
                                        {name}
                                      </DropdownMenuItem>
                                    ))}
                                  </DropdownMenuSubContent>
                                </DropdownMenuSub>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  className="text-destructive"
                                  onSelect={() => deleteSectionBars(p.id)}
                                >
                                  Take out of the song
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((t) => (
                      <tr key={t.id}>
                        <th
                          scope="row"
                          className="sticky left-0 z-10 max-w-36 bg-background pr-2 text-left text-xs font-semibold"
                        >
                          <span className="flex items-center gap-1.5">
                            <span
                              className="size-2.5 shrink-0 rounded-full"
                              style={{ background: t.color }}
                              aria-hidden="true"
                            />
                            <span className="truncate">{t.name}</span>
                          </span>
                        </th>
                        {parts.map((p) => {
                          const on = !p.off?.includes(t.id);
                          return (
                            <td key={p.id} className="p-0">
                              <button
                                type="button"
                                aria-pressed={on}
                                aria-label={`${t.name} in ${p.name}`}
                                title={`${t.name} ${on ? "plays" : "is silent"} in ${p.name}`}
                                onClick={() => toggleSectionTrack(p.id, t.id)}
                                className="arr-cell flex h-11 w-full items-center justify-center rounded-md border text-[11px] font-bold"
                                style={
                                  on ? { background: t.color, borderColor: t.color } : undefined
                                }
                              >
                                {on ? "ON" : "OFF"}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Song length: {songBars} bars, about {clock(total * stepSeconds(transport.bpm))}. A
                long note or echo that started before a part can still ring into it.
              </p>
            </>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
