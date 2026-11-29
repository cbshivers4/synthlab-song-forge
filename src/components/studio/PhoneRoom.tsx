import { useEffect, useMemo, useRef, useState } from "react";
import { Search, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { readRecent, rememberRecent } from "@/lib/synclab/phone-recent";
import { TimelineVScrollbar } from "./timeline/VScrollbar";

export type RoomItem = { label: string; icon: LucideIcon; panel: string };

/**
 * Sounds / Tools screen: title, search, recent chips and a grid of big tiles. The grid always shows
 * its own finger-sized scroll bar, and on the upright (sideways) phone it is dragged by
 * lib/sideways-scroll, so the lower rows never depend on the browser scrolling a rotated box.
 */
export function PhoneRoom({
  title,
  items,
  onOpen,
}: {
  title: string;
  items: readonly RoomItem[];
  onOpen: (item: RoomItem) => void;
}) {
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  const grid = useRef<HTMLDivElement>(null);
  const gridId = `pz-room-grid-${title.toLowerCase()}`;
  useEffect(() => setRecent(readRecent()), []);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? items.filter((item) => item.label.toLowerCase().includes(q)) : items;
  }, [items, query]);
  const recentItems = recent
    .map((id) => items.find((item) => item.panel === id))
    .filter((item): item is RoomItem => !!item);
  const open = (item: RoomItem) => {
    setRecent(rememberRecent(item.panel));
    onOpen(item);
  };
  return (
    <section className="pz-room" aria-label={title}>
      <header className="pz-room-head">
        <h2>{title}</h2>
        <label className="pz-search">
          <Search aria-hidden="true" />
          <Input
            type="search"
            value={query}
            placeholder={`Search ${title.toLowerCase()}`}
            aria-label={`Search ${title.toLowerCase()}`}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      </header>
      {recentItems.length > 0 && !query && (
        <div className="pz-chips" aria-label="Recent">
          <span className="pz-chips-label">RECENT</span>
          {recentItems.map((item) => (
            <Button
              key={item.panel}
              variant="outline"
              className="pz-chip"
              onClick={() => open(item)}
            >
              <item.icon />
              {item.label}
            </Button>
          ))}
        </div>
      )}
      <div ref={grid} id={gridId} className="pz-room-grid">
        {shown.map((item, index) => (
          <Button
            key={item.panel}
            variant="outline"
            data-sound-family={index % 4}
            className="phone-sound-tile pz-tile"
            onClick={() => open(item)}
          >
            <span className="phone-sound-icon pz-tile-icon">
              <item.icon />
            </span>
            <span className="pz-tile-label">{item.label}</span>
          </Button>
        ))}
        {shown.length === 0 && <p className="pz-empty">Nothing matches “{query}”.</p>}
      </div>
      <TimelineVScrollbar
        scrollRef={grid}
        controls={gridId}
        label={`Scroll ${title.toLowerCase()} up and down`}
      />
    </section>
  );
}
