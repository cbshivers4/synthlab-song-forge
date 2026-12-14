import { memo } from "react";
import { useStudioFields } from "@/lib/synclab/store";
import { songSteps } from "@/lib/synclab/timebase";

const FIELDS = ["sections", "transport"] as const;

/** Shades a track's lane across the song parts where the Song Arranger switches it off. */
export const ArrangerShade = memo(function ArrangerShade({ trackId }: { trackId: string }) {
  const { sections, transport } = useStudioFields(FIELDS);
  const off = sections.filter((p) => p.off?.includes(trackId));
  if (!off.length) return null;
  const total = songSteps(transport.bars);
  return (
    <>
      {off.map((p) => (
        <div
          key={p.id}
          className="arr-off-shade"
          data-arranger-off={p.name}
          title={`Switched off in ${p.name} (Song Arranger)`}
          style={{
            left: `${(p.start / total) * 100}%`,
            width: `${(Math.min(p.length, Math.max(0, total - p.start)) / total) * 100}%`,
          }}
        />
      ))}
    </>
  );
});
