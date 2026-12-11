import { createContext, useContext } from "react";
import { Star } from "lucide-react";
import { Button } from "./button";

type PresetFavorites = {
  ids: readonly string[];
  favorites: readonly string[];
  name: (id: string) => string;
  toggle: (id: string) => void;
};

export const PresetFavoriteContext = createContext<PresetFavorites | null>(null);

/** Separate from the option: starring never selects a sound or closes its menu. */
export function PresetOptionStar({ value }: { value: string }) {
  const context = useContext(PresetFavoriteContext);
  const id = value.startsWith("fav:") ? value.slice(4) : value;
  if (!context || !context.ids.includes(id)) return null;
  const selected = context.favorites.includes(id);
  const name = context.name(id);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-9 shrink-0 text-primary"
      aria-label={selected ? `Remove ${name} from favorites` : `Favorite ${name}`}
      aria-pressed={selected}
      title={selected ? `Remove ${name} from favorites` : `Favorite ${name}`}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
        context.toggle(id);
      }}
    >
      <Star className={selected ? "size-4 fill-current" : "size-4"} aria-hidden="true" />
    </Button>
  );
}
