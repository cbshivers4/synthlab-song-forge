import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStudio, type PanelId } from "@/lib/synclab/store";
import { useApp } from "@/lib/synclab/app-state";
import { DeviceClock } from "./DeviceClock";
import { MOBILE_TOUR_EVENT } from "@/lib/synclab/mobile-accessibility";
import { NameEditDialog } from "./NameEditDialog";
import { ShareSongButton } from "./collab/ShareSong";
import { openExport } from "./ExportDialog";
import { openSheetMusic } from "./SheetMusic";
import { openSongArranger } from "./SongArranger";
import { openHelp } from "./HelpCenter";
import { requestBluetoothSettings } from "./Settings";
import { openTrackSettings } from "./TrackSettingsDialog";
import { hapticsOn, hapticsSupported, setHaptics } from "@/lib/synclab/phone-haptics";

type Command = { label: string; run: () => void; on?: boolean; off?: boolean; find?: string };
type Group = { title: string; items: Command[] };

/** Runs a handler owned by the (hidden) phone MenuBar, so menu logic lives in one place. */
const menu = (id: string) => () =>
  window.dispatchEvent(new CustomEvent("synclab:menu-command", { detail: id }));

/**
 * Phone menu: a searchable side drawer inside the stage. Every button runs a real action;
 * the transport bar and navigation rail stay live beside it.
 */
export function PhoneMenuDrawer({
  open,
  onClose,
  onSheet,
  extra,
}: {
  open: boolean;
  onClose: () => void;
  onSheet: (sheet: "tempo" | "sections" | "addtrack") => void;
  /** Sounds and tools, offered only while searching. */
  extra: readonly { label: string; open: () => void }[];
}) {
  const { setPanel, selected, transport, canUndo, canRedo, editTool } = useStudio();
  const { setStage, project, setProject, mode } = useApp();
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [vibrate, setVibrate] = useState(false);
  // Each time the menu opens it starts fresh: no leftover search, current vibration setting.
  useEffect(() => {
    setVibrate(hapticsOn());
    if (open) setQuery("");
  }, [open]);
  const [name, setName] = useState("");
  const panel = (id: PanelId) => () => setPanel(id);
  const needTrack = (fn: (id: string) => void) => () => {
    if (!selected) {
      toast("Select a track first", { description: "Tap a track name in the timeline." });
      return;
    }
    fn(selected.id);
  };
  const groups: Group[] = [
    {
      title: "SONG",
      items: [
        { label: "New song", run: () => setStage("start"), find: "project create" },
        { label: "Open song", run: () => setStage("start"), find: "projects home templates" },
        { label: "Save", run: menu("file:save") },
        { label: "Save as…", run: menu("file:saveas"), find: "copy" },
        { label: "Exit studio", run: () => setStage("start"), find: "close home projects" },
        {
          label: "Rename song",
          run: () => {
            if (!project) return void toast("Create a song first");
            setName(project.name);
            setRenaming(true);
          },
        },
        { label: "Export", run: openExport, find: "wav mp3 download bounce" },
        {
          label: "Sheet music",
          run: openSheetMusic,
          find: "score notation notes print pdf musicxml staff",
        },
        { label: "Save template", run: menu("file:save-template") },
        { label: "Import audio", run: menu("file:import-audio"), find: "file upload" },
        { label: "Import MIDI", run: menu("file:import-midi"), find: "file upload" },
        { label: "Ableton handoff", run: menu("file:ableton") },
        {
          label: "Song Arranger",
          run: openSongArranger,
          find: "arrange structure build full song intro verse chorus parts",
        },
        { label: "Song sections", run: () => onSheet("sections"), find: "markers arrangement" },
        { label: "Track notes", run: panel("notes"), find: "lyrics" },
      ],
    },
    {
      title: "EDIT",
      items: [
        { label: "Undo", run: menu("edit:undo"), off: !canUndo },
        { label: "Redo", run: menu("edit:redo"), off: !canRedo },
        { label: "Copy", run: menu("edit:copy") },
        { label: "Cut", run: menu("edit:cut") },
        { label: "Paste", run: menu("edit:paste") },
        { label: "Select all", run: menu("edit:selectall") },
        { label: "Delete track", run: menu("edit:delete"), find: "remove" },
        { label: "Split at playhead", run: menu("edit:split"), find: "cut" },
        { label: "Select tool", run: menu("edit:tool-select"), on: editTool === "select" },
        { label: "Draw tool", run: menu("edit:tool-draw"), on: editTool === "draw" },
        { label: "Split tool", run: menu("edit:tool-split"), on: editTool === "split" },
        { label: "Razor tool", run: menu("edit:tool-razor"), on: editTool === "razor" },
      ],
    },
    {
      title: "TRACK",
      items: [
        { label: "Add drum machine", run: menu("track:drum"), find: "new track" },
        {
          label: "Choose an instrument",
          run: () => onSheet("addtrack"),
          find: "new track synth Sync 4",
        },
        { label: "Add audio track", run: menu("track:audio"), find: "new microphone vocal" },
        { label: "Add Pad Sampler", run: menu("track:sampler"), find: "new track sampler" },
        { label: "Add MIDI track", run: menu("track:midi"), find: "new" },
        { label: "Duplicate track", run: menu("edit:duplicate"), find: "copy" },
        { label: "Rename track", run: needTrack(openTrackSettings), find: "name" },
        { label: "Track color", run: needTrack(openTrackSettings), find: "colour" },
      ],
    },
    {
      title: "CLIP",
      items: [
        { label: "Fade in", run: menu("clip:fade-in") },
        { label: "Fade out", run: menu("clip:fade-out") },
        { label: "Preview clip", run: menu("clip:preview"), find: "listen" },
        { label: "Delete clip", run: menu("clip:delete"), find: "remove" },
      ],
    },
    {
      title: "TRANSPORT",
      items: [
        { label: "Tempo & loop", run: () => onSheet("tempo"), find: "bpm time signature bars" },
        { label: "Count-in", run: menu("audio:countin"), on: !!transport.countIn },
        { label: "Metronome", run: menu("audio:metronome"), on: !!transport.metronome },
        { label: "Loop", run: menu("transport:loop"), on: !!transport.loop },
        { label: "Loop 4 bars here", run: menu("transport:loop4") },
        { label: "Go to bar…", run: menu("transport:goto-bar"), find: "jump" },
        { label: "Add marker", run: menu("transport:marker") },
        { label: "Next marker", run: menu("transport:next-marker") },
        { label: "Previous marker", run: menu("transport:prev-marker") },
        { label: "Next clip or note", run: menu("transport:next-event"), find: "event" },
        { label: "Previous clip or note", run: menu("transport:prev-event"), find: "event" },
      ],
    },
    {
      title: "MIDI",
      items: [
        { label: "MIDI devices", run: panel("settings"), find: "controller keyboard connect" },
        {
          label: "MIDI learn",
          run: () => {
            setPanel("mixer");
            toast("MIDI learn", {
              description: "Open a channel's controls and press LEARN, then move a knob or fader.",
            });
          },
          find: "map controller",
        },
        { label: "MIDI clock", run: panel("settings"), find: "sync follow send" },
        { label: "MIDI settings", run: panel("settings") },
        { label: "Piano roll", run: panel("piano"), find: "notes edit" },
        { label: "Keyboard", run: panel("keys"), find: "virtual piano play" },
      ],
    },
    {
      title: "SETTINGS",
      items: [
        { label: "Appearance", run: panel("appearance"), find: "colors colours theme wallpaper" },
        {
          label: "Bluetooth & audio",
          run: () => {
            requestBluetoothSettings();
            setPanel("settings");
          },
          find: "speaker headphones interface",
        },
        { label: "Phone settings", run: panel("settings"), find: "preferences audio" },
        {
          label: "Vibrate on taps",
          on: vibrate,
          find: "haptics buzz",
          run: () => {
            if (!hapticsSupported())
              return void toast("This phone's browser cannot vibrate", {
                description: "iPhone Safari does not offer vibration to web apps.",
              });
            setHaptics(!vibrate);
            toast(vibrate ? "Vibration off" : "Vibration on for Record, tabs and beat 1");
          },
        },
        { label: "Show the tour", run: () => window.dispatchEvent(new Event(MOBILE_TOUR_EVENT)) },
        { label: "Help", run: () => openHelp("help"), find: "guide how" },
        { label: "Contact support", run: () => openHelp("support") },
        { label: "Report a problem", run: () => openHelp("problem"), find: "bug" },
        { label: "About SYNCLAB", run: () => openHelp("about"), find: "version" },
        {
          label: mode === "simple" ? "Advanced mode" : "Simple mode",
          run: menu("view:mode"),
          find: "simple advanced mode",
        },
        { label: "Studio view", run: panel("studio-view"), find: "room gear" },
        { label: "Other apps", run: panel("apps") },
        { label: "Home & projects", run: () => setStage("start"), find: "close exit" },
      ],
    },
  ];
  const q = query.trim().toLowerCase();
  const shown = useMemo((): Group[] => {
    if (!q) return groups;
    const hit = (c: Command) => `${c.label} ${c.find ?? ""}`.toLowerCase().includes(q);
    const found = groups
      .map((g) => ({ title: g.title, items: g.items.filter(hit) }))
      .filter((g) => g.items.length);
    const opens = extra
      .filter((e) => e.label.toLowerCase().includes(q))
      .map((e) => ({ label: e.label, run: e.open }));
    return opens.length ? [...found, { title: "OPEN", items: opens }] : found;
    // groups is rebuilt each render from live studio state; q and extra decide the filtering.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, extra, groups.map((g) => g.items.map((i) => `${i.label}${i.on}${i.off}`)).join()]);
  return (
    <>
      {open && (
        <>
          <div className="pz-dim" aria-hidden="true" onClick={onClose} />
          <aside className="pz-drawer app-menu" aria-label="Menu" data-keep-timeline-selection>
            <header className="pz-drawer-head">
              <div className="pz-drawer-title">
                <strong>
                  {project?.id
                    ? project.name
                    : project
                      ? `${project.name} · not saved yet`
                      : "Untitled song"}
                </strong>
                <DeviceClock mobile inline />
              </div>
              <ShareSongButton compact />
              <Button
                variant="outline"
                className="pz-close"
                aria-label="Close menu"
                onClick={onClose}
              >
                <X />
                Close
              </Button>
            </header>
            <label className="pz-search">
              <Search aria-hidden="true" />
              <Input
                type="search"
                value={query}
                placeholder="Search every command"
                aria-label="Search every command"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className="pz-drawer-body">
              <div className="pz-command-grid">
                {shown
                  .flatMap((group) => group.items)
                  .map((item, index) => (
                    <Button
                      key={`${item.label}-${index}`}
                      variant="outline"
                      disabled={item.off}
                      aria-pressed={item.on}
                      className="pz-command"
                      onClick={() => {
                        onClose();
                        item.run();
                      }}
                    >
                      {item.label}
                    </Button>
                  ))}
              </div>
              {shown.length === 0 && <p className="pz-empty">No command matches “{query}”.</p>}
            </div>
          </aside>
        </>
      )}
      <NameEditDialog
        open={renaming}
        title="Rename song"
        label="Song name"
        value={name}
        onChange={setName}
        onClose={() => setRenaming(false)}
        onSave={() => {
          const next = name.trim();
          if (project && next) setProject({ ...project, name: next });
          setRenaming(false);
        }}
      />
    </>
  );
}
