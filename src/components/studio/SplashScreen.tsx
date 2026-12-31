import { useEffect, useState } from "react";
import synclabLogoAsset from "@/assets/synclab-logo-neon.jpg.asset.json";
import { HolidayLogo } from "./HolidayLogo";
import { runStartupChecks, type StartupProgress } from "@/lib/synclab/startup-scan";

const MAX_MS = 60_000; // hard ceiling — never longer than this
const MIN_MS = 4200; // let the slow spin read before fading out
const FADE_MS = 600;

export function SplashScreen() {
  const [phase, setPhase] = useState<"show" | "fade" | "gone">("show");
  const [scan, setScan] = useState<StartupProgress>({
    percent: 0,
    label: "Starting checks…",
    warnings: [],
  });

  // Readiness checks never request microphone access or start the audio engine.
  useEffect(() => {
    let done = false;
    let cancelled = false;
    let exitTimer: number | undefined;
    let loadReady: (() => void) | undefined;
    const leave = () => {
      if (done) return;
      done = true;
      setPhase("fade");
    };
    const start = Date.now();
    const cap = window.setTimeout(() => {
      cancelled = true;
      leave();
    }, MAX_MS);
    void runStartupChecks(
      [
        {
          label: "Scanning built-in plugins…",
          run: async () => {
            const { BUILT_IN_PLUGINS } = await import("@/lib/synclab/plugins");
            if (
              !BUILT_IN_PLUGINS.length ||
              BUILT_IN_PLUGINS.some((plugin) => !plugin.id || !plugin.name || !plugin.kind)
            )
              throw new Error("Plugin catalog unavailable");
            return `${BUILT_IN_PLUGINS.length} built-in plugins checked`;
          },
        },
        {
          label: "Checking audio support…",
          run: () => {
            if (!window.AudioContext) throw new Error("Audio unsupported");
            return "Audio supported · starts when you press Play";
          },
        },
        {
          label: "Loading fonts…",
          run: async () => {
            await document.fonts.ready;
            return "Fonts ready";
          },
        },
        {
          label: "Loading app resources…",
          run: async () => {
            if (document.readyState !== "complete")
              await new Promise<void>((resolve) => {
                loadReady = () => resolve();
                window.addEventListener("load", loadReady, { once: true });
              });
            return "Startup checks complete";
          },
        },
      ],
      setScan,
      () => cancelled,
    ).then(() => {
      if (!cancelled)
        exitTimer = window.setTimeout(leave, Math.max(900, MIN_MS - (Date.now() - start)));
    });
    return () => {
      cancelled = true;
      window.clearTimeout(cap);
      window.clearTimeout(exitTimer);
      if (loadReady) window.removeEventListener("load", loadReady);
    };
  }, []);

  useEffect(() => {
    if (phase !== "fade") return;
    const t = window.setTimeout(() => setPhase("gone"), FADE_MS);
    return () => window.clearTimeout(t);
  }, [phase]);

  if (phase === "gone") return null;

  return (
    <div
      role="presentation"
      className="startup-splash fixed inset-0 z-50 flex flex-col items-center justify-center bg-background transition-opacity duration-500"
      style={{ opacity: phase === "fade" ? 0 : 1 }}
    >
      <div className="spin-stage">
        <HolidayLogo className="splash-holiday-logo">
          <img
            src={synclabLogoAsset.url}
            alt="SYNCLAB"
            className="spin-logo w-[min(38vw,290px)] rounded-2xl shadow-[0_0_60px_color-mix(in_oklab,var(--primary)_35%,transparent)]"
          />
        </HolidayLogo>
      </div>
      <p className="mt-8 font-mono text-xs tracking-[0.5em] text-muted-foreground uppercase">
        Sound Design Studio
      </p>
      <p className="mt-2 font-mono text-[10px] tracking-[0.3em] text-muted-foreground/60 uppercase">
        Detroit Electronic
      </p>
      <div className="mt-5 w-[min(78%,340px)] font-mono text-xs">
        <div className="mb-2 flex items-center justify-between gap-3 text-foreground">
          <span>Startup scan</span>
          <span className="tabular-nums">{scan.percent}%</span>
        </div>
        <div
          role="progressbar"
          aria-label="Startup scan"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={scan.percent}
          aria-valuetext={`${scan.percent}% · ${scan.label}`}
          className="h-2.5 overflow-hidden rounded-sm border border-border bg-surface-2"
        >
          <div
            className="h-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${scan.percent}%` }}
          />
        </div>
        <p role="status" className="mt-2 min-h-8 text-center text-[10px] text-foreground">
          {scan.label}
        </p>
        <p className="text-center text-[9px] text-muted-foreground">
          Built-in plugins only · native plugin folders aren’t scanned here.
        </p>
        {scan.warnings.length > 0 && (
          <p className="mt-1 text-center text-[10px] text-destructive">
            Some checks were unavailable. You can still continue.
          </p>
        )}
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          setPhase("fade");
        }}
        className="mt-7 rounded-[3px] border border-border bg-surface-2 px-5 py-1.5 font-mono text-[10px] tracking-[0.35em] text-foreground uppercase transition-colors hover:bg-surface"
      >
        Skip
      </button>
    </div>
  );
}
