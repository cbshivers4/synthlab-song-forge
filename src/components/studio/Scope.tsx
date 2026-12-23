import {
  levelColor,
  peakOf,
  spectrumColor,
  dbColor,
  LEVEL_GREEN,
  LEVEL_ORANGE,
  LEVEL_RED,
} from "@/lib/synclab/level-colors";
import { cssVarOf, elementSize, releaseElementSize } from "@/lib/display-cache";
import { useEffect, useRef, useState } from "react";
import { getEngine } from "@/lib/synclab/audio-engine";
import { Button } from "@/components/ui/button";
import { waveformDisplayGain } from "@/lib/synclab/signal-display";
import { subscribeMeterClock } from "@/lib/synclab/meter-clock";
import type { PluginKind } from "@/lib/synclab/types";
import { ExpandScopeButton } from "./ExpandScopeButton";

type Mode = "wave" | "spectrum";

/** Live output scope for one effect insert — reads the analyser the engine taps after that plugin. */
export function Scope({
  scopeId,
  height = 74,
  compact = false,
  color,
  effectKind,
  keysAbove = false,
}: {
  scopeId: string;
  height?: number;
  compact?: boolean;
  color?: string;
  effectKind?: PluginKind;
  /** Compact scopes on devices: put Expand in a row above the picture instead of on it. */
  keysAbove?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<Mode>("wave");
  const modeRef = useRef<Mode>(mode);
  modeRef.current = mode;
  const colorRef = useRef<string | undefined>(color);
  colorRef.current = color;

  useEffect(() => {
    const draw = () => {
      const cv = ref.current;
      if (!cv) return;
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1;
      const { w, h } = elementSize(cv);
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
        cv.width = Math.round(w * dpr);
        cv.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      // grid
      ctx.strokeStyle = cssVarOf(cv, "--border");
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (h * i) / 4;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const engine = getEngine();
      if (modeRef.current === "wave") {
        const data = engine.getScopeWave(scopeId);
        const peak = peakOf(data);
        const displayGain = waveformDisplayGain(peak);
        ctx.strokeStyle = cssVarOf(cv, "--display-wave");
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        if (data) {
          for (let i = 0; i < data.length; i++) {
            const x = (i / (data.length - 1)) * w;
            const y = h / 2 - Math.max(-1, Math.min(1, (data[i] ?? 0) * displayGain)) * (h / 2 - 2);
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
        } else {
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
        }
        ctx.stroke();
      } else {
        const data = engine.getScopeSpectrum(scopeId);
        if (data) {
          const grad = ctx.createLinearGradient(0, 0, 0, h);
          let top = -120;
          for (let i = 0; i < data.length; i++) if ((data[i] ?? -120) > top) top = data[i] ?? -120;
          grad.addColorStop(0, cssVarOf(cv, "--display-wave"));
          grad.addColorStop(1, "transparent");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, h);
          const bins = data.length;
          const sr = engine.sampleRate;
          for (let x = 0; x <= w; x++) {
            const f = 20 * Math.pow(1000, x / w); // 20 Hz .. 20 kHz log
            const bin = Math.min(bins - 1, Math.round((f / (sr / 2)) * bins));
            const db = data[bin] ?? -120;
            const y = h - ((Math.max(-100, Math.min(0, db)) + 100) / 100) * h;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fill();
        }
      }
    };
    const unsubscribe = subscribeMeterClock(draw);
    const canvas = ref.current;
    return () => {
      unsubscribe();
      releaseElementSize(canvas);
    };
  }, [scopeId]);

  if (compact) {
    const above = keysAbove || !!effectKind;
    const expand = (
      <ExpandScopeButton
        scopeId={scopeId}
        view={mode === "wave" ? "wave" : "spectrum"}
        className={above ? "" : "absolute right-0.5 top-0.5"}
      />
    );
    return (
      <div
        className={
          above
            ? "scope-expand-host scope-with-tools w-full"
            : "scope-expand-host relative w-full"
        }
      >
        {/* On an effect device no key sits on the picture: Expand gets its own row above it. */}
        {above && <div className="scope-tools">{expand}</div>}
        <Button
          variant="ghost"
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMode(mode === "wave" ? "spectrum" : "wave");
          }}
          title={mode === "wave" ? "Scope — click for spectrum" : "Spectrum — click for waveform"}
          data-effect-scope={effectKind}
          className="signal-screen effect-live-scope panel relative block w-full overflow-hidden p-0"
          style={{ height }}
        >
          <canvas
            ref={ref}
            className="h-full w-full"
            aria-label="Live channel or effect waveform"
            role="img"
          />
          <span className="absolute left-1 top-0.5 font-mono text-[7px] uppercase tracking-widest text-muted-foreground">
            {mode === "wave" ? "SCOPE" : "SPEC"}
          </span>
        </Button>
        {!above && expand}
      </div>
    );
  }

  // The Scope/Spectrum/Expand keys sit in their own row above the screen, never on the picture.
  return (
    <div className="scope-with-tools">
      <div className="scope-tools">
        {(["wave", "spectrum"] as Mode[]).map((m) => (
          <Button
            variant="ghost"
            key={m}
            onClick={() => setMode(m)}
            aria-pressed={mode === m}
            className="scope-tool-key"
          >
            {m === "wave" ? "SCOPE" : "SPECTRUM"}
          </Button>
        ))}
        <ExpandScopeButton scopeId={scopeId} view={mode === "wave" ? "wave" : "spectrum"} />
      </div>
      <div
        data-effect-scope={effectKind}
        className="effect-live-scope signal-screen panel relative overflow-hidden"
        style={{ height }}
      >
        <canvas
          ref={ref}
          className="h-full w-full"
          aria-label="Live channel or effect waveform"
          role="img"
        />
      </div>
    </div>
  );
}
