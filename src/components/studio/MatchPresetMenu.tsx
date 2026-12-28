import { useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { braceForStall } from "@/lib/synclab/smooth-control";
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
  more,
  fill,
}: {
  /** my-presets / favourites list, e.g. "melody-match:voice" */
  scope: string;
  /** What the presets are for, e.g. "Voice" */
  label: string;
  factory: readonly MatchPreset<T>[];
  value: T;
  onLoad: (data: T) => void;
  /**
   * A long list offered after the ready-made presets (every synth sound): only names are listed,
   * each one's settings are worked out when it is picked, and the rows are drawn only while the
   * menu is open so a closed menu costs nothing.
   */
  more?: {
    groups: readonly { label: string; items: readonly MatchPreset<null>[] }[];
    load: (id: string) => T | undefined;
    current: (value: T) => string | undefined;
  };
  /** Completes settings saved before a control existed. */
  fill?: (data: T) => T;
}) {
  const saved = useMyPresets<T>(scope);
  const mine = useMemo(
    () => (fill ? saved.map((m) => ({ ...m, data: fill(m.data) })) : saved),
    [saved, fill],
  );
  const [open, setOpen] = useState(false);
  const loaded = factory.find((p) => sameSettings(p.data, value));
  const myLoaded = loaded ? undefined : mine.find((m) => sameSettings(m.data, value));
  const current =
    loaded?.id ?? (myLoaded ? `my:${myLoaded.id}` : undefined) ?? more?.current(value);
  const moreItems = useMemo(() => more?.groups.flatMap((g) => g.items) ?? [], [more]);
  const names = useMemo(
    () =>
      new Map<string, string>([
        ...factory.map((p) => [p.id, p.name] as const),
        ...mine.map((m) => [`my:${m.id}`, m.name] as const),
        ...moreItems.map((p) => [p.id, p.name] as const),
      ]),
    [factory, mine, moreItems],
  );
  const options = useMemo(
    () => [
      ...factory.map((p) => p.id),
      ...mine.map((m) => `my:${m.id}`),
      ...moreItems.map((p) => p.id),
    ],
    [factory, mine, moreItems],
  );
  // Sound groups stay folded until tapped, so opening the menu never draws hundreds of rows.
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set());
  const currentGroup = current
    ? more?.groups.find((g) => g.items.some((p) => p.id === current))?.label
    : undefined;
  const fold = (name: string) =>
    setUnfolded((was) => {
      const next = new Set(was);
      if (!next.delete(name)) next.add(name);
      return next;
    });
  const moreRows =
    open &&
    more?.groups.map((g) => {
      const shown = unfolded.has(g.label);
      return (
        <SelectGroup key={g.label}>
          <button
            type="button"
            aria-expanded={shown}
            className="match-sound-group"
            onClick={() => fold(g.label)}
          >
            <ChevronRight className={`size-4 shrink-0 ${shown ? "rotate-90" : ""}`} />
            <span className="min-w-0 flex-1 truncate text-left">{g.label}</span>
            <span className="opacity-70">{g.items.length}</span>
          </button>
          {shown &&
            g.items.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
        </SelectGroup>
      );
    });
  // The picked sound keeps a row of its own while its group is folded, so its name still shows.
  const currentMore =
    current && !(open && currentGroup && unfolded.has(currentGroup))
      ? moreItems.find((p) => p.id === current)
      : undefined;
  const favorites = starredIn(useStarred(scope), [...names.keys()]);
  const select = (raw: string) => {
    const id = raw.startsWith("fav:") ? raw.slice(4) : raw;
    const data = id.startsWith("my:")
      ? mine.find((m) => `my:${m.id}` === id)?.data
      : (factory.find((p) => p.id === id)?.data ?? more?.load(id));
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
          options={options}
          current={current}
          onSelect={select}
          favScope={scope}
          favName={(id) => names.get(id) ?? label}
        >
          <Select
            value={current ?? "custom"}
            onValueChange={select}
            open={open}
            onOpenChange={(next) => {
              // A long list takes a moment to draw: queue the playing song ahead first.
              if (next && more) {
                braceForStall();
                setUnfolded(new Set(currentGroup ? [currentGroup] : []));
              }
              setOpen(next);
            }}
          >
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
                {(mine.length > 0 || favorites.length > 0 || more) && (
                  <SelectLabel>Ready-made presets</SelectLabel>
                )}
                {factory.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectGroup>
              {moreRows}
              {currentMore && <SelectItem value={currentMore.id}>{currentMore.name}</SelectItem>}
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
