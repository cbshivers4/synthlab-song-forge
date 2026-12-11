import { useEffect, useRef, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { adjacentPreset } from "./preset-navigation";
import { FavoriteStar, starPreset } from "./FavoriteStar";
import { PresetFavoriteContext } from "@/components/ui/preset-favorite-context";
import { useStarred } from "@/lib/synclab/starred-presets";

export function PresetNavigator({
  options,
  current,
  onSelect,
  label,
  children,
  favScope,
  favName,
}: {
  options: readonly string[];
  current?: string | undefined;
  onSelect: (value: string) => void;
  label: string;
  children: ReactNode;
  /** Favorites list this selector stars into; shows a star for the current preset. */
  favScope?: string | undefined;
  /** Readable name of a preset id for the star's label (defaults to the id). */
  favName?: ((id: string) => string) | undefined;
}) {
  const favorites = useStarred(favScope ?? "");
  // Remember the last arrow choice: some editors derive `current` from sound values,
  // which can map to an earlier preset (or none) and restart the cycle after a few steps.
  const last = useRef<{ chosen: string; seen?: string | undefined; pending: boolean } | null>(null);
  useEffect(() => {
    const l = last.current;
    if (!l) return;
    if (l.pending) {
      l.pending = false;
      l.seen = current;
    } else if (current !== l.seen && current !== l.chosen) last.current = null; // changed elsewhere (menu, knobs)
  }, [current]);
  const step = (direction: -1 | 1) => {
    const l = last.current;
    const base =
      l && (l.pending || current === l.seen || current === l.chosen) && options.includes(l.chosen)
        ? l.chosen
        : current;
    const next = adjacentPreset(options, base, direction);
    if (next === undefined) return;
    last.current = { chosen: next, pending: true };
    onSelect(next);
  };
  return (
    <div className="flex min-w-0 max-w-full items-center gap-1 [&>[role=combobox]]:min-w-0 [&>[role=combobox]]:flex-1">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 shrink-0"
        title={`Previous ${label}`}
        aria-label={`Previous ${label}`}
        disabled={options.length === 0}
        onClick={() => step(-1)}
      >
        <ChevronLeft />
      </Button>
      <PresetFavoriteContext.Provider
        value={
          favScope
            ? {
                ids: options,
                favorites,
                name: (id) => favName?.(id) ?? id,
                toggle: (id) => starPreset(favScope, id),
              }
            : null
        }
      >
        {children}
      </PresetFavoriteContext.Provider>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 shrink-0"
        title={`Next ${label}`}
        aria-label={`Next ${label}`}
        disabled={options.length === 0}
        onClick={() => step(1)}
      >
        <ChevronRight />
      </Button>
      {favScope && (
        <FavoriteStar
          scope={favScope}
          id={current}
          name={current ? (favName?.(current) ?? current) : label}
        />
      )}
    </div>
  );
}
