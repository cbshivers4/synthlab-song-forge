import { useEffect, useSyncExternalStore } from "react";
import { Square, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Knob } from "./Knob";
import { SoundLibraryPicker } from "./SoundLibraryPicker";
import { getDj } from "@/lib/synclab/dj-engine";
import {
  DJ_FX,
  DJ_FX_BEATS,
  DJ_FX_HINT,
  DJ_FX_LABEL,
  beatsLabel,
  type DjFxTarget,
} from "@/lib/synclab/dj-fx";
import { DjAutoScratch } from "./DjAutoScratch";
import { DjLiveDj } from "./DjLiveDj";
import "./dj-extras.css";

function useDj() {
  const dj = getDj();
  useSyncExternalStore(
    (fn) => dj.subscribe(fn),
    () => dj.version,
    () => 0,
  );
  return dj;
}

const TARGETS: { id: DjFxTarget; label: string }[] = [
  { id: "A", label: "DECK A" },
  { id: "M", label: "MASTER" },
  { id: "B", label: "DECK B" },
];

/** Beat effects: pick one, choose where it goes, set how long and how much, then switch it on. */
export function DjFxPanel() {
  const dj = useDj();
  const fx = dj.fx;
  const timed = fx.kind !== "reverb" && fx.kind !== "crush";
  return (
    <div className="dj-fx" role="group" aria-label="DJ effects">
      <div className="dj-fx-head">
        <span className="dj-label">EFFECTS</span>
        <span className="dj-fx-hint">{DJ_FX_HINT[fx.kind]}</span>
      </div>
      <div className="dj-fx-row" role="radiogroup" aria-label="Effect">
        {DJ_FX.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={fx.kind === k}
            className="dj-fx-btn"
            onClick={() => dj.setFx({ kind: k })}
          >
            {DJ_FX_LABEL[k]}
          </button>
        ))}
      </div>
      <div className="dj-fx-controls">
        <div className="dj-fx-row" role="radiogroup" aria-label="Effect goes on">
          {TARGETS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={fx.target === t.id}
              className="dj-fx-btn"
              data-target={t.id}
              onClick={() => dj.setFx({ target: t.id })}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="dj-fx-row" role="radiogroup" aria-label="Effect length in beats">
          <span className="dj-label">BEATS</span>
          {DJ_FX_BEATS.map((b) => (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={fx.beats === b}
              disabled={!timed}
              className="dj-fx-btn is-beat"
              onClick={() => dj.setFx({ beats: b })}
            >
              {beatsLabel(b)}
            </button>
          ))}
        </div>
        <Knob
          label="AMOUNT"
          ariaLabel="Effect amount"
          value={fx.amount}
          min={0}
          max={1}
          defaultValue={0.5}
          size={40}
          onChange={(v) => dj.setFx({ amount: v })}
          format={(v) => `${Math.round(v * 100)}%`}
        />
        <button
          type="button"
          className="dj-fx-on"
          aria-pressed={fx.on}
          aria-label={fx.on ? "Switch the effect off" : "Switch the effect on"}
          onClick={() => dj.setFx({ on: !fx.on })}
        >
          {fx.on ? "ON" : "OFF"}
        </button>
      </div>
    </div>
  );
}

/** Twelve club samples to drop over the mix; each pad can take any sound from the library. */
export function DjSamplePads() {
  const dj = useDj();
  useEffect(() => dj.startPads(), [dj]);
  return (
    <div className="dj-pads" role="group" aria-label="Club sample pads">
      <div className="dj-fx-head">
        <span className="dj-label">CLUB SAMPLES</span>
        <span className="dj-fx-hint">
          Tap a pad to drop it over the mix. Samples go through the master, so they are recorded.
        </span>
        <Knob
          label="LEVEL"
          ariaLabel="Sample pads level"
          layout="inline"
          value={dj.padLevel}
          min={0}
          max={1}
          defaultValue={0.8}
          size={28}
          onChange={(v) => dj.setPadLevel(v)}
          format={(v) => `${Math.round(v * 100)}%`}
        />
        <button
          type="button"
          className="dj-fx-btn"
          aria-label="Stop all samples"
          onClick={() => dj.stopPads()}
        >
          <Square className="size-3" /> Stop
        </button>
      </div>
      <div className="dj-pad-grid">
        {dj.pads.map((p, i) => (
          <div key={i} className="dj-pad-cell">
            <button
              type="button"
              className="dj-pad"
              data-hue={i % 6}
              disabled={!p.ready}
              aria-label={`Play ${p.name}`}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                e.preventDefault();
                dj.firePad(i);
              }}
              onClick={(e) => {
                // keyboard and assistive taps arrive as a click with no pointer press
                if (e.detail === 0) dj.firePad(i);
              }}
            >
              <span className="dj-pad-num">{i + 1}</span>
              <span className="dj-pad-name">{p.ready ? p.name : "Preparing…"}</span>
            </button>
            <SoundLibraryPicker
              compact
              category="Club"
              className="dj-pad-swap"
              ariaLabel={`Choose another sound for pad ${i + 1}`}
              onPick={(s) => dj.setPad(i, s.id)}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Phone: effects and samples in one sheet over the decks. */
export function DjFxSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="dj-phones-sheet" role="dialog" aria-label="Effects and samples">
      <div className="dj-phones-sheet-head">
        <b>
          <Sparkles className="size-4" /> Live DJ, scratch, effects &amp; samples
        </b>
        <Button variant="ghost" className="dj-pl-btn" onClick={onClose}>
          <X className="size-4" />
          Close
        </Button>
      </div>
      <div className="dj-phones-sheet-body dj-extras-sheet">
        <DjLiveDj />
        <DjAutoScratch />
        <DjFxPanel />
        <DjSamplePads />
      </div>
    </div>
  );
}
