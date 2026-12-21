import { useEffect, useMemo, useState } from "react";
import { ArrangementTemplates } from "./ArrangementTemplates";
import { BridgeMusic } from "./BridgeMusic";
import { useLoopPreview } from "@/lib/synclab/use-loop-preview";
import { ListMusic, Plus, Shuffle, Volume2, Wand2, X } from "lucide-react";
import { useStudioFields } from "@/lib/synclab/store";
import { usePlayStep } from "@/lib/synclab/playhead";
import { stepSeconds, stepsPerBar, songSteps } from "@/lib/synclab/timebase";
import {
  BRIDGE_FEELS,
  bridgeFeelOf,
  bridgeBassOff,
  defaultBridgeAfter,
  hasMaterialAfter,
  isBridge,
  MAX_KEY_SHIFT,
  resizeUnit,
  ruleOff,
  shapeLength,
  SONG_SHAPES,
  suggestBridgeRule,
  trackRole,
  type PartRule,
} from "@/lib/synclab/song-arranger";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SECTION_NAMES, type SongSection } from "@/lib/synclab/types";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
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
const BRIDGE_BARS = [2, 4, 8] as const;
const FADE_IN_BARS = [0, 1, 2, 4, 8] as const;
const FADE_OUT_BARS = [0, 2, 4, 8, 16] as const;
const PICK =
  "h-11 min-w-11 rounded-md border border-border bg-background px-2 text-sm font-semibold text-foreground disabled:opacity-40 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground";
const keyLabel = (n: number) => (n === 0 ? "Same key" : `${n > 0 ? "+" : "−"}${Math.abs(n)}`);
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
  "addBridge",
  "setTransport",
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
    addBridge,
    setTransport,
  } = useStudioFields(FIELDS);
  const [bridgeAfter, setBridgeAfter] = useState<string | null>(null);
  const [bridgeBars, setBridgeBars] = useState<number>(4);
  const [bridgeRule, setBridgeRule] = useState<PartRule | null>(null);
  const [open, setOpen] = useState(false);
  const [shapeId, setShapeId] = useState<string>(SONG_SHAPES[0]!.id);
  const [fromBar, setFromBar] = useState(1);
  const [loopBars, setLoopBars] = useState(4);
  const preview = useLoopPreview();
  const [previewPart, setPreviewPart] = useState<string | null>(null);
  const stopPreview = preview.stop;
  useEffect(() => {
    if (!open || (previewPart && !sections.some((p) => p.id === previewPart))) stopPreview();
  }, [open, previewPart, sections, stopPreview]);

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
  const bridges = parts.filter(isBridge);
  const bassTracks = rows.filter((t) => trackRole(t) === "bass");
  // a new bridge goes before the last full part and the ending unless another spot is picked
  const afterPart = parts.find((p) => p.id === bridgeAfter) ?? defaultBridgeAfter(parts);
  const suggested = afterPart
    ? suggestBridgeRule(rows, parts, afterPart.start + afterPart.length)
    : "full";
  const newRule = bridgeRule ?? suggested;
  const fadeIn = transport.fadeInBars ?? 0;
  const fadeOut = transport.fadeOutBars ?? 0;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="song-arranger app-menu max-h-[92vh] max-w-4xl grid-cols-[minmax(0,1fr)] gap-3 overflow-x-hidden overflow-y-auto">
        <DialogHeader className="arr-header">
          <DialogTitle className="min-w-0 font-display uppercase tracking-widest">
            Song Arranger
          </DialogTitle>
          <DialogClose asChild>
            <Button variant="secondary" className="arr-close shrink-0 whitespace-nowrap">
              <X className="size-4 shrink-0" /> Close
            </Button>
          </DialogClose>
          <DialogDescription className="col-span-2">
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
          <ArrangementTemplates />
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
              <div className="arr-wide mt-2 overflow-x-auto pb-1">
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
                                    {bars} {bars === 1 ? "bar" : "bars"}
                                    {p.transpose ? ` · key ${keyLabel(p.transpose)}` : ""} ▾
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

        <section aria-label="Bridge" className="rounded-md border border-border p-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Shuffle className="size-4 text-primary" /> 3. Bridge: change it up
          </h3>
          {parts.length === 0 || rows.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Build a song or add a part first, then add a bridge between two parts.
            </p>
          ) : (
            <>
              {bridges.map((p) => {
                const feel = bridgeFeelOf(rows, p);
                const shift = p.transpose ?? 0;
                const bars = p.length / bar;
                return (
                  <div
                    key={p.id}
                    role="group"
                    aria-label={`Edit ${p.name}`}
                    className="mt-2 rounded-md border p-2"
                    style={{ borderColor: p.color }}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-semibold uppercase tracking-wider">
                        {p.name}
                      </span>
                      <span className="font-mono text-xs text-muted-foreground">
                        bar {p.start / bar + 1} · {bars} {bars === 1 ? "bar" : "bars"}
                      </span>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="ml-auto min-h-11"
                        onClick={() => gotoSection(p.id)}
                      >
                        Go to bridge
                      </Button>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground" id={`feel-${p.id}`}>
                      What plays{feel ? "" : " (your own mix of tracks)"}
                    </p>
                    <div
                      role="group"
                      aria-labelledby={`feel-${p.id}`}
                      className="mt-1 flex flex-wrap gap-1"
                    >
                      {BRIDGE_FEELS.map((f) => (
                        <button
                          key={f.rule}
                          type="button"
                          aria-pressed={feel === f.rule}
                          title={f.blurb}
                          onClick={() => updateSection(p.id, { off: ruleOff(rows, f.rule) })}
                          className={PICK}
                        >
                          {f.name}
                        </button>
                      ))}
                    </div>
                    <div className="mt-2 flex flex-wrap items-end gap-4">
                      <div className="flex min-w-0 max-w-full flex-col gap-1">
                        <span className="text-xs text-muted-foreground">Change bassline</span>
                        <Select
                          value={(() => {
                            const on = bassTracks.filter((t) => !p.off?.includes(t.id));
                            return on.length > 1 ? "custom" : (on[0]?.id ?? "none");
                          })()}
                          onValueChange={(id) =>
                            updateSection(p.id, { off: bridgeBassOff(rows, p.off ?? [], id) })
                          }
                        >
                          <SelectTrigger
                            aria-label={`Change bassline for ${p.name}`}
                            className="h-11 w-60 max-w-full"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No bass in this bridge</SelectItem>
                            <SelectItem value="custom" disabled>
                              Multiple bass tracks (your mix)
                            </SelectItem>
                            {bassTracks.map((t) => (
                              <SelectItem key={t.id} value={t.id}>
                                {t.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {bassTracks.length === 0 && (
                          <p className="text-xs text-muted-foreground">
                            Add a bass track to the timeline first.
                          </p>
                        )}
                      </div>
                      <div className="flex min-w-0 max-w-full flex-col gap-1">
                        <span className="text-xs text-muted-foreground" id={`key-${p.id}`}>
                          Key change
                        </span>
                        <div
                          role="group"
                          aria-labelledby={`key-${p.id}`}
                          className="flex items-center gap-1"
                        >
                          <button
                            type="button"
                            aria-label="Key down"
                            disabled={shift <= -MAX_KEY_SHIFT}
                            onClick={() => updateSection(p.id, { transpose: shift - 1 })}
                            className={PICK}
                          >
                            −
                          </button>
                          <output className="w-20 text-center font-mono text-sm font-semibold">
                            {keyLabel(shift)}
                          </output>
                          <button
                            type="button"
                            aria-label="Key up"
                            disabled={shift >= MAX_KEY_SHIFT}
                            onClick={() => updateSection(p.id, { transpose: shift + 1 })}
                            className={PICK}
                          >
                            +
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          <button
                            type="button"
                            aria-pressed={shift === -12}
                            onClick={() => updateSection(p.id, { transpose: -12 })}
                            className={PICK}
                          >
                            Octave down
                          </button>
                          <button
                            type="button"
                            aria-pressed={shift === 0}
                            onClick={() => updateSection(p.id, { transpose: 0 })}
                            className={PICK}
                          >
                            Same key
                          </button>
                          <button
                            type="button"
                            aria-pressed={shift === 12}
                            onClick={() => updateSection(p.id, { transpose: 12 })}
                            className={PICK}
                          >
                            Octave up
                          </button>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="text-xs text-muted-foreground">Length</span>
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={resizeUnit(p.length, -1, bar) === 0}
                            onClick={() => resizeSection(p.id, -1)}
                            className={PICK}
                          >
                            Shorter
                          </button>
                          <button
                            type="button"
                            onClick={() => resizeSection(p.id, 1)}
                            className={PICK}
                          >
                            Longer
                          </button>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="min-h-11 text-destructive"
                        onClick={() => deleteSectionBars(p.id)}
                      >
                        Remove bridge
                      </Button>
                    </div>
                    <BridgeMusic
                      part={p}
                      bar={bar}
                      preview={preview}
                      previewPart={previewPart}
                      selectPreview={setPreviewPart}
                    />
                  </div>
                );
              })}
              {bridges.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Fine-tune a bridge with its ON/OFF boxes above. Key change moves notes written on
                  synth tracks and Melody Generator parts, including recorded synth takes that still
                  have their notes. Run pattern follows the change while the song plays. An octave
                  is 12 steps of key change; drums, samples and audio-only recordings keep their
                  key.
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-end gap-3 text-sm">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="text-xs text-muted-foreground">
                    {bridges.length ? "Add another bridge after" : "Add a bridge after"}
                  </span>
                  <Select
                    value={afterPart?.id ?? ""}
                    onValueChange={(id) => {
                      setBridgeAfter(id);
                      setBridgeRule(null);
                    }}
                  >
                    <SelectTrigger aria-label="Bridge goes after" className="h-11 w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {parts.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground" id="arr-bridge-len">
                    Bridge length
                  </span>
                  <div role="group" aria-labelledby="arr-bridge-len" className="flex gap-1">
                    {BRIDGE_BARS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={bridgeBars === n}
                        onClick={() => setBridgeBars(n)}
                        className={PICK}
                      >
                        {n} bars
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <p className="mt-2 text-xs text-muted-foreground" id="arr-bridge-feel">
                What plays in the bridge (picked from your tracks:{" "}
                {BRIDGE_FEELS.find((f) => f.rule === suggested)?.name})
              </p>
              <div
                role="group"
                aria-labelledby="arr-bridge-feel"
                className="mt-1 flex flex-wrap gap-1"
              >
                {BRIDGE_FEELS.map((f) => (
                  <button
                    key={f.rule}
                    type="button"
                    aria-pressed={newRule === f.rule}
                    title={f.blurb}
                    onClick={() => setBridgeRule(f.rule)}
                    className={PICK}
                  >
                    {f.name}
                  </button>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <Button
                  disabled={!afterPart}
                  onClick={() => {
                    if (!afterPart) return;
                    addBridge(afterPart.id, bridgeBars * bar, newRule);
                    setBridgeRule(null);
                    setBridgeAfter(null);
                  }}
                  className="min-h-11 font-semibold"
                >
                  <Plus className="size-4" /> Add bridge
                </Button>
                <p className="min-w-0 flex-1 text-xs text-muted-foreground">
                  The bars before it are repeated into the bridge and later parts move along. Undo
                  brings it back.
                </p>
              </div>
            </>
          )}
        </section>

        <section aria-label="Fade in and fade out" className="rounded-md border border-border p-3">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Volume2 className="size-4 text-primary" /> 4. Fade the song in and out
          </h3>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-3 text-sm">
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground" id="arr-fade-in">
                Fade in at the start
              </span>
              <div role="group" aria-labelledby="arr-fade-in" className="flex flex-wrap gap-1">
                {FADE_IN_BARS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={fadeIn === n}
                    aria-label={n ? `Fade in ${n} ${n === 1 ? "bar" : "bars"}` : "Fade in off"}
                    onClick={() => setTransport({ fadeInBars: n })}
                    className={PICK}
                  >
                    {n ? `${n} ${n === 1 ? "bar" : "bars"}` : "Off"}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground" id="arr-fade-out">
                Fade out at the end
              </span>
              <div role="group" aria-labelledby="arr-fade-out" className="flex flex-wrap gap-1">
                {FADE_OUT_BARS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={fadeOut === n}
                    aria-label={n ? `Fade out ${n} bars` : "Fade out off"}
                    onClick={() => setTransport({ fadeOutBars: n })}
                    className={PICK}
                  >
                    {n ? `${n} bars` : "Off"}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            The whole song rises from silence over the first bars and dies away over the last ones
            {fadeOut ? ` (from bar ${Math.max(1, songBars - fadeOut + 1)})` : ""}. Heard when you
            play with Loop off and in every export; while Loop is on the song stays at full level.
          </p>
        </section>
      </DialogContent>
    </Dialog>
  );
}
