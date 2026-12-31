import { useEffect, useRef, useSyncExternalStore } from "react";
import { Headphones, SkipForward, Square } from "lucide-react";
import { toast } from "sonner";
import { subscribeMeterClock } from "@/lib/synclab/meter-clock";
import { clock } from "@/lib/synclab/dj";
import { getPlaylists } from "@/lib/synclab/dj-playlist-store";
import { BLEND_BARS, getLiveDj } from "@/lib/synclab/dj-live-dj";
import type { TransitionKind, TrickMode } from "@/lib/synclab/dj-live-mix";
import "./dj-auto-scratch.css";
import "./dj-live-dj.css";

const TRICKS: { id: TrickMode; name: string }[] = [
  { id: "auto", name: "Hip hop only" },
  { id: "always", name: "Every song" },
  { id: "never", name: "Off" },
];
const HOW: Record<TransitionKind, string> = {
  blend: "blend",
  cut: "cut",
  scratch: "scratch in",
  juggle: "beat juggle",
};

/**
 * Live DJ: mixes the list across both decks — loads, matches tempo, blends, and for hip hop
 * scratches or juggles the next song in — by moving the same controls you see on the decks.
 */
export function DjLiveDj() {
  const live = getLiveDj();
  const list = getPlaylists();
  useSyncExternalStore(
    (fn) => live.subscribe(fn),
    () => live.version,
    () => 0,
  );
  useSyncExternalStore(
    (fn) => list.subscribe(fn),
    () => list.version,
    () => 0,
  );
  const countRef = useRef<HTMLSpanElement>(null);

  // the countdown is written straight to the page so the panel doesn't redraw while music plays
  useEffect(() => {
    const el = countRef.current;
    if (!el) return;
    if (!live.on) {
      el.textContent = "";
      return;
    }
    let shown = "";
    return subscribeMeterClock(() => {
      const s = live.countdown();
      const text = s == null ? "" : `Next song comes in in ${clock(s)}`;
      if (text !== shown) el.textContent = shown = text;
    });
  }, [live, live.on]);

  const songs = list.tracks.length;
  const toggle = () => {
    if (live.on) {
      live.stop();
      return;
    }
    if (!live.start() && live.notice) toast.message(live.notice);
  };
  const next = live.nextName
    ? `${live.nextName}${live.nextKind ? ` · ${HOW[live.nextKind]}` : ""}`
    : live.on
      ? "Choosing…"
      : "—";

  return (
    <div className="dj-scratch dj-live" role="group" aria-label="Live DJ" data-on={live.on || undefined}>
      <div className="dj-fx-head">
        <span className="dj-label">LIVE DJ</span>
        <span className="dj-fx-hint">
          Mixes the songs in your list across both decks: loads them, matches the beat, blends
          them and takes the finished song off. Stop any time — the music keeps playing.
        </span>
      </div>

      <div className="dj-scratch-row">
        <button
          type="button"
          className="dj-scratch-btn is-go dj-live-go"
          aria-pressed={live.on}
          onClick={toggle}
        >
          {live.on ? (
            <Square className="size-4" aria-hidden="true" />
          ) : (
            <Headphones className="size-4" aria-hidden="true" />
          )}
          {live.on ? "Stop Live DJ" : "Start Live DJ"}
        </button>
        <button
          type="button"
          className="dj-scratch-btn is-auto"
          disabled={!live.canMixNow}
          onClick={() => live.mixNow()}
        >
          <SkipForward className="size-4" aria-hidden="true" /> Mix now
        </button>
        <span className="dj-scratch-sample dj-live-status" aria-live="polite">
          <b>{live.on ? "LIVE DJ IS MIXING" : "LIVE DJ"}</b>
          <span>
            {live.status ||
              (songs
                ? `${songs} song${songs === 1 ? "" : "s"} in your list — press Start Live DJ.`
                : "Add songs to your list, then press Start Live DJ.")}
          </span>
        </span>
        <span className="dj-scratch-sample dj-live-status">
          <b>NEXT</b>
          <span>{next}</span>
          <span ref={countRef} className="dj-live-count" />
        </span>
      </div>

      <div className="dj-scratch-row">
        <div className="dj-fx-row" role="radiogroup" aria-label="Blend length in bars">
          <span className="dj-label">BLEND</span>
          {BLEND_BARS.map((b) => (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={live.blendBars === b}
              className="dj-fx-btn"
              onClick={() => live.setOptions({ blendBars: b })}
            >
              {b} bars
            </button>
          ))}
        </div>
        <div className="dj-fx-row" role="radiogroup" aria-label="Scratch and beat juggle">
          <span className="dj-label">TRICKS</span>
          {TRICKS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={live.tricks === t.id}
              className="dj-fx-btn"
              onClick={() => live.setOptions({ tricks: t.id })}
            >
              {t.name}
            </button>
          ))}
        </div>
        <div className="dj-fx-row" role="radiogroup" aria-label="Song order">
          <span className="dj-label">ORDER</span>
          <button
            type="button"
            role="radio"
            aria-checked={!live.shuffle}
            className="dj-fx-btn"
            onClick={() => live.setOptions({ shuffle: false })}
          >
            In order
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={live.shuffle}
            className="dj-fx-btn"
            onClick={() => live.setOptions({ shuffle: true })}
          >
            Shuffle
          </button>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={live.repeat}
          className="dj-fx-btn"
          onClick={() => live.setOptions({ repeat: !live.repeat })}
        >
          Repeat list
        </button>
      </div>
      <p className="dj-scratch-hint">
        Tricks scratch or beat-juggle the next song in before it drops. Music files don&apos;t say
        their style, so hip hop is judged by tempo (about 70–115 BPM).
      </p>
    </div>
  );
}
