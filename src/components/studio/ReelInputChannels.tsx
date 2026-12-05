import { VuFace, vuTransform } from "./VuFace";
import { useEffect, useRef, useState } from "react";
import { useStudioFields } from "@/lib/synclab/store";
import { getEngine } from "@/lib/synclab/audio-engine";
import { subscribeMeterClock } from "@/lib/synclab/meter-clock";

const KEY = "synclab.reelInputs.v1";
const COUNT = 16;

/** 16 tape input strips. Each takes a timeline track; its needle reads the real track level and MUTE/SOLO change what reaches the song master (and so the tape). */
export function ReelInputChannels() {
  const { tracks, updateTrack } = useStudioFields(["tracks", "updateTrack"]);
  const [assign, setAssign] = useState<(string | null)[]>(() => Array(COUNT).fill(null));
  const root = useRef<HTMLDivElement>(null);
  const ids = useRef<(string | null)[]>([]);

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
      if (Array.isArray(v)) setAssign(Array.from({ length: COUNT }, (_, i) => v[i] ?? null));
    } catch {
      /* ignore */
    }
  }, []);
  const resolved = assign.map((id, i) =>
    id && tracks.some((t) => t.id === id) ? id : id === "" ? null : (tracks[i]?.id ?? null),
  );
  ids.current = resolved;

  const choose = (i: number, id: string) => {
    const next = [...assign];
    next[i] = id;
    setAssign(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  useEffect(
    () =>
      subscribeMeterClock(() => {
        const engine = getEngine();
        root.current?.querySelectorAll<SVGGElement>("[data-reel-needle]").forEach((g, i) => {
          const id = ids.current[i];
          const level = id ? engine.getTrackLevel(id) : 0;
          const db = level > 0 ? 20 * Math.log10(level) : -60;
          g.setAttribute("transform", vuTransform(db <= -60 ? -60 : db + 3));
          g.dataset["zone"] = db >= -1 ? "red" : db >= -6 ? "orange" : "green";
        });
      }),
    [],
  );

  return (
    <div ref={root} className="mt-4 border-t border-border pt-3" aria-label="Tape input channels">
      <div className="mb-2 flex items-center gap-2">
        <h3 className="label-xs">16 INPUT CHANNELS</h3>
        <span className="text-[10px] text-muted-foreground">
          Each channel takes a timeline track. Mute and solo change what the song master sends to
          tape.
        </span>
      </div>
      <div className="reel-channels">
        {resolved.map((id, i) => {
          const t = tracks.find((x) => x.id === id);
          return (
            <div key={i} className="reel-channel" data-active={!!t}>
              <span className="font-mono text-[10px] font-bold">CH {i + 1}</span>
              <VuFace
                vuDb={-60}
                className="vuf-mini"
                needleProps={{ "data-reel-needle": true }}
                ariaLabel={`Channel ${i + 1} analog meter`}
              />
              <select
                aria-label={`Channel ${i + 1} input`}
                value={id ?? ""}
                onChange={(e) => choose(i, e.target.value)}
                className="h-7 w-full rounded border border-input bg-background px-1 text-[10px]"
              >
                <option value="">— none —</option>
                {tracks.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
              <div className="flex w-full gap-1">
                <button
                  type="button"
                  disabled={!t}
                  aria-pressed={!!t?.muted}
                  aria-label={`Mute channel ${i + 1}`}
                  onClick={() => t && updateTrack(t.id, { muted: !t.muted })}
                  className={`reel-ch-btn ${t?.muted ? "is-mute" : ""}`}
                >
                  M
                </button>
                <button
                  type="button"
                  disabled={!t}
                  aria-pressed={!!t?.solo}
                  aria-label={`Solo channel ${i + 1}`}
                  onClick={() => t && updateTrack(t.id, { solo: !t.solo })}
                  className={`reel-ch-btn ${t?.solo ? "is-solo" : ""}`}
                >
                  S
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
