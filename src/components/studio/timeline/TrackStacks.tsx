import { useState } from "react";
import { FolderPlus, FolderOpen, ChevronDown, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import {
  useStudioFields,
  useStudioLatest,
  useStudioSelect,
  useTrackFolders,
  useTrackOutline,
} from "@/lib/synclab/store";
import type { TrackFolder } from "@/lib/synclab/types";
import { dbToGain, gainToDb } from "@/lib/synclab/vca-link";
import { FADER_MAX_GAIN } from "@/lib/synclab/fader-taper";
import { SteadyText } from "../SteadyText";

export function StackLevel({ folder }: { folder: TrackFolder }) {
  const { setStackVolume } = useStudioFields(["setStackVolume"]);
  const volume = useStudioSelect((api) => api.folders.find((f) => f.id === folder.id)?.volume ?? 1);
  const db = gainToDb(volume);
  return (
    <div className="flex w-56 shrink-0 items-center gap-2 px-2" data-keep-timeline-selection>
      <Slider
        aria-label={`${folder.name} stack volume`}
        min={-100}
        max={gainToDb(FADER_MAX_GAIN)}
        step={0.5}
        value={[db]}
        onValueChange={(v) => setStackVolume(folder.id, dbToGain(v[0] ?? 0))}
        className="min-w-20 flex-1"
      />
      <span className="font-mono text-xs">
        <SteadyText minCh={8} text={db <= -100 ? "−∞ dB" : `${db.toFixed(1)} dB`} />
      </span>
      <button
        type="button"
        className="h-8 shrink-0 text-xs text-foreground"
        aria-label={`Reset ${folder.name} stack volume`}
        title="Restore the stack fader to 0 dB"
        onClick={() => setStackVolume(folder.id, 1)}
      >
        0 dB
      </button>
    </div>
  );
}

/** Shared creation and membership editor; no second mixer or audio graph. */
export function TrackStacks() {
  const { createTrackStack, renameFolder, assignTrackFolder } = useStudioFields([
    "createTrackStack",
    "renameFolder",
    "assignTrackFolder",
  ]);
  const folders = useTrackFolders();
  const tracks = useTrackOutline();
  const latest = useStudioLatest();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [members, setMembers] = useState<string[]>([]);
  const start = (folder?: TrackFolder) => {
    setEditing(folder?.id ?? null);
    setName(folder?.name ?? "");
    const api = latest();
    setMembers(
      folder
        ? api.tracks.filter((t) => t.folderId === folder.id).map((t) => t.id)
        : api.selectedIds.length
          ? api.selectedIds
          : api.selectedId
            ? [api.selectedId]
            : [],
    );
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="h-8 shrink-0 gap-1 px-2 text-[10px]"
        aria-label="Track Stacks"
        onClick={() => {
          start();
          setOpen(true);
        }}
      >
        <FolderPlus className="size-4" /> Track Stacks
      </Button>
      {open && (
        <DialogContent className="max-h-[85%] overflow-y-auto" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Track Stacks</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Group tracks, collapse them and move their faders together. Individual sounds, effects
            and routing stay intact.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={editing ? "outline" : "default"}
              onClick={() => start()}
            >
              New stack
            </Button>
            {folders.map((folder) => (
              <Button
                key={folder.id}
                type="button"
                size="sm"
                variant={editing === folder.id ? "default" : "outline"}
                onClick={() => start(folder)}
              >
                {folder.name}
              </Button>
            ))}
          </div>
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!members.length) return;
              if (!editing) createTrackStack(members, name);
              else {
                renameFolder(editing, name);
                for (const track of latest().tracks) {
                  if (members.includes(track.id)) assignTrackFolder(track.id, editing);
                  else if (track.folderId === editing) assignTrackFolder(track.id, null);
                }
              }
              setOpen(false);
            }}
          >
            <label className="grid gap-1 text-sm font-semibold">
              Stack name
              <Input
                value={name}
                maxLength={18}
                placeholder="DRUM STACK"
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <fieldset className="grid max-h-64 gap-1 overflow-y-auto rounded-sm border border-border p-2">
              <legend className="px-1 text-sm font-semibold">Member tracks</legend>
              {tracks.map((track) => (
                <label key={track.id} className="flex min-h-10 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    aria-label={track.name}
                    checked={members.includes(track.id)}
                    onChange={(e) =>
                      setMembers((ids) =>
                        e.target.checked ? [...ids, track.id] : ids.filter((id) => id !== track.id),
                      )
                    }
                  />
                  <span className="min-w-0 flex-1 truncate">{track.name}</span>
                  {track.folderId && (
                    <span className="text-xs text-muted-foreground">
                      {folders.find((f) => f.id === track.folderId)?.name}
                    </span>
                  )}
                </label>
              ))}
            </fieldset>
            <p className="text-xs text-muted-foreground">
              Moving a track from another stack does not change its level. This is a linked-fader
              stack, not a summing bus.
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!members.length}>
                {editing ? "Update stack" : "Create stack"}
              </Button>
            </div>
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}

export function MixerStackGroups() {
  const { toggleFolderCollapsed, removeFolder } = useStudioFields([
    "toggleFolderCollapsed",
    "removeFolder",
  ]);
  const folders = useTrackFolders();
  const tracks = useTrackOutline();
  if (!folders.length) return null;
  return (
    <div
      className="flex shrink-0 gap-2 overflow-x-auto border-b border-border bg-surface p-2"
      aria-label="Track Stack controls"
    >
      {folders.map((folder) => (
        <div
          key={folder.id}
          className="flex shrink-0 items-center rounded-sm border border-border bg-surface-2 px-2"
        >
          <button
            type="button"
            className="flex h-10 items-center gap-2 text-sm font-semibold"
            aria-expanded={!folder.collapsed}
            aria-label={`${folder.collapsed ? "Open" : "Collapse"} stack ${folder.name}`}
            onClick={() => toggleFolderCollapsed(folder.id)}
          >
            <FolderOpen className="size-4" />
            <ChevronDown className={`size-4 ${folder.collapsed ? "-rotate-90" : ""}`} />
            {folder.name}{" "}
            <span className="text-xs text-muted-foreground">
              {tracks.filter((t) => t.folderId === folder.id).length}
            </span>
          </button>
          <StackLevel folder={folder} />
          <button
            type="button"
            className="h-10 px-2 text-muted-foreground"
            aria-label={`Ungroup stack ${folder.name}`}
            title="Remove the stack, keep all tracks and levels"
            onClick={() => removeFolder(folder.id)}
          >
            <X className="size-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
