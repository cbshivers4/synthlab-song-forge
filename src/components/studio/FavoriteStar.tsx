import { Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { toggleStarred, useStarred } from "@/lib/synclab/starred-presets";

/** Stars or un-stars one preset in a menu's favorites. Device-only: never touches the sound or the song. */
export function starPreset(scope: string, id: string) {
  if (!toggleStarred(scope, id))
    toast.warning("Favorite kept for this visit only", {
      description: "This device could not store your favorites.",
    });
}

export function FavoriteStar({
  scope,
  id,
  name,
  className,
}: {
  scope: string;
  id: string | undefined;
  name: string;
  className?: string;
}) {
  const on = useStarred(scope).includes(id ?? "");
  return (
    <Button
      type="button"
      variant={on ? "default" : "outline"}
      size="icon"
      className={cn("preset-fav-star size-11 shrink-0", className)}
      disabled={!id}
      aria-pressed={on}
      aria-label={on ? `Remove ${name} from favorites` : `Favorite ${name}`}
      title={
        !id
          ? "Choose a preset first"
          : on
            ? `Remove ${name} from favorites`
            : `Favorite ${name} · saved on this device`
      }
      onClick={(e) => {
        e.stopPropagation();
        if (id) starPreset(scope, id);
      }}
    >
      <Star className={on ? "fill-current" : ""} aria-hidden="true" />
    </Button>
  );
}
