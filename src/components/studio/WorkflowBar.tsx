import { sameItems } from "@/lib/synclab/studio-subscriptions";
import { getPlayStep, usePlayStep } from "@/lib/synclab/playhead";
import {
  Circle,
  ClipboardMinus,
  ClipboardPaste,
  Copy,
  Layers,
  Magnet,
  Metronome,
  Mic,
  Piano,
  Play,
  Repeat,
  Square,
  SquareSplitHorizontal,
  Timer,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { DrumBackButton } from "./DrumBackButton";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStudioFields, useStudioSelect } from "@/lib/synclab/store";
import { deleteSelectedPart, selectedClip, selectedPartBounds } from "@/lib/synclab/workflow";
import { loopRegion } from "@/lib/synclab/recording-region";
import { barsForSteps, positionLabel } from "@/lib/synclab/timebase";

/**
 * Copy / Cut / Paste and "Loop selected part" exactly as the workflow bar runs them, so the phone
 * chip row and the bar can never disagree.
 */
export function useWorkflowActions() {
  const {
    selected,
    transport,
    setTransport,
    copyClip,
    cutClip,
    pasteClip,
    clipClipboardName,
    selectedIds,
    copyTracks,
    cutTracks,
    pasteTrack,
    clipboardName,
  } = useStudioFields([
    "selected",
    "transport",
    "setTransport",
    "copyClip",
    "cutClip",
    "pasteClip",
    "clipClipboardName",
    "selectedIds",
    "copyTracks",
    "cutTracks",
    "pasteTrack",
    "clipboardName",
  ]);
  const clip = selectedClip(selected);
  const part = selectedPartBounds(
    selected,
    transport.bpm,
    transport.bars,
    transport.loop ? loopRegion(transport) : undefined,
  );
  // Ticked channels (2+) copy together; otherwise the selected channel.
  const picked = selectedIds.length > 1 ? selectedIds : selected ? [selected.id] : [];
  const copyNow = () => {
    if (clip && picked.length < 2 && selected) copyClip(selected.id, clip.id);
    else copyTracks(picked);
  };
  const cutNow = () => {
    if (clip && picked.length < 2 && selected) cutClip(selected.id, clip.id);
    else cutTracks(picked);
  };
  const pasteNow = () => {
    if (clipClipboardName) pasteClip(false, selected?.id);
    else pasteTrack(selected?.id);
  };
  const loopPart = () => {
    if (transport.loop) {
      setTransport({ loop: false });
      return;
    }
    if (!part || part[1] <= part[0]) {
      setTransport({ loop: true });
      return;
    }
    setTransport({
      loop: true,
      loopStart: part[0],
      loopEnd: part[1],
      ...(!transport.playing ? { step: part[0] } : {}),
      bars: Math.max(transport.bars, barsForSteps(part[1])),
    });
  };
  return {
    picked,
    copyNow,
    cutNow,
    pasteNow,
    loopPart,
    canCopy: picked.length > 0,
    canPaste: !!clipClipboardName || !!clipboardName,
  };
}

export function WorkflowBar() {
  const {
    selected,
    transport,
    setTransport,
    updateTrack,
    togglePlay,
    toggleRecord,
    stop,
    setPanel,
    panel,
    copyClip,
    cutClip,
    pasteClip,
    clipClipboardName,
    removeClip,
    swapTake,
    razorAt,
    selectedIds,
    copyTracks,
    cutTracks,
    pasteTrack,
    clipboardName,
  } = useStudioFields([
    "selected",
    "transport",
    "setTransport",
    "updateTrack",
    "togglePlay",
    "toggleRecord",
    "stop",
    "setPanel",
    "panel",
    "copyClip",
    "cutClip",
    "pasteClip",
    "clipClipboardName",
    "removeClip",
    "swapTake",
    "razorAt",
    "selectedIds",
    "copyTracks",
    "cutTracks",
    "pasteTrack",
    "clipboardName",
  ]);
  const isPhone = useIsMobile();
  const clip = selectedClip(selected);
  const part = selectedPartBounds(
    selected,
    transport.bpm,
    transport.bars,
    transport.loop ? loopRegion(transport) : undefined,
  );
  const active = transport.recording || transport.countInLeft != null;
  // Only the armed channels matter to this bar, not every sound edit on every channel.
  const armed = useStudioSelect(
    (api) => api.tracks.filter((track) => track.armed || track.recording),
    sameItems,
  );
  const targets = armed.length ? armed : selected ? [selected] : [];
  const bounds = loopRegion(transport);
  const { picked, copyNow, cutNow, pasteNow, loopPart } = useWorkflowActions();
  const removePart = () => {
    if (!selected || !part) return;
    if (clip) {
      removeClip(selected.id, clip.id);
      return;
    }
    const patch = deleteSelectedPart(
      selected,
      transport.bpm,
      transport.bars,
      transport.loop ? bounds : undefined,
    );
    if (patch) updateTrack(selected.id, patch);
  };
  return (
    <div
      aria-label="Recording and selected part"
      className="workflow-bar shrink-0 border-b border-border bg-surface-2"
    >
      <div className="workflow-row-top flex min-w-0 items-center gap-2 overflow-x-auto px-2 py-1.5">
        <div className="flex shrink-0 items-center gap-2">
          <span
            className="wf-name max-w-44 shrink-0 truncate font-mono text-[11px] text-foreground"
            title={targets.map((track) => track.name).join(", ")}
          >
            {active ? "● " : ""}
            {targets.length > 1
              ? `${targets.length} armed tracks`
              : (targets[0]?.name ?? "No track selected")}
          </span>
          {isPhone && (
            <Button
              size="icon"
              variant={transport.playing ? "default" : "outline"}
              className="size-8 shrink-0"
              aria-label={transport.playing ? "Pause playback" : "Play"}
              title={transport.playing ? "Pause playback" : "Play"}
              aria-pressed={transport.playing}
              onClick={togglePlay}
            >
              <Play className="size-3.5 fill-current" />
            </Button>
          )}
          {isPhone && (
            <Button
              size="icon"
              variant="outline"
              className="size-8 shrink-0"
              aria-label="Stop playback"
              title="Stop playback"
              onClick={() => void stop()}
            >
              <Square className="size-3.5 fill-current" />
            </Button>
          )}
          <Button
            size="sm"
            variant={selected?.armed ? "default" : "outline"}
            className="h-8 shrink-0 gap-1 px-2 text-[11px] font-bold tracking-wider"
            disabled={!selected || active}
            aria-label="Microphone"
            aria-pressed={!!selected?.armed}
            title="Microphone — arm the selected track for recording"
            onClick={() => {
              if (selected) updateTrack(selected.id, { armed: !selected.armed });
            }}
          >
            <Mic className="size-3.5" />
            MIC
          </Button>
          {isPhone && (
            <Button
              size="icon"
              variant={active ? "destructive" : "outline"}
              className="size-8 shrink-0"
              disabled={!selected && !armed.length}
              aria-label={active ? "Stop or cancel recording" : "Record armed tracks"}
              title={active ? "Stop or cancel recording" : "Record armed tracks"}
              onClick={toggleRecord}
            >
              <Circle
                className={cn("size-3.5 fill-current", isPhone && !active && "text-destructive")}
              />
            </Button>
          )}
        </div>
        {selected && (
          <div
            className="flex shrink-0 items-center gap-1 border-l border-border pl-2"
            data-keep-timeline-selection
          >
            <span
              className="wf-name max-w-40 shrink-0 truncate pr-1 font-mono text-[10px] text-muted-foreground"
              title={
                picked.length > 1
                  ? "Drag down the channel names, or tick the box beside a track name, to change what is copied"
                  : (clip?.name ?? selected.name)
              }
            >
              {picked.length > 1
                ? `${picked.length} tracks selected`
                : (clip?.name ?? (part ? "Selected part" : selected.name))}
            </span>
            <Button
              size="icon"
              variant="ghost"
              className="size-8 shrink-0"
              aria-label="Split selected part at playhead"
              title="Split at playhead"
              onClick={() => razorAt(selected.id, getPlayStep())}
            >
              <SquareSplitHorizontal className="size-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 shrink-0 gap-1 px-2 text-[11px] font-bold tracking-wider"
              aria-label={
                picked.length > 1 ? `Copy ${picked.length} selected tracks` : "Copy selected track"
              }
              title="Copy (⌘C / Ctrl+C). Tick the box beside each track name to copy several tracks at once."
              onClick={copyNow}
            >
              <Copy className="size-3.5" />
              COPY
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 shrink-0 gap-1 px-2 text-[11px] font-bold tracking-wider"
              aria-label={
                picked.length > 1 ? `Cut ${picked.length} selected tracks` : "Cut selected track"
              }
              title="Cut (⌘X / Ctrl+X); the channels stay"
              onClick={cutNow}
            >
              <ClipboardMinus className="size-3.5" />
              CUT
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-8 shrink-0 gap-1 px-2 text-[11px] font-bold tracking-wider"
              disabled={!clipClipboardName && !clipboardName}
              aria-label="Paste at playhead"
              title={
                transport.playing
                  ? "Paste at the nearest bar line (⌘V / Ctrl+V)"
                  : "Paste at the playhead (⌘V / Ctrl+V)"
              }
              onClick={pasteNow}
            >
              <ClipboardPaste className="size-3.5" />
              PASTE
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-8 shrink-0 text-destructive"
              disabled={!part}
              aria-label="Delete selected part"
              title="Delete selected part; keep channel"
              onClick={removePart}
            >
              <Trash2 className="size-3.5" />
            </Button>
            <Button
              size="sm"
              variant={transport.loop ? "default" : "outline"}
              aria-pressed={!!transport.loop}
              className="h-8 shrink-0 gap-1 px-2 text-[11px]"
              onClick={loopPart}
            >
              <Repeat className="size-3.5" />
              Loop selected part
            </Button>
            {clip?.alts?.length ? (
              <Select
                value="current"
                onValueChange={(value) => {
                  if (value !== "current") swapTake(selected.id, clip.id, Number(value));
                }}
              >
                <SelectTrigger
                  aria-label="Selected clip takes"
                  className="h-8 w-40 shrink-0 text-[11px]"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="current">Current take</SelectItem>
                  {clip.alts.map((take, index) => (
                    <SelectItem key={`${take.id}-${index}`} value={String(index)}>
                      Take {index + 1}: {take.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
            {(selected.kind === "drum" ||
              selected.kind === "instrument" ||
              selected.kind === "midi" ||
              selected.kind === "sampler") && (
              <Button
                size="sm"
                variant="ghost"
                className="h-8 shrink-0 gap-1 px-2 text-[11px]"
                onClick={() => setPanel("piano")}
              >
                <Piano className="size-3.5" />
                Edit notes
              </Button>
            )}
            {selected.kind === "drum" && (
              <DrumBackButton
                track={selected}
                className="h-8 shrink-0 rounded-md bg-primary px-2 text-[11px] font-bold text-primary-foreground"
              />
            )}
          </div>
        )}
        <div
          role="group"
          aria-label="Recording mode"
          className="flex shrink-0 gap-0.5 border-l border-border pl-2"
        >
          <Button
            size="sm"
            variant={!transport.overdub ? "default" : "ghost"}
            className="h-8 px-2 text-[11px]"
            disabled={active}
            aria-pressed={!transport.overdub}
            onClick={() => setTransport({ overdub: false, replace: true })}
          >
            Replace
          </Button>
          <Button
            size="sm"
            variant={transport.overdub ? "default" : "ghost"}
            className="h-8 gap-1 px-2 text-[11px]"
            disabled={active}
            aria-pressed={!!transport.overdub}
            onClick={() => setTransport({ overdub: true, replace: false })}
          >
            <Layers className="size-3" />
            Overdub
          </Button>
          <Button
            size="sm"
            variant={transport.snapRecording !== false ? "default" : "ghost"}
            className="h-8 gap-1 px-2 text-[11px]"
            disabled={active}
            aria-pressed={transport.snapRecording !== false}
            title="Snap recorded notes onto the nearest grid line (uses the Quantize grid)"
            onClick={() => setTransport({ snapRecording: transport.snapRecording === false })}
          >
            <Magnet className="size-3" />
            Snap
          </Button>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Timer className="size-3.5 shrink-0 text-muted-foreground" />
          <Select
            value={transport.countIn ? String(transport.countInBars ?? 1) : "0"}
            onValueChange={(value) =>
              setTransport({
                countIn: value !== "0",
                ...(value !== "0" ? { countInBars: Number(value) } : {}),
              })
            }
            disabled={active}
          >
            <SelectTrigger
              aria-label="Recording count-in"
              className="h-8 w-32 shrink-0 text-[11px]"
            >
              <SelectValue>
                {transport.countIn ? (
                  <>
                    <span className="wf-count-long">
                      Count-in {transport.countInBars ?? 1}{" "}
                      {(transport.countInBars ?? 1) === 1 ? "bar" : "bars"}
                    </span>
                    <span className="wf-count-short">
                      <Timer className="size-3.5" />
                      {transport.countInBars ?? 1}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="wf-count-long">Count-in off</span>
                    <span className="wf-count-short">
                      <Timer className="size-3.5" />
                      Off
                    </span>
                  </>
                )}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">Count-in off</SelectItem>
              {[1, 2, 4].map((bars) => (
                <SelectItem key={bars} value={String(bars)}>
                  Count-in {bars} {bars === 1 ? "bar" : "bars"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="icon"
            variant={transport.metronome ? "default" : "ghost"}
            className="size-8 shrink-0"
            aria-label="Recording metronome"
            aria-pressed={!!transport.metronome}
            title="Metronome"
            onClick={() => setTransport({ metronome: !transport.metronome })}
          >
            <Metronome className="size-3.5" />
          </Button>
          <span className="wf-loop shrink-0 border-l border-border pl-2 font-mono text-[10px] text-muted-foreground">
            LOOP {positionLabel(bounds[0])}–{positionLabel(bounds[1])}
          </span>
        </div>
        {panel && (
          <Button
            size="icon"
            variant="ghost"
            className="ml-auto size-8 shrink-0"
            aria-label="Return to arrangement"
            title="Return to arrangement"
            onClick={() => setPanel(null)}
          >
            <X className="size-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
