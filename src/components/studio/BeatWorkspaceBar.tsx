import { ChevronLeft, ChevronRight, Music2, Piano, Rows2, Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStudioFields } from "@/lib/synclab/store";
import { editorPanelFor } from "@/lib/synclab/track-editor";
import { setWorkspacePrefs, useWorkspacePrefs } from "@/lib/synclab/workspace-prefs";

/** Computer-only shortcuts into the existing editors; no second instrument or audio state. */
export function BeatWorkspaceBar() {
  const { allInOne } = useWorkspacePrefs();
  const { selected, tracks, select, panel, setPanel } = useStudioFields([
    "selected",
    "tracks",
    "select",
    "panel",
    "setPanel",
  ]);
  const index = tracks.findIndex((track) => track.id === selected?.id);
  const move = (direction: number) => {
    const track = tracks[index + direction];
    if (!track) return;
    select(track.id);
    if (panel === "piano") setPanel(track.patch || track.kind === "drum" ? "piano" : "notes");
    else if (panel !== "plugins") setPanel(editorPanelFor(track) ?? "notes");
  };
  return (
    <div
      role="toolbar"
      aria-label="Beat workspace"
      className="beat-workspace-bar flex shrink-0 items-center gap-2 overflow-x-auto border-b border-border bg-surface px-3 py-2"
    >
      <Button
        size="sm"
        variant={allInOne ? "secondary" : "outline"}
        aria-pressed={allInOne}
        onClick={() => {
          setWorkspacePrefs({ allInOne: !allInOne });
          if (!allInOne && (!panel || panel === "mixer"))
            setPanel(selected ? (editorPanelFor(selected) ?? "notes") : null);
        }}
      >
        <Rows2 className="size-4" /> {allInOne ? "Standard screen" : "All-in-one beat screen"}
      </Button>
      {allInOne && (
        <>
          <div className="flex shrink-0 items-center gap-1 border-l border-border pl-2">
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label="Previous beat track"
              disabled={index <= 0}
              onClick={() => move(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <span className="max-w-48 truncate text-sm font-semibold" title={selected?.name}>
              {selected?.name ?? "Select a track"}
            </span>
            <Button
              size="icon"
              variant="ghost"
              className="size-8"
              aria-label="Next beat track"
              disabled={index >= tracks.length - 1}
              onClick={() => move(1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={
              !selected || !editorPanelFor(selected) || editorPanelFor(selected) === "mixer"
            }
            onClick={() => selected && setPanel(editorPanelFor(selected))}
          >
            <Music2 className="size-4" /> Instrument
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!selected}
            onClick={() =>
              setPanel(selected?.patch || selected?.kind === "drum" ? "piano" : "notes")
            }
          >
            <Piano className="size-4" /> Notes
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={!selected}
            onClick={() => setPanel("plugins")}
          >
            <Waves className="size-4" /> Effects
          </Button>
        </>
      )}
    </div>
  );
}
