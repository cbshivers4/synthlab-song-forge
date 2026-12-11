import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DRUM_KITS, SYNTH_PRESETS } from "@/lib/synclab/presets";
import { presetMatchesSynth } from "@/lib/synclab/preset-categories";
import { starredIn, useStarred } from "@/lib/synclab/starred-presets";
import { useStudio } from "@/lib/synclab/store";
import { loadedKitPads } from "@/lib/synclab/drum-kit-load";
import type { DrumKitId, Track } from "@/lib/synclab/types";
import { synthStyleOf } from "../timeline/shared";
import { PresetNavigator } from "../PresetNavigator";

/** Mixer uses the instrument's existing favorites and load actions, retaining recorded material. */
export function ChannelPresets({ track }: { track: Track }) {
  const { userPresets, loadPreset, updateTrack } = useStudio();
  const drum = track.kind === "drum";
  const synth = (track.kind === "instrument" || track.kind === "midi") && Boolean(track.patch);
  const style = synth ? synthStyleOf(track) : "";
  const scope = drum ? "drum-kit" : `synth:${style}`;
  const stars = useStarred(scope);
  if (!drum && !synth) return null;
  const options = drum
    ? DRUM_KITS.map((kit) => ({ id: kit.id as string, name: kit.name }))
    : [
        ...SYNTH_PRESETS.filter((preset) => presetMatchesSynth(preset.category, style)),
        ...userPresets,
      ].map((preset) => ({ id: preset.name, name: preset.name }));
  const ids = [...new Set(options.map((option) => option.id))];
  const names = new Map(options.map((option) => [option.id, option.name]));
  const favorites = starredIn(stars, ids);
  const current =
    !drum && track.patch?.name && ids.includes(track.patch.name) ? track.patch.name : undefined;
  const load = (raw: string) => {
    const id = raw.startsWith("fav:") ? raw.slice(4) : raw;
    if (drum)
      updateTrack(track.id, {
        pads: loadedKitPads(track.pads ?? [], track.steps, id as DrumKitId, () =>
          crypto.randomUUID(),
        ),
      });
    else loadPreset(track.id, id);
  };
  return (
    <div className="min-w-0 space-y-1">
      <p className="text-xs font-semibold">
        {drum ? "Kit presets & favorites" : "Presets & favorites"}
      </p>
      <PresetNavigator
        label={`${track.name} channel preset`}
        options={ids}
        current={current}
        onSelect={load}
        favScope={scope}
        favName={(id) => names.get(id) ?? id}
      >
        <Select value={current ?? ""} onValueChange={load}>
          <SelectTrigger aria-label={`${track.name} channel presets`} className="min-w-0">
            <SelectValue placeholder={drum ? "Choose kit" : "Choose preset"} />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>★ Favorites</SelectLabel>
              {favorites.length === 0 && (
                <SelectItem value="no-favorites" disabled>
                  No favorites yet
                </SelectItem>
              )}
              {favorites.map((id) => (
                <SelectItem key={`fav:${id}`} value={`fav:${id}`}>
                  {names.get(id)}
                </SelectItem>
              ))}
            </SelectGroup>
            <SelectGroup>
              <SelectLabel>{drum ? "All kits" : "All presets"}</SelectLabel>
              {ids.map((id) => (
                <SelectItem key={id} value={id}>
                  {names.get(id)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </PresetNavigator>
    </div>
  );
}
