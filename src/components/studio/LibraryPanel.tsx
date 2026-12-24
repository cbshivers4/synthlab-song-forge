import { DropboxFiles } from "./DropboxFiles";
import { SAMPLE_FOLDERS, sampleFolderFor } from "@/lib/synclab/sample-folders";
import { SampleFolderChips } from "./SaveSampleDialog";
import { getPlayStep, usePlayStep } from "@/lib/synclab/playhead";
import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Cloud,
  Download,
  FolderInput,
  FolderOpen,
  FolderPlus,
  FolderUp,
  HardDrive,
  Play,
  Plus,
  Save,
  Square,
  Trash2,
  Upload,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { retainMedia, selectLibraryVideo } from "@/lib/synclab/media-library";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  createFolder,
  deleteFolder,
  exportFolder,
  importIntoFolder,
  listFolders,
  moveToFolder,
  readImport,
  type LibraryFolder,
} from "@/lib/synclab/library-folders";
import { useStudio } from "@/lib/synclab/store";
import { getEngine } from "@/lib/synclab/audio-engine";
import { getPadBank } from "@/lib/synclab/pad-session";
import { uid } from "@/lib/synclab/presets";
import { getLocalFolders } from "@/lib/synclab/local-files";
import type { DrumPad, MidiNote, SynthPatch } from "@/lib/synclab/types";
import {
  KIND_LABEL,
  blobFromUrl,
  deleteFromLibrary,
  downloadLibraryItem,
  libraryAudio,
  listLibrary,
  onLibraryChange,
  saveToLibrary,
  type LibraryItem,
  type LibraryKind,
  type LibraryLocation,
} from "@/lib/synclab/library";

const KINDS: LibraryKind[] = ["sample", "synth", "drum", "notes"];
let previewAudio: HTMLAudioElement | null = null;

/** My Library: save samples, synth sounds, drum kits and notes into named folders, on the cloud or this computer. */
export function LibraryPanel() {
  const { tracks, selectedId, addTrack, updateTrack, setNotes, addClip, transport, setPanel } =
    useStudio();
  const selected = tracks.find((t) => t.id === selectedId) ?? null;
  const [location, setLocation] = useState<LibraryLocation>("cloud");
  const [kind, setKind] = useState<LibraryKind>("sample");
  const [items, setItems] = useState<LibraryItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [folder, setFolder] = useState("");
  const [name, setName] = useState("");
  const [source, setSource] = useState("");
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  /** Two-tap delete: window.confirm is unsupported in the desktop app, so the first tap arms and the second deletes. */
  const [armingDelete, setArmingDelete] = useState<string | null>(null);
  const askDelete = (item: LibraryItem) => {
    if (armingDelete === item.id) {
      setArmingDelete(null);
      void deleteFromLibrary(item)
        .then(() => toast.success(`Deleted "${item.name}"`))
        .catch(() => toast.error("Could not delete"));
      return;
    }
    setArmingDelete(item.id);
    toast.info(`Tap the trash again to delete "${item.name}"`);
    window.setTimeout(() => setArmingDelete((cur) => (cur === item.id ? null : cur)), 4000);
  };

  const [made, setMade] = useState<LibraryFolder[]>([]);
  const [newFolder, setNewFolder] = useState("");
  const [doomed, setDoomed] = useState<{ name: string; list: LibraryItem[] } | null>(null);
  /** Picking a whole folder is a browser feature some phones lack; the ZIP import works everywhere. */
  const [canPickFolder, setCanPickFolder] = useState(false);
  useEffect(() => {
    setCanPickFolder("webkitdirectory" in document.createElement("input"));
  }, []);

  const refresh = () => {
    listFolders(location)
      .then(setMade)
      .catch(() => setMade([]));
    listLibrary(location)
      .then((l) => {
        setItems(l);
        setError(null);
      })
      .catch((e) => {
        setItems([]);
        setError(e instanceof Error ? e.message : "Could not load the library.");
      });
  };
  useEffect(refresh, [location]);
  useEffect(() => onLibraryChange(refresh), [location]);

  const ofKind = items.filter((i) => i.kind === kind);
  const folders = useMemo(() => {
    const m = new Map<string, LibraryItem[]>();
    for (const f of made) if (f.kind === kind) m.set(f.name, []);
    for (const i of ofKind) m.set(i.folder, [...(m.get(i.folder) ?? []), i]);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [ofKind, made, kind]);
  const where = location === "cloud" ? "your account" : "this device";

  const addFolder = async () => {
    try {
      const name = await createFolder(location, kind, newFolder);
      setNewFolder("");
      setOpen((o) => ({ ...o, [name]: true }));
      toast.success(`Folder "${name}" created`);
    } catch (e) {
      toast.error("Could not create the folder", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  const importFiles = async (picked: File[]) => {
    if (!picked.length) return;
    setBusy(true);
    try {
      const read = await readImport(picked);
      const loose = picked.every((f) => !/\.zip$/i.test(f.name) && !f.webkitRelativePath);
      const result = await importIntoFolder(
        location,
        kind,
        loose && folder ? folder : read.folder,
        read.files,
      );
      setOpen((o) => ({ ...o, [result.folder]: true }));
      const left = result.skipped.length;
      toast.success(
        `${result.saved} file${result.saved === 1 ? "" : "s"} imported into "${result.folder}"`,
        left
          ? {
              description: `${left} left out (not a sound or SYNCLAB file): ${result.skipped.slice(0, 3).join(", ")}${left > 3 ? "…" : ""}`,
            }
          : undefined,
      );
    } catch (e) {
      toast.error("Could not import", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
      refresh();
    }
  };

  const exportOne = async (name: string, list: LibraryItem[]) => {
    if (!list.length) {
      toast.info(`"${name}" is empty, so there is nothing to export yet.`);
      return;
    }
    setBusy(true);
    try {
      const n = await exportFolder(name, list);
      toast.success(`"${name}" exported`, {
        description: `${n} file${n === 1 ? "" : "s"} in ${name}.zip, saved to your downloads.`,
      });
    } catch (e) {
      toast.error("Could not export", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  const removeFolder = async () => {
    if (!doomed) return;
    const { name, list } = doomed;
    setDoomed(null);
    try {
      await deleteFolder(location, kind, name, list);
      toast.success(`Folder "${name}" deleted`);
    } catch (e) {
      toast.error("Could not delete the folder", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  const move = (item: LibraryItem, to: string) => {
    void moveToFolder(item, to)
      .then(() => {
        setOpen((o) => ({ ...o, [to]: true }));
        toast.success(`Moved "${item.name}" to ${to}`);
      })
      .catch((e: unknown) =>
        toast.error("Could not move", { description: e instanceof Error ? e.message : undefined }),
      );
  };
  const allFolders = [...new Set(items.map((i) => i.folder))];

  // what can be saved for the current kind
  const pads = getPadBank();
  const sampleSources = [
    ...Object.entries(pads)
      .filter(([, p]) => p?.url)
      .map(([i, p]) => ({ id: `pad:${i}`, label: `Pad ${Number(i) + 1}: ${p.name}` })),
    ...getLocalFolders().flatMap((f) =>
      f.files.map((x) => ({ id: `file:${x.id}`, label: `${f.name}/${x.path}` })),
    ),
    ...(selected?.clips ?? [])
      .filter((c) => c.url)
      .map((c) => ({ id: `clip:${c.id}`, label: `Clip: ${c.name}` })),
  ];

  const save = async () => {
    setBusy(true);
    try {
      let data: unknown = {};
      let audio: Blob | null = null;
      let fallbackName = "";
      if (kind === "sample") {
        const [type, id] = [source.split(":")[0], source.slice(source.indexOf(":") + 1)];
        if (!source) throw new Error("Pick a pad, file or clip to save.");
        if (type === "pad") {
          const p = pads[Number(id)];
          if (!p) throw new Error("That pad is empty.");
          audio = await blobFromUrl(p.url);
          fallbackName = p.name;
          data = { duration: p.duration, peaks: p.peaks };
        } else if (type === "file") {
          const f = getLocalFolders()
            .flatMap((x) => x.files)
            .find((x) => x.id === id);
          if (!f) throw new Error("That file is no longer open.");
          audio = f.file;
          fallbackName = f.name.replace(/\.[^.]+$/, "");
        } else {
          const c = selected?.clips?.find((x) => x.id === id);
          if (!c?.url) throw new Error("That clip has no audio.");
          audio = await blobFromUrl(c.url);
          fallbackName = c.name;
          data = { duration: c.duration, peaks: c.peaks };
        }
      } else if (kind === "synth") {
        if (!selected?.patch)
          throw new Error("Select an instrument track to save its synth sound.");
        data = selected.patch;
        fallbackName = selected.patch.name ?? selected.name;
      } else if (kind === "drum") {
        if (!selected?.pads)
          throw new Error("Select a drum machine track to save its drum sounds.");
        data = selected.pads;
        fallbackName = `${selected.name} kit`;
      } else {
        if (!selected?.notes?.length) throw new Error("Select a track with notes to save them.");
        data = selected.notes;
        fallbackName = `${selected.name} notes`;
      }
      const into =
        folder || (kind === "sample" ? sampleFolderFor(name || fallbackName) : "Unsorted");
      await saveToLibrary({
        kind,
        folder: into,
        name: name || fallbackName,
        data,
        audio,
        location,
      });
      setOpen((o) => ({ ...o, [into]: true }));
      setName("");
      toast.success(`Saved to ${location === "cloud" ? "the cloud" : "this computer"}`, {
        description: `${KIND_LABEL[kind]} › ${into}`,
      });
    } catch (e) {
      toast.error("Could not save", { description: e instanceof Error ? e.message : undefined });
    } finally {
      setBusy(false);
    }
  };

  const load = async (item: LibraryItem) => {
    try {
      if (item.kind === "sample") {
        const blob = await libraryAudio(item);
        if (!blob) throw new Error("This sample has no audio.");
        if ((item.data as { mediaType?: string } | null)?.mediaType === "video") {
          selectLibraryVideo(
            blob,
            item.name,
            (item.data as { videoKit?: import("@/lib/synclab/media-library").VideoKit } | null)
              ?.videoKit,
          );
          setPanel("video-sampler");
          return;
        }
        const engine = getEngine();
        await engine.init();
        const nm = item.name.toUpperCase().slice(0, 18);
        const loaded = await engine.loadSampleFile(
          new File([blob], item.name, { type: blob.type }),
          nm,
        );
        const target = selected?.kind === "audio" ? selected.id : addTrack("audio", nm);
        addClip(target, {
          id: uid(),
          name: nm,
          peaks: loaded.peaks,
          duration: loaded.duration,
          url: loaded.url,
          start: getPlayStep(),
          offset: 0,
          length: loaded.duration,
          gain: 1,
        });
        toast.success(`${item.name} on the timeline`, { description: "Placed at the playhead" });
      } else if (item.kind === "synth") {
        const target =
          selected?.kind === "instrument" ? selected.id : addTrack("instrument", item.name);
        updateTrack(target, { patch: structuredClone(item.data as SynthPatch) });
        toast.success(`Synth sound "${item.name}" loaded`);
      } else if (item.kind === "drum") {
        const target = selected?.kind === "drum" ? selected.id : addTrack("drum", item.name);
        updateTrack(target, { pads: structuredClone(item.data as DrumPad[]) });
        toast.success(`Drum kit "${item.name}" loaded`);
      } else {
        const target =
          selected && (selected.kind === "instrument" || selected.kind === "midi")
            ? selected.id
            : addTrack("instrument", item.name);
        setNotes(
          target,
          (item.data as MidiNote[]).map((n) => ({ ...n, id: uid() })),
        );
        toast.success(`Notes "${item.name}" loaded`, {
          description: "They replace the notes on that track.",
        });
      }
    } catch (e) {
      toast.error("Could not load", { description: e instanceof Error ? e.message : undefined });
    }
  };

  const preview = async (item: LibraryItem) => {
    previewAudio?.pause();
    if (playing === item.id) {
      setPlaying(null);
      return;
    }
    try {
      const blob = await libraryAudio(item);
      if (!blob) return;
      previewAudio = new Audio(URL.createObjectURL(blob));
      previewAudio.onended = () => setPlaying(null);
      await previewAudio.play();
      setPlaying(item.id);
    } catch {
      toast.error("Can't play that sample here.");
    }
  };

  const target =
    kind === "sample"
      ? ""
      : kind === "synth"
        ? "instrument"
        : kind === "drum"
          ? "drum machine"
          : "instrument/MIDI";

  return (
    <div className="space-y-2 px-2 py-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" className="h-10 text-xs" disabled={busy}>
          <label>
            <Upload className="size-4" />
            {busy ? "Saving…" : "Upload MP3 / MP4"}
            <input
              type="file"
              accept=".mp3,.mp4,audio/mpeg,video/mp4"
              multiple
              className="sr-only"
              disabled={busy}
              aria-label="Upload account media"
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = "";
                setBusy(true);
                try {
                  for (const file of files)
                    await retainMedia(
                      file,
                      file.name,
                      folder || sampleFolderFor(file.name, "Music"),
                    );
                  setLocation("cloud");
                  setKind("sample");
                  setOpen((o) => ({
                    ...o,
                    ...Object.fromEntries(
                      files.map((f) => [folder || sampleFolderFor(f.name, "Music"), true]),
                    ),
                  }));
                  refresh();
                } catch (err) {
                  toast.error("Could not save file", {
                    description: err instanceof Error ? err.message : "Try again.",
                  });
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
        </Button>
        <Button variant="ghost" size="icon" aria-label="Refresh account library" onClick={refresh}>
          <RefreshCw className="size-4" />
        </Button>
      </div>
      <DropboxFiles
        location={location}
        folder={folder}
        onImported={(savedFolder) => {
          setKind("sample");
          setOpen((o) => ({ ...o, [savedFolder]: true }));
          refresh();
        }}
      />
      <div className="grid grid-cols-2 gap-1">
        {(["cloud", "device"] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLocation(l)}
            className={`flex items-center justify-center gap-1 rounded-sm border px-2 py-1 font-mono text-[10px] ${location === l ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}
          >
            {l === "cloud" ? <Cloud className="size-3" /> : <HardDrive className="size-3" />}{" "}
            {l === "cloud" ? "CLOUD" : "THIS COMPUTER"}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setKind(k);
              setSource("");
            }}
            className={`rounded-sm px-1.5 py-0.5 font-mono text-[9px] ${kind === k ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
          >
            {KIND_LABEL[k].toUpperCase()}
          </button>
        ))}
      </div>

      <div className="space-y-1 rounded-sm border border-border p-1.5">
        <p className="font-mono text-[9px] text-muted-foreground">
          {kind === "sample"
            ? "SAVE A PAD, COMPUTER FILE OR CLIP"
            : `SAVE FROM THE SELECTED ${target.toUpperCase()} TRACK${selected ? ` (${selected.name})` : ""}`}
        </p>
        {kind === "sample" && (
          <select
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="w-full rounded-sm border border-border bg-background px-1 py-1 font-mono text-[10px]"
          >
            <option value="">Choose a sound…</option>
            {sampleSources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        )}
        {kind === "sample" && <SampleFolderChips compact value={folder} onChange={setFolder} />}
        <input
          list="library-folders"
          value={folder}
          onChange={(e) => setFolder(e.target.value)}
          placeholder="Folder (new or existing)"
          className="w-full rounded-sm border border-border bg-background px-1.5 py-1 font-mono text-[10px]"
        />
        <datalist id="library-folders">
          {[...new Set([...allFolders, ...(kind === "sample" ? SAMPLE_FOLDERS : [])])].map((f) => (
            <option key={f} value={f} />
          ))}
        </datalist>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name (optional)"
          className="w-full rounded-sm border border-border bg-background px-1.5 py-1 font-mono text-[10px]"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => void save()}
          className="flex w-full items-center justify-center gap-1 rounded-sm bg-primary px-2 py-1 font-mono text-[10px] text-primary-foreground disabled:opacity-50"
        >
          <Save className="size-3" />{" "}
          {busy ? "SAVING…" : `SAVE TO ${location === "cloud" ? "CLOUD" : "THIS COMPUTER"}`}
        </button>
      </div>

      <div className="space-y-1.5 rounded-sm border border-border p-1.5" data-testid="folder-tools">
        <p className="font-mono text-[9px] text-muted-foreground">
          FOLDERS IN {KIND_LABEL[kind].toUpperCase()}
        </p>
        <form
          className="flex gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            void addFolder();
          }}
        >
          <input
            value={newFolder}
            onChange={(e) => setNewFolder(e.target.value)}
            placeholder="New folder name"
            aria-label="New folder name"
            maxLength={80}
            className="min-w-0 flex-1 rounded-sm border border-border bg-background px-1.5 py-1 font-mono text-[11px]"
          />
          <Button type="submit" size="sm" className="h-8 text-xs" disabled={!newFolder.trim()}>
            <FolderPlus className="size-4" /> Create
          </Button>
        </form>
        <div className="flex flex-wrap gap-1">
          {canPickFolder && (
            <Button asChild variant="outline" size="sm" className="h-8 text-xs" disabled={busy}>
              <label>
                <FolderInput className="size-4" /> Import folder
                <input
                  type="file"
                  multiple
                  className="sr-only"
                  disabled={busy}
                  aria-label="Import a folder"
                  {...{ webkitdirectory: "" }}
                  onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    void importFiles(files);
                  }}
                />
              </label>
            </Button>
          )}
          <Button asChild variant="outline" size="sm" className="h-8 text-xs" disabled={busy}>
            <label>
              <Upload className="size-4" /> Import ZIP or files
              <input
                type="file"
                multiple
                accept=".zip,application/zip,audio/*,video/mp4,.json"
                className="sr-only"
                disabled={busy}
                aria-label="Import a ZIP folder or files"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  void importFiles(files);
                }}
              />
            </label>
          </Button>
        </div>
        <p className="text-[10px] leading-snug text-muted-foreground">
          Imports go to {where}. A ZIP becomes a folder with the ZIP's name
          {canPickFolder ? "" : "; this browser can't pick a whole folder, so zip it first"}. Use
          the arrow on a folder to export it as a ZIP.
        </p>
      </div>

      {error && <p className="text-[10px] text-destructive">{error}</p>}
      {!error && folders.length === 0 && (
        <p className="text-[10px] text-muted-foreground">
          No saved {KIND_LABEL[kind].toLowerCase()} here yet.
        </p>
      )}
      {folders.map(([f, list]) => (
        <div key={f} data-testid="library-folder">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-1 hover:bg-primary/10">
            <button
              type="button"
              aria-expanded={!!open[f]}
              onClick={() => setOpen((o) => ({ ...o, [f]: !o[f] }))}
              className="flex min-w-0 items-center gap-1.5 py-1.5 text-left font-mono text-[11px]"
            >
              {open[f] ? (
                <ChevronDown className="size-3 shrink-0" />
              ) : (
                <ChevronRight className="size-3 shrink-0" />
              )}
              <FolderOpen className="size-3 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate">{f}</span>
              <span className="shrink-0 text-[9px] text-muted-foreground">{list.length}</span>
            </button>
            <button
              type="button"
              aria-label={`Export folder ${f}`}
              title="Export this folder as a ZIP"
              disabled={busy}
              onClick={() => void exportOne(f, list)}
              className="grid size-7 place-items-center rounded-sm text-muted-foreground hover:text-primary disabled:opacity-50"
            >
              <FolderUp className="size-4" />
            </button>
            <button
              type="button"
              aria-label={`Delete folder ${f}`}
              title="Delete this folder"
              onClick={() => setDoomed({ name: f, list })}
              className="grid size-7 place-items-center rounded-sm text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-4" />
            </button>
          </div>
          {open[f] && list.length === 0 && (
            <p className="ml-3 border-l border-border/70 px-2 py-1 text-[10px] text-muted-foreground">
              Empty. Move files here with the folder button on a file, or import into it.
            </p>
          )}
          {open[f] && list.length > 0 && (
            <div className="ml-3 border-l border-border/70">
              {list.map((i) => (
                <div
                  key={i.id}
                  className="group flex items-center gap-1 px-2 py-1 hover:bg-primary/10"
                >
                  {i.kind === "sample" &&
                    (i.data as { mediaType?: string } | null)?.mediaType !== "video" && (
                      <button
                        type="button"
                        aria-label={`Preview ${i.name}`}
                        onClick={() => void preview(i)}
                        className="grid size-5 place-items-center rounded-sm border border-border text-primary"
                      >
                        {playing === i.id ? (
                          <Square className="size-2.5 fill-current" />
                        ) : (
                          <Play className="size-2.5 fill-current" />
                        )}
                      </button>
                    )}
                  <span className="flex-1 truncate font-mono text-[11px]">{i.name}</span>
                  <button
                    type="button"
                    aria-label={`Load ${i.name}`}
                    title="Load into the studio"
                    onClick={() => void load(i)}
                    className="text-muted-foreground hover:text-primary"
                  >
                    <Plus className="size-3" />
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        aria-label={`Move ${i.name} to another folder`}
                        title="Move to another folder"
                        className="text-muted-foreground hover:text-primary"
                      >
                        <FolderInput className="size-3" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="app-menu max-h-64 overflow-y-auto">
                      <DropdownMenuLabel>Move to folder</DropdownMenuLabel>
                      {folders.filter(([other]) => other !== f).length === 0 && (
                        <p className="px-2 py-1.5 text-xs text-muted-foreground">
                          Create another folder first.
                        </p>
                      )}
                      {folders
                        .filter(([other]) => other !== f)
                        .map(([other]) => (
                          <DropdownMenuItem key={other} onSelect={() => move(i, other)}>
                            {other}
                          </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <button
                    type="button"
                    aria-label={`Download ${i.name}`}
                    title="Download a copy to this computer"
                    onClick={() => void downloadLibraryItem(i)}
                    className="text-muted-foreground hover:text-primary"
                  >
                    <Download className="size-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${i.name}`}
                    title={armingDelete === i.id ? "Tap again to delete" : "Delete"}
                    onClick={() => askDelete(i)}
                    className={
                      armingDelete === i.id
                        ? "text-destructive"
                        : "text-muted-foreground hover:text-destructive"
                    }
                  >
                    <Trash2 className={`size-3 ${armingDelete === i.id ? "fill-current" : ""}`} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
      <AlertDialog open={!!doomed} onOpenChange={(o) => !o && setDoomed(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete folder "{doomed?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              {doomed?.list.length
                ? `This permanently deletes the folder and the ${doomed.list.length} file${doomed.list.length === 1 ? "" : "s"} in it from ${where}. Saved songs that already use them keep their own copy. This can't be undone.`
                : "The folder is empty, so no files are deleted."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void removeFolder()}>Delete folder</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
