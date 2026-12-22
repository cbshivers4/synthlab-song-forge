import { Star } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu";
import { trackMenuStyle } from "@/lib/synclab/color-prefs";
import { getEngine } from "@/lib/synclab/audio-engine";
import { loadedKitPads } from "@/lib/synclab/drum-kit-load";
import { DRUM_KITS, SYNTH_PRESETS } from "@/lib/synclab/presets";
import { presetMatchesSynth } from "@/lib/synclab/preset-categories";
import { starredIn, useStarred } from "@/lib/synclab/starred-presets";
import { useStudioFields } from "@/lib/synclab/store";
import type { DrumKitId, Track } from "@/lib/synclab/types";
import { starPreset } from "../FavoriteStar";
import { synthStyleOf } from "./shared";

/**
 * "Favorite presets" in a track's name menu: the same stars as the synth browser and the Drum Machine
 * kit menu, loaded through the same actions, so the menu never keeps a second list or sound path.
 */
export function TrackFavoritesMenu({ track }: { track: Track }) {
  const { userPresets, loadPreset, updateTrack } = useStudioFields([
    "userPresets",
    "loadPreset",
    "updateTrack",
  ]);
  const drum = track.kind === "drum";
  const synth = (track.kind === "instrument" || track.kind === "midi") && Boolean(track.patch);
  const style = synth ? synthStyleOf(track) : "";
  const scope = drum ? "drum-kit" : `synth:${style}`;
  const starred = useStarred(scope);
  if (!drum && !synth) return null;

  const options = drum
    ? DRUM_KITS.map((k) => k.id as string)
    : [
        ...SYNTH_PRESETS.filter((p) => presetMatchesSynth(p.category, style)).map((p) => p.name),
        ...userPresets.map((p) => p.name),
      ];
  const favorites = starredIn(starred, options);
  const current = drum ? undefined : track.patch?.name;
  const currentOn = current !== undefined && starred.includes(current);
  const label = (id: string) => (drum ? (DRUM_KITS.find((k) => k.id === id)?.name ?? id) : id);

  const load = (id: string) => {
    if (drum) {
      const pads = loadedKitPads(track.pads ?? [], track.steps, id as DrumKitId, () =>
        crypto.randomUUID(),
      );
      updateTrack(track.id, { pads });
      const audition =
        pads.find((p) => p.kind === "kick" && !p.muted) ?? pads.find((p) => !p.muted);
      if (audition) getEngine().playDrum(track.id, audition, 1);
      toast.success(`${label(id)} kit loaded on ${track.name}`, {
        description: "Patterns are kept.",
      });
      return;
    }
    loadPreset(track.id, id);
    toast.success(`${id} loaded on ${track.name}`, { description: "Your notes are kept." });
  };

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <Star className="size-4" /> {drum ? "Favorite kits" : "Favorite presets"}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent
        className="timeline-channel-submenu track-tinted-menu max-h-[min(420px,70dvh)] min-w-60 overflow-y-auto"
        style={trackMenuStyle(track.color)}
      >
        <DropdownMenuLabel className="text-[10px] tracking-widest text-muted-foreground">
          {drum ? "YOUR STARRED DRUM KITS" : "YOUR STARRED PRESETS FOR THIS SYNTH"}
        </DropdownMenuLabel>
        {favorites.length === 0 && (
          <DropdownMenuItem disabled>
            {drum
              ? "None yet — star a kit in the Drum Machine"
              : "None yet — star a preset to see it here"}
          </DropdownMenuItem>
        )}
        {favorites.map((id) => (
          <DropdownMenuItem
            key={id}
            onClick={(e) => {
              e.stopPropagation();
              load(id);
            }}
          >
            <Star className="size-4 fill-current text-primary" /> {label(id)}
            {id === current && (
              <span className="ml-auto font-mono text-[10px] text-primary">CURRENT</span>
            )}
          </DropdownMenuItem>
        ))}
        {current !== undefined && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                starPreset(scope, current);
              }}
            >
              <Star className={currentOn ? "size-4 fill-current" : "size-4"} />{" "}
              {currentOn ? `Remove ${current} from favorites` : `Favorite ${current}`}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
