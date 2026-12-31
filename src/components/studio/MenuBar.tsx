import { LANGUAGES, setLanguage, useLanguage, useT } from "@/lib/i18n/language";
import { getPlayStep, usePlayStep } from "@/lib/synclab/playhead";
import { nudgeLoopEnd } from "@/lib/synclab/recording-region";
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from "@/components/ui/menubar";
import { DETACHABLE, popOutPanel, useDetached } from "./MixerWindow";
import { useStudioFields } from "@/lib/synclab/store";
import { consumeTakeFailure, TakeNotKeptError } from "@/lib/synclab/take-status";
import { importAudioToTimeline, AUDIO_IMPORT_ACCEPT } from "@/lib/synclab/import-audio";
import { clipFromFile } from "@/lib/synclab/local-files";
import { DeviceClock } from "./DeviceClock";
import { AddInstrumentDialog } from "./AddTrackMenu";
import { FounderAnalyticsShortcut } from "./FounderAnalyticsShortcut";
import { ShareSongButton } from "./collab/ShareSong";
import { requestBluetoothSettings } from "./Settings";
import { useApp } from "@/lib/synclab/app-state";
import { toast } from "sonner";
import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { openExport } from "@/components/studio/ExportDialog";
import { openSheetMusic } from "@/components/studio/SheetMusic";
import { openSongArranger } from "@/components/studio/SongArranger";
import { openHelp } from "@/components/studio/HelpCenter";
import { saveCloudProject } from "@/lib/synclab/cloud";
import { usePlan } from "@/lib/synclab/plan";
import { saveUserTemplate } from "@/lib/synclab/user-templates";
import { parseMidiFile } from "@/lib/synclab/midi-file";
import { useDesktopMenu } from "@/lib/synclab/desktop-menu";
import { SYNCLAB_VERSION } from "@/lib/synclab/support";
import { AbletonHandoff } from "@/components/studio/AbletonHandoff";
import { openShortcutSettings } from "./useShortcuts";
import { qwertyEnabled, setQwertyEnabled } from "@/lib/synclab/qwerty";
import { setScreenSize, useScreenSize } from "@/lib/synclab/screen-size";
import { setWorkspacePrefs, useWorkspacePrefs } from "@/lib/synclab/workspace-prefs";

import { stepsPerBar } from "@/lib/synclab/timebase";
/** Desktop top menu bar; `phone` renders the same menus as a compact touch row for the phone studio. */
export function MenuBar({ phone = false }: { phone?: boolean } = {}) {
  const screenSize = useScreenSize();
  const workspace = useWorkspacePrefs();
  const detachedIds = useDetached();
  const {
    panel,
    setPanel,
    addTrack,
    addClip,
    selectedId,
    currentTracks,
    duplicateTrack,
    removeTrack,
    togglePlay,
    toggleRecord,
    stop,
    transport,
    setTransport,
    copyTrack,
    cutTrack,
    copyTracks,
    cutTracks,
    selectedIds,
    pasteTrack,
    clipboardName,
    pasteClip,
    clipClipboardName,
    editTool,
    setEditTool,
    selectAll,
    splitAtPlayhead,
    snapshot,
    loadSample,
    setNotes,
    undo,
    redo,
    canUndo,
    canRedo,
    updateClip,
    removeClip,
    previewClip,
    sections,
    addSection,
  } = useStudioFields([
    "panel",
    "setPanel",
    "addTrack",
    "addClip",
    "selectedId",
    "currentTracks",
    "duplicateTrack",
    "removeTrack",
    "togglePlay",
    "toggleRecord",
    "stop",
    "transport",
    "setTransport",
    "copyTrack",
    "cutTrack",
    "copyTracks",
    "cutTracks",
    "selectedIds",
    "pasteTrack",
    "clipboardName",
    "pasteClip",
    "clipClipboardName",
    "editTool",
    "setEditTool",
    "selectAll",
    "splitAtPlayhead",
    "snapshot",
    "loadSample",
    "setNotes",
    "undo",
    "redo",
    "canUndo",
    "canRedo",
    "updateClip",
    "removeClip",
    "previewClip",
    "sections",
    "addSection",
  ]);
  // Looked up when a menu item runs: the menu bar shows none of the selected channel's settings.
  const pickSelected = () => currentTracks().find((x) => x.id === selectedId) ?? null;
  const t = useT();
  const language = useLanguage();
  const [qwertyOn, setQwertyOn] = useState(false);
  const [instrumentOpen, setInstrumentOpen] = useState(false);
  useEffect(() => {
    const sync = () => setQwertyOn(qwertyEnabled());
    sync();
    window.addEventListener("synclab:qwerty", sync);
    return () => window.removeEventListener("synclab:qwerty", sync);
  }, []);
  const nextEvent = (dir: 1 | -1) => {
    const pts = [
      ...new Set(
        currentTracks().flatMap((t) => [
          ...(t.clips ?? []).map((c) => Math.floor(c.start ?? 0)),
          ...(t.notes ?? []).map((n) => Math.floor(n.step)),
        ]),
      ),
    ].sort((a, b) => a - b);
    const p =
      dir > 0
        ? pts.find((x) => x > getPlayStep())
        : [...pts].reverse().find((x) => x < getPlayStep());
    if (p != null) setTransport({ step: p });
    else toast("No more clips or notes that way");
  };
  const spb = stepsPerBar();
  const go = (step: number) =>
    setTransport({ step: Math.max(0, Math.min(step, transport.bars * spb - 1)) });
  const marks = [...sections].sort((a, b) => a.start - b.start);
  const nextMark = (dir: 1 | -1) => {
    const m =
      dir > 0
        ? marks.find((x) => x.start > getPlayStep())
        : [...marks].reverse().find((x) => x.start < getPlayStep());
    if (m) go(m.start);
    else toast(dir > 0 ? "No marker after the playhead" : "No marker before the playhead");
  };
  const gotoBar = () => {
    const v = window.prompt("Go to bar", String(Math.floor(getPlayStep() / spb) + 1));
    const n = v ? parseInt(v, 10) : NaN;
    if (Number.isFinite(n) && n >= 1) go((n - 1) * spb);
  };
  const importRef = useRef<HTMLInputElement>(null);
  const midiRef = useRef<HTMLInputElement>(null);
  const [abletonOpen, setAbletonOpen] = useState(false);

  /** Loads a .mid file and puts each of its tracks on its own MIDI channel. */
  const importMidi = async (file: File) => {
    try {
      const parsed = parseMidiFile(await file.arrayBuffer());
      parsed.forEach((t) => {
        const id = addTrack("midi", t.name || "MIDI", "Deep Keys");
        setNotes(id, t.notes);
      });
      setPanel("piano");
      toast.success(`Imported ${file.name}`, {
        description: `${parsed.length} part${parsed.length === 1 ? "" : "s"} loaded — open the piano roll to edit.`,
      });
    } catch (error) {
      toast.error("Could not read that MIDI file", {
        description:
          error instanceof Error
            ? error.message
            : "Try exporting it again as a standard MIDI file.",
      });
    }
  };

  const importAudio = (file: File) => {
    void importAudioToTimeline(
      { makeClip: (f) => clipFromFile(f, 0), addTrack, addClip },
      file,
    ).then((ok) =>
      ok
        ? toast.success(`${file.name} is on the timeline`, {
            description: "On a new audio track at the start of the song.",
          })
        : toast.error("Could not read that audio file"),
    );
  };
  const { setStage, mode, toggleMode, project, setProject } = useApp();
  const { requirePro } = usePlan();

  const save = async () => {
    if (!project) {
      toast("Create a project first");
      return;
    }
    if (!requirePro("Cloud saving")) return;
    const saving = toast.loading("Saving project and audio…");
    try {
      // Finalize any in-progress take first, so the save includes it.
      consumeTakeFailure();
      if (transport.recording) await stop();
      if (consumeTakeFailure()) throw new TakeNotKeptError();
      const session = snapshot();
      const saved = await saveCloudProject({ ...project, id: project.id ?? "" }, session);
      setProject({ ...project, id: saved.id, openedAt: Date.now() });
      document.dispatchEvent(new CustomEvent("synclab:project-saved", { detail: session }));
      toast.success("Project saved to your cloud", { id: saving });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Cloud save failed", { id: saving });
    }
  };

  useEffect(() => {
    const onSave = () => void save();
    document.addEventListener("synclab:cloud-save", onSave);
    return () => document.removeEventListener("synclab:cloud-save", onSave);
  });

  const [saveAsOpen, setSaveAsOpen] = useState(false);
  const [saveAsName, setSaveAsName] = useState("");

  const openSaveAs = () => {
    if (!requirePro("Cloud saving")) return;
    setSaveAsName(project ? `${project.name} Copy` : "Untitled project");
    setSaveAsOpen(true);
  };

  const confirmSaveAs = async () => {
    const name = saveAsName.trim() || "Untitled project";
    if (!project) {
      toast("Create a project first");
      return;
    }
    setSaveAsOpen(false);
    const { id: _id, ...copy } = project;
    const newProject = { ...copy, name, openedAt: Date.now() };
    const saving = toast.loading(`Saving “${name}” and its audio…`);
    try {
      // Finalize any in-progress take first, so the copy includes it. The open project only
      // switches to the copy once the copy has really been saved.
      consumeTakeFailure();
      if (transport.recording) await stop();
      if (consumeTakeFailure()) throw new TakeNotKeptError();
      const session = snapshot();
      const saved = await saveCloudProject({ ...newProject, id: "" }, session);
      setProject({ ...newProject, id: saved.id });
      document.dispatchEvent(new CustomEvent("synclab:project-saved", { detail: session }));
      toast.success(`Saved “${name}” to your cloud`, {
        id: saving,
        description: "It keeps the original untouched as its own project.",
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Cloud save failed", { id: saving });
    }
  };

  const [tplOpen, setTplOpen] = useState(false);
  const [tplName, setTplName] = useState("");
  const openSaveTemplate = () => {
    setTplName(project?.name ?? "My template");
    setTplOpen(true);
  };
  const confirmSaveTemplate = () => {
    const name = tplName.trim() || "My template";
    try {
      saveUserTemplate(name, snapshot());
      setTplOpen(false);
      toast.success(`Saved “${name}” as a template`, {
        description: "It shows up under Your templates on the start screen.",
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save that template");
    }
  };

  const needTrack = (fn: (id: string) => void) => () => {
    const selected = pickSelected();
    if (!selected) {
      toast("Select a track first", {
        description: "Click a track name in the timeline, then try again.",
      });
      return;
    }
    fn(selected.id);
  };

  /** Runs a clip action on the selected track's active clip. */
  const needClip = (fn: (trackId: string, clipId: string) => void) => () => {
    const selected = pickSelected();
    if (!selected) {
      toast("Select a track first", {
        description: "Click a track name in the timeline, then try again.",
      });
      return;
    }
    const clipId = selected.activeClipId ?? selected.clips?.[0]?.id;
    if (!clipId) {
      toast("No clip on this track", {
        description: "Click a clip in the timeline first, then try again.",
      });
      return;
    }
    fn(selected.id, clipId);
  };

  /** Native desktop menu — every command below runs the same action as the in-app menu. */
  const desktopCommands: Record<string, () => void> = {
    "file:new": () => setStage("start"),
    "file:open": () => setStage("start"),
    "file:save": () => void save(),
    "file:saveas": openSaveAs,
    "file:import-audio": () => importRef.current?.click(),
    "file:import-midi": () => midiRef.current?.click(),
    "file:export": openExport,
    "edit:undo": undo,
    "edit:redo": redo,
    "edit:cut": needTrack((id) => (selectedIds.length > 1 ? cutTracks(selectedIds) : cutTrack(id))),
    "edit:copy": needTrack((id) =>
      selectedIds.length > 1 ? copyTracks(selectedIds) : copyTrack(id),
    ),
    "edit:paste": () => (clipClipboardName ? pasteClip() : pasteTrack()),
    "edit:duplicate": needTrack((id) => duplicateTrack(id)),
    "edit:delete": needTrack((id) => removeTrack(id)),
    "edit:selectall": selectAll,
    "edit:split": splitAtPlayhead,
    "transport:play": togglePlay,
    "transport:stop": stop,
    "transport:record": toggleRecord,
    "panel:none": () => setPanel(null),
    "panel:piano": () => setPanel("piano"),
    "panel:mixer": () => setPanel("mixer"),
    "panel:browser": () => setPanel("browser"),
    "panel:keys": () => setPanel("keys"),
    "panel:synth": () => setPanel("synth"),
    "panel:drums": () => setPanel("drums"),
    "panel:sampler": () => setPanel("pads"),
    "panel:plugins": () => setPanel("plugins"),
    "panel:appearance": () => setPanel("appearance"),
    "panel:settings": () => setPanel("settings"),
    "track:audio": () => addTrack("audio", "AUDIO", undefined, { keepPanel: true }),
    "track:synth": () => setInstrumentOpen(true),
    "track:midi": () => addTrack("midi", "MIDI", "Deep Keys", { keepPanel: true }),
    "track:drum": () => addTrack("drum", "DRUM MACHINE", undefined, { keepPanel: true }),
    "track:sampler": () => addTrack("sampler", "PAD SAMPLER", undefined, { keepPanel: true }),
    "track:ai-vocal": () => addTrack("ai-vocal", "AI VOCAL", undefined, { keepPanel: true }),
    "panel:genstem": () => setPanel("genstem"),
    "panel:voice": () => setPanel("voice"),
    "help:center": () => openHelp("help"),
    "help:shortcuts": () => {
      openShortcutSettings();
      setPanel("settings");
    },
    "help:problem": () => openHelp("problem"),
    "help:about": () => openHelp("about"),
    "app:check-updates": () =>
      toast("You are on SYNCLAB " + SYNCLAB_VERSION, {
        description: navigator.onLine
          ? "The studio inside the desktop app refreshes from synclabsapp.com each time it opens online. New versions of the desktop app itself are installed by downloading the latest installer."
          : "You're offline, so this is the copy stored on this computer. It refreshes the next time the app opens online.",
      }),
  };
  useDesktopMenu(desktopCommands);
  // Phone menu drawer: runs the very same handlers as the menus below, so no command logic is duplicated.
  const phoneCommandsRef = useRef<Record<string, () => void>>({});
  phoneCommandsRef.current = {
    ...desktopCommands,
    "file:save-template": openSaveTemplate,
    "file:ableton": () => setAbletonOpen(true),
    "edit:tool-select": () => setEditTool("select"),
    "edit:tool-draw": () => setEditTool("draw"),
    "edit:tool-split": () => setEditTool("split"),
    "edit:tool-razor": () => setEditTool("razor"),
    "clip:fade-in": needClip((t, c) => updateClip(t, c, { fadeIn: 0.25 })),
    "clip:fade-out": needClip((t, c) => updateClip(t, c, { fadeOut: 0.25 })),
    "clip:preview": needClip((t, c) => previewClip(t, c)),
    "clip:delete": needClip((t, c) => removeClip(t, c)),
    "transport:rtz": () => go(0),
    "transport:goto-bar": gotoBar,
    "transport:loop": () => setTransport({ loop: !transport.loop }),
    "transport:loop4": () => {
      const s = Math.floor(getPlayStep() / spb) * spb;
      setTransport({
        ...nudgeLoopEnd({ ...transport, loopStart: s, loopEnd: s }, spb * 4),
        loopStart: s,
        loop: true,
      });
    },
    "transport:marker": () => {
      addSection(undefined, Math.floor(getPlayStep() / spb) * spb, spb * 4);
      toast("Marker added at the playhead");
    },
    "transport:next-marker": () => nextMark(1),
    "transport:prev-marker": () => nextMark(-1),
    "transport:next-event": () => nextEvent(1),
    "transport:prev-event": () => nextEvent(-1),
    "audio:metronome": () => setTransport({ metronome: !transport.metronome }),
    "audio:countin": () => setTransport({ countIn: !transport.countIn }),
    "view:mode": toggleMode,
  };
  useEffect(() => {
    if (!phone) return;
    const run = (event: Event) => {
      phoneCommandsRef.current[(event as CustomEvent<string>).detail]?.();
    };
    window.addEventListener("synclab:menu-command", run);
    return () => window.removeEventListener("synclab:menu-command", run);
  }, [phone]);

  const trig = phone
    ? "phone-menubar-trigger min-h-10 shrink-0 touch-manipulation font-semibold"
    : "px-2 text-xs xl:px-3";
  return (
    <div
      className={
        phone
          ? "phone-menubar flex h-11 shrink-0 items-center overflow-x-auto overflow-y-hidden border-b border-border bg-surface px-0.5 [scrollbar-width:none]"
          : "flex min-h-11 items-center gap-2 overflow-x-auto border-b border-border bg-surface/70 px-2 [scrollbar-width:none]"
      }
    >
      <input
        ref={importRef}
        type="file"
        accept={AUDIO_IMPORT_ACCEPT}
        multiple
        className="hidden"
        aria-label="Import audio files"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          files.forEach(importAudio);
          e.target.value = "";
        }}
      />
      <input
        ref={midiRef}
        type="file"
        accept=".mid,.midi,audio/midi"
        multiple
        className="hidden"
        aria-label="Import MIDI files"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          files.forEach((f) => void importMidi(f));
          e.target.value = "";
        }}
      />
      <Menubar
        className={`h-10 min-w-max border-0 bg-transparent p-0 [&_[role=menuitem]]:min-h-11 [&_[role=menuitem]]:touch-manipulation ${phone ? "space-x-0" : ""}`}
      >
        <MenubarMenu>
          <MenubarTrigger
            className={phone ? trig : "min-h-10 touch-manipulation px-2 text-xs xl:px-3"}
          >
            {t("File")}
          </MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={() => setStage("start")}>{t("New Project")}</MenubarItem>
            <MenubarItem onClick={() => setStage("start")}>{t("Open Project")}</MenubarItem>
            <MenubarItem onClick={() => setStage("start")}>{t("Templates")}</MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={() => void save()}>
              {t("Save")} <MenubarShortcut>⌘S</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={openSaveAs}>{t("Save As…")}</MenubarItem>
            <MenubarItem onClick={openSaveTemplate}>{t("Save Template…")}</MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={() => importRef.current?.click()}>
              {t("Import Audio…")}
            </MenubarItem>
            <MenubarItem onClick={() => midiRef.current?.click()}>{t("Import MIDI…")}</MenubarItem>
            <MenubarItem onClick={() => setAbletonOpen(true)}>
              {t("Ableton Live handoff…")}
            </MenubarItem>
            <MenubarItem onClick={openSongArranger}>{t("Song Arranger…")}</MenubarItem>
            <MenubarItem onClick={openExport}>{t("Export / Share (WAV, MP3)")}</MenubarItem>
            <MenubarItem onClick={openSheetMusic}>{t("Sheet music…")}</MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={() => setStage("start")}>
              {t("Close Project")} <MenubarShortcut>⌘W</MenubarShortcut>
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger className={trig}>{t("Edit")}</MenubarTrigger>
          <MenubarContent>
            <MenubarItem disabled={!canUndo} onClick={undo}>
              {t("Undo")} <MenubarShortcut>⌘Z</MenubarShortcut>
            </MenubarItem>
            <MenubarItem disabled={!canRedo} onClick={redo}>
              {t("Redo")} <MenubarShortcut>⇧⌘Z</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem
              onClick={needTrack((id) =>
                selectedIds.length > 1 ? cutTracks(selectedIds) : cutTrack(id),
              )}
            >
              {t("Cut")} <MenubarShortcut>⌘X</MenubarShortcut>
            </MenubarItem>
            <MenubarItem
              onClick={needTrack((id) =>
                selectedIds.length > 1 ? copyTracks(selectedIds) : copyTrack(id),
              )}
            >
              {selectedIds.length > 1
                ? t("Copy {count} Tracks", { count: selectedIds.length })
                : t("Copy Track")}{" "}
              <MenubarShortcut>⌘C</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={() => (clipClipboardName ? pasteClip() : pasteTrack())}>
              {t("Paste")}
              {clipClipboardName || clipboardName
                ? ` “${clipClipboardName || clipboardName}”`
                : ""}{" "}
              <MenubarShortcut>⌘V</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={needTrack((id) => duplicateTrack(id))}>
              {t("Duplicate Track")} <MenubarShortcut>⌘D</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={needTrack((id) => removeTrack(id))}>
              {t("Delete Track")}
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={selectAll}>
              {t("Select All")} <MenubarShortcut>⌘A</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={splitAtPlayhead}>
              {t("Split at Playhead")} <MenubarShortcut>S</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={() => setEditTool("select")}>
              {editTool === "select" ? "✓ " : ""}
              {t("Select Tool")} <MenubarShortcut>V</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={() => setEditTool("draw")}>
              {editTool === "draw" ? "✓ " : ""}
              {t("Draw Tool")} <MenubarShortcut>B</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={() => setEditTool("split")}>
              {editTool === "split" ? "✓ " : ""}
              {t("Split Tool")} <MenubarShortcut>C</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={() => setEditTool("razor")}>
              {editTool === "razor" ? "✓ " : ""}
              {t("Razor Tool")} <MenubarShortcut>R</MenubarShortcut>
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger className={trig}>{t("View")}</MenubarTrigger>
          <MenubarContent>
            {!phone && (
              <MenubarItem onClick={() => setWorkspacePrefs({ allInOne: !workspace.allInOne })}>
                {workspace.allInOne ? "Standard workspace" : "All-in-one beat screen"}
              </MenubarItem>
            )}
            <MenubarItem onClick={() => setPanel("live")}>{t("Live View")}</MenubarItem>
            {!phone && (
              <MenubarSub>
                <MenubarSubTrigger>App screen size · {screenSize}%</MenubarSubTrigger>
                <MenubarSubContent>
                  {[75, 80, 85, 90, 95, 100, 110, 125, 150].map((size) => (
                    <MenubarItem key={size} onClick={() => setScreenSize(size)}>
                      {screenSize === size ? "✓ " : ""}
                      {size}%{size === 100 ? " (Default)" : ""}
                    </MenubarItem>
                  ))}
                  <MenubarSeparator />
                  <MenubarItem onClick={() => setPanel("appearance")}>
                    Adjust app screen size…
                  </MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
            )}
            <MenubarItem onClick={() => setPanel("looper")}>{t("Live Looper")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("drummer")}>{t("Live Drummer")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("livekeys")}>{t("Live Keys")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("dj")}>{t("DJ Decks")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("amprig")}>{t("Amps & Pedals")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("mixer")}>{t("Mixer")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("reference")}>
              {t("Reference Analyzer")}
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={toggleMode}>
              {mode === "simple" ? t("Switch to Advanced Mode") : t("Switch to Simple Mode")}
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger className={trig}>{t("Track")}</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={() => addTrack("audio", "AUDIO", undefined, { keepPanel: true })}>
              {t("Add Audio Track")}
            </MenubarItem>
            <MenubarItem onClick={() => setInstrumentOpen(true)}>Choose an instrument…</MenubarItem>
            <MenubarItem onClick={() => addTrack("midi", "MIDI", "Deep Keys", { keepPanel: true })}>
              {t("Add MIDI Track")}
            </MenubarItem>
            <MenubarItem
              onClick={() => addTrack("drum", "DRUM MACHINE", undefined, { keepPanel: true })}
            >
              {t("Add Drum Machine")}
            </MenubarItem>
            <MenubarItem
              onClick={() => addTrack("sampler", "PAD SAMPLER", undefined, { keepPanel: true })}
            >
              {t("Add Pad Sampler")}
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger className={trig}>{t("Clip")}</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={splitAtPlayhead}>
              {t("Split at Playhead")} <MenubarShortcut>S</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={selectAll}>
              {t("Select All")} <MenubarShortcut>⌘A</MenubarShortcut>
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={needClip((t, c) => updateClip(t, c, { fadeIn: 0.25 }))}>
              {t("Fade In")}
            </MenubarItem>
            <MenubarItem onClick={needClip((t, c) => updateClip(t, c, { fadeOut: 0.25 }))}>
              {t("Fade Out")}
            </MenubarItem>
            <MenubarItem onClick={needClip((t, c) => previewClip(t, c))}>
              {t("Preview Clip")}
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={needClip((t, c) => removeClip(t, c))}>
              {t("Delete Clip")}
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger className={trig}>{t("Audio")}</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={togglePlay}>
              {transport.playing ? t("Pause") : t("Play")}
            </MenubarItem>
            <MenubarItem onClick={stop}>{t("Stop")}</MenubarItem>
            <MenubarItem onClick={toggleRecord}>{t("Record")}</MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={() => setTransport({ metronome: !transport.metronome })}>
              {t("Metronome")}
            </MenubarItem>
            <MenubarItem onClick={() => setTransport({ countIn: !transport.countIn })}>
              {t("Count-in")}
            </MenubarItem>
            <MenubarItem onClick={() => setPanel("settings")}>{t("Audio Settings")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("audio-converter")}>
              {t("Audio Converter")}
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger className={trig}>{t("Transport")}</MenubarTrigger>
          <MenubarContent className="max-h-[80vh] overflow-y-auto">
            <MenubarItem onClick={togglePlay}>
              {transport.playing ? t("Pause") : t("Start")} <MenubarShortcut>Space</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={stop}>{t("Stop")}</MenubarItem>
            <MenubarItem onClick={() => go(0)}>
              {t("Return to Zero")} <MenubarShortcut>Home</MenubarShortcut>
            </MenubarItem>
            <MenubarItem onClick={gotoBar}>{t("Go to Bar…")}</MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={() => setTransport({ loop: !transport.loop })}>
              {transport.loop ? "✓ " : ""}
              {t("Loop Active")} <MenubarShortcut>L</MenubarShortcut>
            </MenubarItem>
            <MenubarItem
              disabled={transport.loopStart == null}
              onClick={() => go(transport.loopStart ?? 0)}
            >
              {t("Go to Loop Start")}
            </MenubarItem>
            <MenubarItem
              disabled={transport.loopEnd == null}
              onClick={() => go(transport.loopEnd ?? 0)}
            >
              {t("Go to Loop End")}
            </MenubarItem>
            <MenubarItem
              onClick={() => {
                const s = Math.floor(getPlayStep() / spb) * spb;
                setTransport({
                  ...nudgeLoopEnd({ ...transport, loopStart: s, loopEnd: s }, spb * 4),
                  loopStart: s,
                  loop: true,
                });
              }}
            >
              {t("Loop 4 Bars from Playhead")}
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem
              onClick={() => {
                addSection(undefined, Math.floor(getPlayStep() / spb) * spb, spb * 4);
                toast("Marker added at the playhead");
              }}
            >
              {t("Insert Marker")}
            </MenubarItem>
            <MenubarItem disabled={!marks.length} onClick={() => nextMark(1)}>
              {t("Go to Next Marker")}
            </MenubarItem>
            <MenubarItem disabled={!marks.length} onClick={() => nextMark(-1)}>
              {t("Go to Previous Marker")}
            </MenubarItem>
            <MenubarItem onClick={() => nextEvent(1)}>{t("Go to Next Event")}</MenubarItem>
            <MenubarItem onClick={() => nextEvent(-1)}>{t("Go to Previous Event")}</MenubarItem>
            {marks.length > 0 && <MenubarSeparator />}
            {marks.map((m) => (
              <MenubarItem key={m.id} onClick={() => go(m.start)}>
                <span
                  className="mr-2 inline-block size-2 rounded-full"
                  style={{ background: m.color }}
                />
                {m.name}
                <MenubarShortcut>bar {Math.floor(m.start / spb) + 1}</MenubarShortcut>
              </MenubarItem>
            ))}
            <MenubarSeparator />
            <MenubarItem onClick={() => setTransport({ metronome: !transport.metronome })}>
              {transport.metronome ? "✓ " : ""}
              {t("Metronome")}
            </MenubarItem>
            <MenubarItem onClick={() => setTransport({ countIn: !transport.countIn })}>
              {transport.countIn ? "✓ " : ""}
              {t("Count-in")}
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger className={trig}>{t("MIDI")}</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={() => setPanel("piano")}>{t("Piano Roll")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("keys")}>{t("Virtual Keyboard")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("settings")}>{t("MIDI Devices")}</MenubarItem>
            <MenubarSeparator />
            <MenubarItem
              onClick={() => {
                const on = !qwertyEnabled();
                setQwertyEnabled(on);
                toast(on ? "Computer keyboard plays notes" : "Computer keyboard notes off", {
                  description: on
                    ? "Arm or select a synth or sampler track. A W S E D F T G Y H U J K play notes; Z / X change octave; Space plays and stops."
                    : "Space still plays and stops the song.",
                });
              }}
            >
              {t("Computer Keyboard as Controller")}
              {qwertyOn ? " ✓" : ""}
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger className={trig}>{t("Tools")}</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={() => setPanel("synth")}>{t("Synthesizer")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("drums")}>{t("Drum Machine")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("pads")}>{t("Pad Sampler")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("browser")}>{t("Browser")}</MenubarItem>
            <MenubarItem onClick={() => setPanel("audio-converter")}>
              {t("Audio Converter")}
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem onClick={() => setPanel("plugins")}>{t("Plugin Rack")}</MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger className={trig}>{t("Settings")}</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={() => setPanel("settings")}>{t("Preferences")}</MenubarItem>
            <MenubarItem
              onClick={() => {
                requestBluetoothSettings();
                setPanel("settings");
              }}
            >
              {t("Bluetooth devices")}
            </MenubarItem>
            <MenubarItem onClick={() => setPanel("appearance")}>
              {t("Appearance & Themes")}
            </MenubarItem>
            <MenubarSub>
              <MenubarSubTrigger>{t("Language")}</MenubarSubTrigger>
              <MenubarSubContent className="app-menu">
                {LANGUAGES.map((l) => (
                  <MenubarItem key={l.id} lang={l.id} onClick={() => void setLanguage(l.id)}>
                    {language === l.id ? "✓ " : ""}
                    {l.name}
                  </MenubarItem>
                ))}
              </MenubarSubContent>
            </MenubarSub>
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger className={trig}>{t("Window")}</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={() => setPanel("mixer")}>{t("Mixer")}</MenubarItem>
            <MenubarItem onClick={() => setPanel(null)}>{t("Close Editor")}</MenubarItem>
            {!phone && (
              <>
                <MenubarSeparator />
                <MenubarSub>
                  <MenubarSubTrigger>{t("Open on another monitor")}</MenubarSubTrigger>
                  <MenubarSubContent className="app-menu max-h-[70vh] overflow-y-auto">
                    {DETACHABLE.map((d) => (
                      <MenubarItem
                        key={d.id}
                        onClick={() => {
                          // opened straight from this click, or the browser blocks the window
                          if (!popOutPanel(d.id))
                            toast.error("Window blocked", {
                              description:
                                "Allow pop-ups for SYNCLAB in your browser, then choose it again.",
                            });
                          else if (panel === d.id) setPanel(null);
                        }}
                      >
                        {detachedIds.includes(d.id) ? "✓ " : ""}
                        {d.label}
                      </MenubarItem>
                    ))}
                  </MenubarSubContent>
                </MenubarSub>
              </>
            )}
          </MenubarContent>
        </MenubarMenu>

        <MenubarMenu>
          <MenubarTrigger className={trig}>{t("Help")}</MenubarTrigger>
          <MenubarContent>
            <MenubarItem onClick={() => openHelp("help")}>{t("SYNCLAB Help Center")}</MenubarItem>
            <MenubarItem onClick={() => openHelp("support")}>
              {t("Contact SYNCLAB Support")}
            </MenubarItem>
            <MenubarItem onClick={() => openHelp("problem")}>{t("Report a Problem")}</MenubarItem>
            <MenubarItem onClick={() => openHelp("about")}>{t("About SYNCLAB")}</MenubarItem>
            <MenubarSeparator />
            <MenubarItem
              onClick={() => {
                openShortcutSettings();
                setPanel("settings");
              }}
            >
              {t("Keyboard Shortcuts")}
            </MenubarItem>
            <MenubarItem
              onClick={() =>
                toast("Quick start", {
                  description:
                    "1 · Add a track  2 · Open Drum Machine or Synthesizer to make a part  3 · Arm ● REC to record  4 · Shape it in the Mixer  5 · Set the export flags and share a WAV or MP3.",
                  duration: 3000,
                })
              }
            >
              {t("Quick start guide")}
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>
      {!phone && (
        <>
          <button
            type="button"
            onClick={() => setPanel("live")}
            className="ml-2 h-8 shrink-0 rounded-[3px] border border-primary/60 px-3 font-mono text-[10px] font-semibold tracking-widest text-primary uppercase hover:bg-primary hover:text-primary-foreground"
          >
            ● Live
          </button>

          <h1
            className="mx-auto min-w-0 truncate px-3 text-sm font-semibold tracking-wide"
            title="Song title"
          >
            {project?.name ?? "Untitled song"}
            {project && !project.id && (
              <span className="ml-2 font-mono text-[9px] tracking-widest text-muted-foreground uppercase">
                not saved yet
              </span>
            )}
          </h1>
          <ShareSongButton />
          <FounderAnalyticsShortcut />
          <span className="hidden min-w-0 shrink-0 truncate pl-2 pr-1 font-mono text-[10px] tracking-widest text-muted-foreground uppercase xl:inline">
            {project ? `${project.key} · ${project.timeSig}` : ""} · {mode} mode
          </span>
          {/* Pinned to the right edge so a narrow tablet never cuts the time off; the menus scroll beside it. */}
          <div className="menubar-clock sticky right-0 z-10 ml-2 shrink-0 bg-surface pl-1">
            <DeviceClock />
          </div>
        </>
      )}

      <AddInstrumentDialog open={instrumentOpen} onOpenChange={setInstrumentOpen} />
      <Dialog open={saveAsOpen} onOpenChange={setSaveAsOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Save As</DialogTitle>
            <DialogDescription>
              Name this copy of the project. It saves as a new project and keeps the original
              untouched.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={saveAsName}
            placeholder="Project name"
            aria-label="Project name"
            autoFocus
            maxLength={80}
            onChange={(e) => setSaveAsName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void confirmSaveAs();
            }}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setSaveAsOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void confirmSaveAs()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={tplOpen} onOpenChange={setTplOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Save as Template</DialogTitle>
            <DialogDescription>
              Give this template a name. A template with the same name is replaced.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={tplName}
            placeholder="Template name"
            aria-label="Template name"
            autoFocus
            maxLength={80}
            onChange={(e) => setTplName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") confirmSaveTemplate();
            }}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTplOpen(false)}>
              Cancel
            </Button>
            <Button onClick={confirmSaveTemplate}>Save template</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AbletonHandoff open={abletonOpen} onOpenChange={setAbletonOpen} />
    </div>
  );
}
