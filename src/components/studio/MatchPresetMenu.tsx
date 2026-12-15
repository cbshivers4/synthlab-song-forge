import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PresetNavigator } from "./PresetNavigator";
import { SaveNamedButton } from "./SaveNamedButton";
import { savedWhere, useMyPresets, withMyPreset, writeMyPresets } from "@/lib/synclab/my-presets";
import { sameSettings, type MatchPreset } from "@/lib/synclab/melody-match-presets";
import { starredIn, useStarred } from "@/lib/synclab/starred-presets";

/**
 * Preset menu for one Melody Match part: ready-made presets, your own saved ones (in the
 * account) and favourites. Which preset is loaded is read from the part's settings themselves.
 */
export function MatchPresetMenu<T extends object>({
  scope,
  label,
  factory,
  value,
  onLoad,
}: {
  /** my-presets / favourites list, e.g. "melody-match:voice" */
  scope: string;
  /** What the presets are for, e.g. "Voice" */
  label: string;
  factory: readonly MatchPreset<T>[];
  value: T;
  onLoad: (data: T) => void;
}) {
  const mine = useMyPresets<T>(scope);
  const loaded = factory.find((p) => sameSettings(p.data, value));
  const myLoaded = loaded ? undefined : mine.find((m) => sameSettings(m.data, value));
  const current = loaded?.id ?? (myLoaded ? `my:${myLoaded.id}` : undefined);
  const names = new Map<string, string>([
    ...factory.map((p) => [p.id, p.name] as const),
    ...mine.map((m) => [`my:${m.id}`, m.name] as const),
  ]);
  const favorites = starredIn(useStarred(scope), [...names.keys()]);
  const select = (raw: string) => {
    const id = raw.startsWith("fav:") ? raw.slice(4) : raw;
    const data = id.startsWith("my:")
      ? mine.find((m) => `my:${m.id}` === id)?.data
      : factory.find((p) => p.id === id)?.data;
    if (data) onLoad({ ...data });
  };
  const save = (name: string) => {
    void writeMyPresets(scope, withMyPreset(mine, name, { ...value }, crypto.randomUUID())).then(
      (where) =>
        (where === "visit" ? toast.error : toast.success)(`"${name}" · ${label} › My presets`, {
          description: savedWhere(where),
        }),
    );
  };
  return (
    <div className="flex items-center gap-1">
      <div className="min-w-0 flex-1">
        <PresetNavigator
          label={`${label} preset`}
          options={[...factory.map((p) => p.id), ...mine.map((m) => `my:${m.id}`)]}
          current={current}
          onSelect={select}
          favScope={scope}
          favName={(id) => names.get(id) ?? label}
        >
          <Select value={current ?? "custom"} onValueChange={select}>
            <SelectTrigger className="min-h-11" aria-label={`${label} presets`}>
              <span className="mr-2 font-mono text-[10px] tracking-[0.16em] text-muted-foreground">
                PRESET
              </span>
              <SelectValue placeholder="Custom" />
            </SelectTrigger>
            <SelectContent>
              {!current && (
                <SelectItem value="custom" disabled>
                  Custom
                </SelectItem>
              )}
              {favorites.length > 0 && (
                <SelectGroup>
                  <SelectLabel>★ Favorites</SelectLabel>
                  {favorites.map((id) => (
                    <SelectItem key={`fav:${id}`} value={`fav:${id}`}>
                      {names.get(id)}
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}
              {mine.length > 0 && (
                <SelectGroup>
                  <SelectLabel>My presets</SelectLabel>
                  {mine.map((m) => (
                    <SelectItem key={m.id} value={`my:${m.id}`}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              )}
              <SelectGroup>
                {(mine.length > 0 || favorites.length > 0) && (
                  <SelectLabel>Ready-made presets</SelectLabel>
                )}
                {factory.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </PresetNavigator>
      </div>
      <SaveNamedButton
        iconOnly
        label={`Save ${label} preset`}
        what={`${label} preset`}
        defaultName={myLoaded?.name ?? ""}
        onSave={save}
      >
        {myLoaded && (
          <Button
            type="button"
            variant="secondary"
            className="min-h-11 w-full"
            onClick={() => {
              void writeMyPresets(
                scope,
                mine.filter((m) => m.id !== myLoaded.id),
              );
              toast.success(`Deleted "${myLoaded.name}"`);
            }}
          >
            Delete "{myLoaded.name}"
          </Button>
        )}
      </SaveNamedButton>
    </div>
  );
}
