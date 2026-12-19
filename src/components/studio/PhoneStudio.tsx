import { canvasPoint } from "@/lib/synclab/canvas-point";
import { studioWasResumed } from "@/lib/synclab/resume-place";
import { PhonePlayback } from "./PhonePlayback";
import { WorkflowBar } from "./WorkflowBar";
import { EditToolbar } from "./timeline/EditToolbar";
import { SectionLane } from "./SectionLane";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { applyPhoneColors, clearPhoneColors, usePhoneColors } from "@/lib/synclab/phone-colors";
import { haptic } from "@/lib/synclab/phone-haptics";
import { MobileOnboarding } from "./MobileOnboarding";
import {
  AudioLines,
  FolderOpen,
  Home,
  Music2,
  Scissors,
  SlidersHorizontal,
  Wand2,
  Radio,
  Disc3,
  Piano,
  Gauge,
  FileSearch,
  Cpu,
  NotebookPen,
  Mic,
  Bot,
  Sparkles,
  Film,
  X,
  GripHorizontal,
  Grid2x2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStudio, type PanelId } from "@/lib/synclab/store";
import { TopBar } from "./TopBar";
import { PhoneMenuDrawer } from "./PhoneMenuDrawer";
import { PhoneRoom, type RoomItem } from "./PhoneRoom";
import { MenuBar } from "./MenuBar";
import { FounderAnalyticsShortcut } from "./FounderAnalyticsShortcut";
import { Timeline } from "./Timeline";
import { PhoneAddTrack, PhoneTimelineChips, PhoneTrackOrder } from "./PhoneTimelineChips";
import { ComputerFiles } from "./ComputerFiles";
import { Drum, Guitar } from "lucide-react";
import { recordingPosition } from "@/lib/synclab/recording-display";
import { usePlayStep } from "@/lib/synclab/playhead";
import { useApp } from "@/lib/synclab/app-state";
import synclabLogo from "@/assets/synclab-logo-neon.jpg.asset.json";

const sounds: readonly RoomItem[] = [
  { label: "Drum Machine", icon: Disc3, panel: "drums" },
  { label: "Synth", icon: Piano, panel: "synth" },
  { label: "Pad Sampler", icon: Grid2x2, panel: "pads" },
  { label: "Sound Library", icon: FolderOpen, panel: "browser" },
  { label: "Live View", icon: Radio, panel: "live" },
  { label: "Live Looper", icon: Disc3, panel: "looper" },
  { label: "Live Drummer", icon: Drum, panel: "drummer" },
  { label: "Live Keys", icon: Piano, panel: "livekeys" },
  { label: "DJ Decks", icon: Disc3, panel: "dj" },
  { label: "Amps & Pedals", icon: Guitar, panel: "amprig" },
  { label: "Keyboard", icon: Piano, panel: "keys" },
];
const tools: readonly RoomItem[] = [
  { label: "Mixer", icon: SlidersHorizontal, panel: "mixer" },
  { label: "FX Rack", icon: Cpu, panel: "plugins" },
  { label: "Mastering", icon: Gauge, panel: "mastering" },
  { label: "Reference", icon: FileSearch, panel: "reference" },
  { label: "Separate Stems", icon: Scissors, panel: "stems" },
  { label: "Hum to Beat", icon: Mic, panel: "humbeat" },
  { label: "AI Co-Producer", icon: Bot, panel: "coproducer" },
  { label: "Melody Generator", icon: Music2, panel: "bassgen" },
  { label: "Melody Match", icon: Sparkles, panel: "melodymatch" },
  { label: "Robot Voice", icon: Bot, panel: "robotvoice" },
  { label: "Convert Voice", icon: Mic, panel: "voice" },
  { label: "Audio Converter", icon: AudioLines, panel: "audio-converter" },
  { label: "Tape & CD", icon: Disc3, panel: "reel-recorder" },
  { label: "Video Sampler", icon: Film, panel: "video-sampler" },
  { label: "Generate Stem", icon: Sparkles, panel: "genstem" },
  { label: "Studio View", icon: Home, panel: "studio-view" },
  { label: "Track Notes", icon: NotebookPen, panel: "notes" },
  { label: "Other Apps", icon: AudioLines, panel: "apps" },
];
const SOUND_PANELS = new Set<string>(sounds.map((item) => item.panel));
type Room = "edit" | "sounds" | "tools" | "files";
type Sheet = null | "menu" | "tempo" | "sections" | "addtrack" | "tools" | "trackorder";

export function PhoneStudio({ children }: { children: ReactNode }) {
  const { setStage } = useApp();
  const { panel, setPanel, transport, tracks, addTrack, stop } = useStudio();
  const [room, setRoom] = useState<Room>("edit");
  const [sheet, setSheet] = useState<Sheet>(null);
  const [mixerFull, setMixerFull] = useState(true);
  const [dockHeight, setDockHeight] = useState(150);
  const startDockDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    const startY = canvasPoint(event.clientX, event.clientY).y;
    const startH = dockHeight;
    const move = (e: PointerEvent) => {
      const max = Math.max(120, window.innerHeight - 160);
      setDockHeight(
        Math.min(max, Math.max(0, startH + canvasPoint(e.clientX, e.clientY).y - startY)),
      );
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  // Phone colour settings (device-only) repaint the studio and every body-portalled menu or dialog.
  const colors = usePhoneColors();
  const consoleRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const targets = [document.documentElement, consoleRef.current].filter(
      (el): el is HTMLElement => !!el,
    );
    for (const el of targets) applyPhoneColors(el, colors);
    return () => {
      for (const el of targets) clearPhoneColors(el);
    };
  }, [colors]);
  // Keep the screen awake while the song plays or records (where the browser allows it).
  const busy = transport.playing || !!transport.recording;
  useEffect(() => {
    if (!busy || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let released = false;
    navigator.wakeLock
      .request("screen")
      .then((sentinel) => {
        if (released) void sentinel.release();
        else lock = sentinel;
      })
      .catch(() => {
        /* not allowed right now (battery saver, hidden tab): playback is unaffected */
      });
    return () => {
      released = true;
      void lock?.release();
    };
  }, [busy]);
  // Only one screen or sheet at a time: opening any tool closes the open sheet.
  useEffect(() => {
    setSheet(null);
    if (panel) setMixerFull(true);
  }, [panel]);
  // The phone studio opens on the timeline — never an instrument such as the drum machine —
  // except when the phone closed the app in the background (switching to another app and back):
  // then it returns to the screen that was open (resume-place.ts). A page the browser kept
  // whole comes back exactly as it was left.
  useEffect(() => {
    if (studioWasResumed()) return;
    setPanel(null);
    setRoom("edit");
  }, [setPanel]);
  useEffect(() => {
    document.documentElement.classList.add("phone-console-active");
    const onMixerFull = () => setMixerFull((full) => !full);
    window.addEventListener("synclab:mixer-full", onMixerFull);
    return () => {
      window.removeEventListener("synclab:mixer-full", onMixerFull);
      document.documentElement.classList.remove("phone-console-active");
    };
  }, []);
  const editPage = !panel && room === "edit";
  const enter = (next: Room) => {
    setSheet(null);
    setPanel(null);
    setRoom(next);
  };
  const openItem = (item: RoomItem) => {
    if (item.panel === "drums" && !tracks.some((track) => track.kind === "drum")) {
      addTrack("drum", "DRUM MACHINE", undefined, { keepPanel: true });
    }
    setPanel(item.panel as PanelId);
  };
  // Exactly one tab is ever highlighted.
  const tab: "timeline" | "mix" | "sounds" | "tools" | "files" =
    panel === "mixer"
      ? "mix"
      : panel === "piano"
        ? "timeline"
        : panel
          ? SOUND_PANELS.has(panel)
            ? "sounds"
            : "tools"
          : room === "edit"
            ? "timeline"
            : room;
  const tabs = [
    { id: "timeline", label: "TIMELINE", icon: AudioLines, run: () => enter("edit") },
    {
      id: "mix",
      label: "MIX",
      icon: SlidersHorizontal,
      run: () => {
        setSheet(null);
        setPanel("mixer");
      },
    },
    { id: "sounds", label: "SOUNDS", icon: Music2, run: () => enter("sounds") },
    { id: "tools", label: "TOOLS", icon: Wand2, run: () => enter("tools") },
    { id: "files", label: "FILES", icon: FolderOpen, run: () => enter("files") },
  ] as const;
  const searchable = [...sounds, ...tools].map((item) => ({
    label: item.label,
    open: () => openItem(item),
  }));
  const beats = transport.beatsPerBar ?? 4;
  const countInDone =
    transport.countInLeft == null
      ? 0
      : (transport.countInBars ?? 1) * beats - transport.countInLeft;
  const armed = tracks.find((track) => track.armed);
  return (
    <div
      ref={consoleRef}
      data-mixer-full={panel === "mixer" && mixerFull ? "true" : undefined}
      className="phone-console phone-zones mobile-studio landscape-prod h-[100dvh] min-w-0 overflow-hidden bg-background text-foreground"
    >
      <PhonePlayback
        tempoOpen={sheet === "tempo"}
        menuOpen={sheet === "menu"}
        onTempo={() => setSheet((open) => (open === "tempo" ? null : "tempo"))}
        onMenu={() => setSheet((open) => (open === "menu" ? null : "menu"))}
        onExit={() => setStage("start")}
      />
      <nav aria-label="Studio navigation" className="pz-rail">
        {panel && (
          <Button
            variant="secondary"
            className="pz-exit"
            aria-label="Exit to timeline"
            onClick={() => {
              setPanel(null);
              setRoom("edit");
            }}
          >
            <X className="size-4" /> Exit
          </Button>
        )}
        <img src={synclabLogo.url} alt="SYNCLAB" className="pz-rail-logo" />
        <FounderAnalyticsShortcut rail />
        {tabs.map(({ id, label, icon: Icon, run }) => (
          <Button
            key={id}
            variant="ghost"
            aria-current={tab === id ? "page" : undefined}
            className="pz-tab"
            onClick={() => {
              haptic();
              run();
            }}
          >
            <Icon />
            <span>{label}</span>
          </Button>
        ))}
      </nav>
      <main className="phone-console-stage pz-stage relative flex min-h-0 min-w-0 flex-col overflow-hidden">
        {/* Mounted but never shown: owns Save, Save as, imports and their dialogs for the menu drawer. */}
        <div hidden>
          <MenuBar phone />
        </div>
        {!editPage && transport.recording && (
          <PhoneRecordingPosition
            beatsPerBar={beats}
            trackName={armed?.name}
            onStop={() => void stop()}
          />
        )}
        {panel === "mixer" && !mixerFull && (
          <>
            {dockHeight > 0 && (
              <div
                className="docked-phone-timeline shrink-0 overflow-hidden"
                style={{ height: dockHeight }}
              >
                <Timeline desktopStyle />
              </div>
            )}
            <div
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize timeline and mixer"
              title="Drag to resize timeline and mixer"
              onPointerDown={startDockDrag}
              className="dock-splitter flex h-8 shrink-0 cursor-row-resize touch-none items-center justify-center gap-2 border-y-2 border-primary/50 bg-surface"
            >
              <GripHorizontal className="size-5 text-primary" />
              <span className="text-[11px] font-bold uppercase tracking-widest text-primary">
                Drag to resize
              </span>
            </div>
          </>
        )}
        {editPage && (
          <div className="pz-timeline flex min-h-0 flex-1 flex-col overflow-hidden">
            {/* One scrolling row holds every arrangement tool; nothing floats over the tracks. */}
            <PhoneTimelineChips
              onAddTrack={() => setSheet("addtrack")}
              onMore={() => setSheet("tools")}
              onOrder={() => setSheet("trackorder")}
            />
            <Timeline desktopStyle compactPhone />
          </div>
        )}
        {panel && children}
        {!panel && room === "sounds" && (
          <PhoneRoom title="Sounds" items={sounds} onOpen={openItem} />
        )}
        {!panel && room === "tools" && <PhoneRoom title="Tools" items={tools} onOpen={openItem} />}
        {!panel && room === "files" && (
          <section className="pz-files" aria-label="My music files">
            <ComputerFiles />
          </section>
        )}
        {sheet === "tempo" && (
          <PhoneSheet title="Tempo, loop & recording" onClose={() => setSheet(null)}>
            <TopBar />
          </PhoneSheet>
        )}
        {sheet === "addtrack" && (
          <PhoneSheet title="Add a track" onClose={() => setSheet(null)}>
            <PhoneAddTrack onDone={() => setSheet(null)} />
          </PhoneSheet>
        )}
        {sheet === "trackorder" && (
          <PhoneSheet title="Track order" onClose={() => setSheet(null)}>
            <PhoneTrackOrder />
          </PhoneSheet>
        )}
        {sheet === "tools" && (
          <PhoneSheet title="More timeline tools" onClose={() => setSheet(null)}>
            <div className="pz-more-tools">
              <WorkflowBar />
              <EditToolbar />
            </div>
          </PhoneSheet>
        )}
        {sheet === "sections" && (
          <PhoneSheet title="Song sections" onClose={() => setSheet(null)}>
            <SectionLane />
          </PhoneSheet>
        )}
        <PhoneMenuDrawer
          open={sheet === "menu"}
          onClose={() => setSheet(null)}
          onSheet={(next) => setSheet(next)}
          extra={searchable}
        />
        <MobileOnboarding enabled />
        {transport.countInLeft != null && (
          <div className="phone-count-in" role="status" aria-label="Recording count-in">
            <span>COUNT-IN</span>
            <strong>{(countInDone % beats) + 1}</strong>
            <span>
              BAR {Math.floor(countInDone / beats) + 1} OF {transport.countInBars ?? 1}
            </span>
          </div>
        )}
      </main>
    </div>
  );
}

/** A sheet that opens inside the stage, under the transport bar and beside the rail. */
function PhoneSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <>
      <div className="pz-dim" aria-hidden="true" onClick={onClose} />
      <section className="pz-sheet" aria-label={title} data-keep-timeline-selection>
        <header className="pz-sheet-head">
          <strong>{title}</strong>
          <Button
            variant="outline"
            className="pz-close"
            aria-label={`Close ${title}`}
            onClick={onClose}
          >
            <X />
            Close
          </Button>
        </header>
        <div className="pz-sheet-body">{children}</div>
      </section>
    </>
  );
}

/** Live bar/beat while recording on the phone; only this strip re-renders each step. */
function PhoneRecordingPosition({
  beatsPerBar,
  trackName,
  onStop,
}: {
  beatsPerBar: number;
  trackName?: string | undefined;
  onStop: () => void;
}) {
  const recordingAt = recordingPosition(usePlayStep(), beatsPerBar);
  return (
    <div
      aria-label="Recording position"
      className="pz-rec-strip flex shrink-0 items-center gap-x-3 border-b border-border bg-surface-2 px-3"
    >
      <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-destructive">
        <span className="size-2 rounded-full bg-destructive" />
        REC
      </span>
      <span className="min-w-[13ch] shrink-0 font-mono text-lg font-bold tabular-nums">
        BAR {recordingAt.bar} <span className="text-primary">BEAT {recordingAt.beat}</span>
      </span>
      {trackName && (
        <span className="min-w-0 max-w-[28%] truncate text-xs font-semibold">{trackName}</span>
      )}
      <span className="min-w-0 text-xs text-foreground">
        BAR {recordingAt.nextBar} IN {Math.ceil(recordingAt.beatsRemaining)}{" "}
        {Math.ceil(recordingAt.beatsRemaining) === 1 ? "BEAT" : "BEATS"}
      </span>
      <Button
        size="sm"
        variant="destructive"
        className="ml-auto h-10 shrink-0"
        aria-label="Stop recording now"
        onClick={onStop}
      >
        ■ STOP
      </Button>
    </div>
  );
}
