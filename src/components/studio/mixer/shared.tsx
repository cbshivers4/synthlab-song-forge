import { faderPosition, faderTickPosition } from "@/lib/synclab/fader-taper";
import { shownFaderValue, useLiveMix } from "@/lib/synclab/live-mix";
import { useMotorFader } from "@/lib/synclab/motor-faders";
import { SteadyText } from "../SteadyText";
import { Slider } from "@/components/ui/slider";
import type { ComponentProps } from "react";
import { editorPanelFor } from "@/lib/synclab/track-editor";
import {
  dbColor,
  LEVEL_RED,
  mixerDbToFraction,
  mixerFractionToDb,
  mixerSegmentDb,
} from "@/lib/synclab/level-colors";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Knob } from "../Knob";
import { Button } from "@/components/ui/button";
import { getEngine } from "@/lib/synclab/audio-engine";
import { useStudioFields } from "@/lib/synclab/store";
import { TrackIcon, TrackStylePicker } from "@/components/studio/TrackStyle";
import type { AuxId, BusId, Track, VcaId } from "@/lib/synclab/types";
import { cn } from "@/lib/utils";
import { clearClip, reportLevel, useClipped } from "@/lib/synclab/clip-monitor";
import { meterLevel, setMeterLevel, subscribeMeterLevel } from "@/lib/synclab/mixer-levels";
import { subscribeMeterClock } from "@/lib/synclab/meter-clock";
import {
  TRIM_MAX_DB,
  TRIM_MIN_DB,
  trimDb,
  trimGain,
  trimKnobText,
  trimText,
} from "@/lib/synclab/trim-gain";

export const BUSES: BusId[] = ["drums", "vocals", "instruments", "synths", "fx", "master"];
export const DB_TICKS = [6, 0, -6, -12, -24, -48];
export const SEND_KEYS: [keyof NonNullable<Track["sends"]>, string][] = [
  ["reverb", "REV"],
  ["delay", "DLY"],
  ["chorus", "CHO"],
];
export const BUS_STRIPS: BusId[] = ["drums", "vocals", "instruments", "synths", "fx"];
export const VCA_IDS: VcaId[] = ["A", "B", "C", "D"];
export const AUX_IDS: AuxId[] = ["reverb", "delay", "chorus"];
export const BUS_COLOR: Record<string, string> = {
  drums: "oklch(0.75 0.19 30)",
  vocals: "oklch(0.75 0.19 330)",
  instruments: "oklch(0.82 0.17 95)",
  synths: "oklch(0.72 0.18 265)",
  fx: "oklch(0.78 0.18 145)",
  master: "oklch(0.78 0.16 195)",
};

export function toDb(v: number) {
  return 20 * Math.log10(Math.max(0.001, v));
}

function dbToFrac(db: number) {
  return mixerDbToFraction(db);
}

export function fracToDb(frac: number) {
  return mixerFractionToDb(frac);
}

/** dB marks beside a fader, placed on the same console taper the fader uses. */
export function FaderScale() {
  return (
    <div className="relative my-2 w-4 shrink-0" aria-hidden>
      {DB_TICKS.map((db) => (
        <div
          key={db}
          className="absolute right-0 flex translate-y-1/2 items-center gap-0.5"
          style={{ bottom: `${faderTickPosition(db) * 100}%` }}
        >
          <span
            className={cn(
              "font-mono text-[7px] leading-none",
              db > 0 ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {db > 0 ? `+${db}` : db}
          </span>
          <span className="h-px w-1 bg-border" />
        </div>
      ))}
    </div>
  );
}

/** Real post-fader signal readings; one shared 20 fps refresh for every strip. */
export function useMeters(tracks: Track[], extraBusIds: string[] = []) {
  const extraRef = useRef(extraBusIds);
  extraRef.current = extraBusIds;
  const smooth = useRef<Record<string, number>>({});
  const idsKey = tracks.map((track) => track.id).join(",");
  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  useEffect(() => {
    const loop = () => {
      const engine = getEngine();
      const read = (id: string, raw: number) => {
        reportLevel(id, raw);
        const prev = smooth.current[id] ?? 0;
        const value = raw > prev ? raw : prev * 0.86;
        smooth.current[id] = value;
        setMeterLevel(id, dbToFrac(toDb(Math.max(value, 0.0005))));
      };
      for (const track of tracksRef.current) read(track.id, engine.getTrackLevel(track.id));
      for (const id of [...BUS_STRIPS, ...extraRef.current])
        read(`bus:${id}`, engine.getBusLevel(id));
      for (const id of VCA_IDS) read(`vca:${id}`, engine.getVcaLevel(id));
      for (const id of AUX_IDS) read(`aux:${id}`, engine.getAuxLevel(id));
      read("master", engine.getLevel());
    };
    return subscribeMeterClock(loop);
  }, [idsKey]);
}

/** One meter's live reading (0–1 of the ladder); only the component that calls this redraws. */
export function useMeterLevel(id: string) {
  return useSyncExternalStore(
    (listener) => subscribeMeterLevel(id, listener),
    () => meterLevel(id),
    () => 0,
  );
}

/** The live level of one meter as a whole dB number, redrawn on its own. */
export function LevelDb({ id }: { id: string }) {
  return <>{fracToDb(useMeterLevel(id)).toFixed(0)}</>;
}

const METER_SEGS = 32;
/** Printed hot zone like a hardware LED ladder: the top segments are amber/red even when unlit. */
const METER_SEGMENTS = Array.from({ length: METER_SEGS }, (_, i) => {
  const db = mixerSegmentDb(i, METER_SEGS);
  const zone = db >= -1 ? "red" : db >= -6 ? "amber" : "green";
  return {
    on: dbColor(db),
    off:
      zone === "red"
        ? "oklch(0.32 0.09 27 / 0.55)"
        : zone === "amber"
          ? "oklch(0.38 0.08 55 / 0.35)"
          : "",
  };
});
const METER_DB_TICKS = [6, 0, -6, -12, -24, -36, -48];

/**
 * Segmented LED meter: green at normal levels, red after the channel clips.
 * The ladder is drawn once; each reading only recolours the segments that changed, straight on
 * the page, so twenty readings a second on every channel never make the app redraw anything —
 * that redrawing is what starved the song and hardware controls on phones.
 */
export function Meter({ id, muted, tall }: { id: string; muted?: boolean; tall?: boolean }) {
  const clipped = useClipped(id);
  const ladder = useRef<HTMLDivElement>(null);
  const live = useRef({ muted: !!muted, clipped });
  live.current = { muted: !!muted, clipped };
  const paint = useRef<() => void>(() => undefined);
  useEffect(() => {
    let hold = 0;
    let shown: string[] = [];
    const draw = () => {
      const cells = ladder.current?.children;
      if (!cells) return;
      const level = live.current.muted ? 0 : meterLevel(id);
      if (level > hold) hold = level;
      const lit = Math.round(level * METER_SEGS);
      const holdSeg = Math.round(hold * METER_SEGS) - 1;
      for (let i = 0; i < METER_SEGS; i++) {
        const seg = METER_SEGMENTS[i];
        const cell = cells[i] as HTMLElement | undefined;
        if (!seg || !cell) continue;
        const on = i < lit;
        const isHold = i === holdSeg;
        const colour =
          on || isHold
            ? live.current.clipped && i >= METER_SEGS - 2
              ? LEVEL_RED
              : seg.on
            : seg.off;
        const key = `${colour}|${isHold && !on ? 1 : 0}`;
        if (shown[i] === key) continue;
        shown[i] = key;
        cell.style.background = colour;
        cell.style.opacity = isHold && !on ? "0.7" : "";
      }
    };
    paint.current = draw;
    draw();
    const stopLevel = subscribeMeterLevel(id, draw);
    const stopClock = subscribeMeterClock(() => {
      if (hold <= 0) return;
      hold = Math.max(0, hold - 0.0125);
      draw();
    });
    return () => {
      stopLevel();
      stopClock();
      shown = [];
    };
  }, [id]);
  useEffect(() => paint.current(), [muted, clipped]);
  return (
    <div className={cn("flex items-stretch gap-0.5", tall ? "h-full min-h-0" : "h-44")}>
      <div className="relative w-5 shrink-0" aria-hidden>
        {METER_DB_TICKS.map((db) => (
          <div
            key={db}
            className="absolute right-0 flex items-center gap-px"
            style={{ top: `calc(${(1 - dbToFrac(db)) * 100}% - ${(1 - dbToFrac(db)) * 7}px)` }}
          >
            <span className="font-mono text-[6px] leading-none text-muted-foreground/80">{db}</span>
            <span className="inline-block h-px w-1 bg-muted-foreground/60" />
          </div>
        ))}
      </div>
      <div
        ref={ladder}
        className="flex w-4 flex-col-reverse gap-px rounded-[3px] border border-black/60 bg-black/60 p-[3px] shadow-inner"
      >
        {METER_SEGMENTS.map((_, i) => (
          <div key={i} className="flex-1 rounded-[1px] bg-surface-2/70" />
        ))}
      </div>
    </div>
  );
}

/** Follows heard automation; the shared slider retains priority for the hand during a drag. */
export function LiveFader({
  liveId,
  volume,
  ...props
}: { liveId: string; volume: number } & Omit<ComponentProps<typeof Slider>, "value">) {
  const manual = useLiveMix(liveId, "volume", volume);
  const motor = useMotorFader(liveId);
  const shown = shownFaderValue(liveId, manual, motor);
  return (
    <Slider
      {...props}
      aria-valuetext={shown === 0 ? "Silent" : `${toDb(shown).toFixed(1)} decibels`}
      data-motorized={motor !== undefined ? "true" : "false"}
      value={[faderPosition(shown)]}
    />
  );
}

/** Isolated level readout follows the same playback position as the fader cap. */
export function LiveFaderDb({
  liveId,
  volume,
  silenced = false,
}: {
  liveId: string;
  volume: number;
  silenced?: boolean;
}) {
  const manual = useLiveMix(liveId, "volume", volume);
  const motor = useMotorFader(liveId);
  const shown = silenced ? 0 : shownFaderValue(liveId, manual, motor);
  return <SteadyText text={shown === 0 ? "−∞" : toDb(shown).toFixed(1)} minCh={5} />;
}

/** A pan knob that follows a hardware controller at once, ahead of the studio's own redraw. */
export function LivePan({
  liveId,
  value,
  ...props
}: { liveId: string } & ComponentProps<typeof Knob>) {
  return <Knob {...props} value={useLiveMix(liveId, "pan", value)} />;
}

/** Pre-fader GAIN trim at the top of every channel strip — real input gain into the channel. */
export function ChannelGain({ t, narrow }: { t: Track; narrow?: boolean }) {
  const { updateTrack } = useStudioFields(["updateTrack"]);
  // Follows a hardware gain knob at once, ahead of the studio's own redraw.
  const liveGain = useLiveMix(t.id, "gain", t.gain ?? 1);
  return (
    <div
      className="mx-header-gain flex shrink-0 items-center justify-center"
      onClick={(e) => e.stopPropagation()}
      title={`Input gain ${trimText(t.gain)} (−24 to +24 dB) — before the fader and effects · double-click for 0 dB`}
    >
      <Knob
        label={`${t.name} gain`}
        value={trimDb(liveGain)}
        min={TRIM_MIN_DB}
        max={TRIM_MAX_DB}
        step={0.5}
        defaultValue={0}
        format={trimKnobText}
        size={narrow ? 26 : 30}
        onChange={(db) => updateTrack(t.id, { gain: trimGain(db) })}
        midiTarget={{ id: t.id, param: "gain" }}
      />
    </div>
  );
}

/** Clip LED — lights red when the channel has peaked; click to reset. */
export function ClipLed({ id, compact }: { id: string; compact?: boolean }) {
  const clipped = useClipped(id);
  return (
    <button
      type="button"
      title={
        clipped
          ? "Clipping — click to reset the clip light and peak hold"
          : "No clipping — click to reset the peak hold"
      }
      onClick={(e) => {
        e.stopPropagation();
        clearClip(id);
      }}
      className={cn(
        "rounded-[2px] font-mono text-[8px] font-bold uppercase tracking-wider transition-colors",
        compact ? "px-1 leading-[13px]" : "px-1.5 py-[1px]",
        clipped ? "animate-pulse bg-red-500 text-black" : "bg-black/40 text-muted-foreground",
      )}
    >
      CLIP
    </button>
  );
}

/* ---- Console section geometry: every column shares these row heights ---- */
export const ROW = {
  head: "mx-row-head h-7",
  gain: "mx-row-gain h-[52px]",
  scope: "mx-row-scope h-[48px]",
  eq: "mx-row-eq h-[74px]",
  devices: "mx-row-inserts h-[92px]",
  sends: "mx-row-sends h-7",
  sendBars: "mx-row-send-bars h-[26px]",
  io: "mx-row-routing h-[52px]",
  pan: "mx-row-pan h-[38px]",
  fader: "mx-row-fader h-[300px]",
  readout: "mx-row-readout h-5",
  buttons: "mx-row-buttons h-[68px]",
  name: "mx-row-name h-12",
  icon: "mx-row-icon h-9",
} as const;

/** Console desk finishes the user can pick between. */
export type ConsoleStyleId =
  "studiopro" | "ssl" | "neve" | "api" | "live" | "vintage" | "neon" | "solid";
export type ConsoleStyle = {
  id: ConsoleStyleId;
  name: string;
  desc: string;
  /** panel gradient stops */
  a: string;
  b: string;
  c: string;
  /** needle / trim accent */
  accent: string;
  screws: boolean;
};

export const CONSOLE_STYLES: ConsoleStyle[] = [
  {
    id: "studiopro",
    name: "Studio Pro",
    desc: "Flat grey desk with track-colored channels",
    a: "var(--mixer-desk)",
    b: "var(--mixer-desk)",
    c: "var(--mixer-desk)",
    accent: "oklch(0.768 0.146 68)",
    screws: false,
  },
  {
    id: "ssl",
    name: "SL 9000 Grey",
    desc: "Classic large-format grey metal desk",
    a: "oklch(0.36 0.008 260)",
    b: "oklch(0.30 0.008 260)",
    c: "oklch(0.22 0.008 260)",
    accent: "oklch(0.75 0.19 30)",
    screws: true,
  },
  {
    id: "neve",
    name: "Neve 88 Navy",
    desc: "Deep blue British desk, red trim",
    a: "oklch(0.34 0.05 255)",
    b: "oklch(0.27 0.05 255)",
    c: "oklch(0.18 0.045 255)",
    accent: "oklch(0.68 0.21 25)",
    screws: true,
  },
  {
    id: "api",
    name: "API Black",
    desc: "Blacked-out US desk, amber lamps",
    a: "oklch(0.26 0.006 60)",
    b: "oklch(0.20 0.006 60)",
    c: "oklch(0.13 0.006 60)",
    accent: "oklch(0.82 0.17 75)",
    screws: true,
  },
  {
    id: "live",
    name: "Live Flat",
    desc: "Modern flat software mixer, no hardware trim",
    a: "oklch(0.28 0.004 260)",
    b: "oklch(0.25 0.004 260)",
    c: "oklch(0.23 0.004 260)",
    accent: "oklch(0.80 0.16 195)",
    screws: false,
  },
  {
    id: "vintage",
    name: "Vintage Tape",
    desc: "Warm cream and walnut studio desk",
    a: "oklch(0.42 0.045 75)",
    b: "oklch(0.34 0.045 70)",
    c: "oklch(0.24 0.04 60)",
    accent: "oklch(0.84 0.14 85)",
    screws: true,
  },
  {
    id: "neon",
    name: "Detroit Neon",
    desc: "Blacked glass with cyan edge light",
    a: "oklch(0.22 0.02 200)",
    b: "oklch(0.17 0.02 200)",
    c: "oklch(0.12 0.02 200)",
    accent: "oklch(0.82 0.17 185)",
    screws: false,
  },
  {
    id: "solid",
    name: "Solid Colour",
    desc: "One flat colour you pick — no gradient",
    a: "#232428",
    b: "#232428",
    c: "#232428",
    accent: "oklch(0.82 0.17 185)",
    screws: false,
  },
];

/** Preset swatches for the Solid Colour desk. */
export const SOLID_PRESETS: { name: string; hex: string }[] = [
  { name: "Charcoal", hex: "#1a1b1e" },
  { name: "Graphite", hex: "#2b2d31" },
  { name: "Studio Grey", hex: "#4a4d52" },
  { name: "Midnight Navy", hex: "#1b2432" },
  { name: "Deep Teal", hex: "#15282a" },
  { name: "Detroit Magenta", hex: "#2c1626" },
  { name: "Electric Violet", hex: "#221b33" },
  { name: "Warm Walnut", hex: "#2a211a" },
];

/** Dark ink for anything sitting on the desk accent (accents are always light). */
export function accentInk(accent: string) {
  const m = /^oklch\(([\d.]+)\s+([\d.]+)\s+([\d.-]+)\)/.exec(accent);
  if (!m) return "#1a1b1e";
  return `oklch(0.24 ${Math.min(0.05, Number(m[2]) * 0.3)} ${m[3]})`;
}

/** Panel background, driven by the picked desk (vars set on the console root). */
export const PANEL =
  "linear-gradient(180deg, var(--mx-a, oklch(0.36 0.008 260)), var(--mx-b, oklch(0.30 0.008 260)) 45%, var(--mx-c, oklch(0.22 0.008 260)))";

/** Console screw head. */
export function Screw({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "mx-screw pointer-events-none inline-block size-[7px] shrink-0 rounded-full border border-black/70 [display:var(--mx-screw-display,inline-block)]",
        "bg-[radial-gradient(circle_at_35%_30%,rgba(255,255,255,0.55),rgba(0,0,0,0.65))]",
        className,
      )}
    />
  );
}

/** Chunky console fader thumb overrides for the shadcn slider (cap face + centre line live in styles.css). */
export const FADER_CAP =
  "mx-fader [&_[role=slider]]:h-6 [&_[role=slider]]:w-9 [&_[role=slider]]:rounded-[3px]";

function SectionLabel({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "flex items-center justify-end border-b border-border/60 pr-2 font-mono text-[8px] uppercase tracking-widest text-muted-foreground",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Left-hand label rail, mirrors the strip row heights. */
export function LabelRail() {
  const { tracks, selectedId, select, setPanel } = useStudioFields([
    "tracks",
    "selectedId",
    "select",
    "setPanel",
  ]);
  return (
    <aside
      className="mx-channel-list sticky left-0 z-10 flex shrink-0 flex-col border-r border-border"
      aria-label="Mixer channel list"
    >
      <div className="border-b border-border px-2 py-2 text-[10px] font-semibold">Channels</div>
      {tracks.map((track, index) => (
        <Button
          key={track.id}
          variant="ghost"
          aria-pressed={track.id === selectedId}
          aria-label={`Open ${track.name}`}
          className="mx-channel-list-item h-7 w-full min-w-0 justify-start gap-2 rounded-none px-2 text-[10px]"
          onClick={() => {
            select(track.id);
            setPanel(editorPanelFor(track) ?? "mixer");
          }}
          title={`Open ${track.name}`}
        >
          <span className="w-4 shrink-0 font-mono text-muted-foreground">{index + 1}</span>
          <span
            className="mx-channel-swatch"
            style={{ "--mixer-channel-color": track.color } as CSSProperties}
          />
          <span className="truncate">{track.name}</span>
        </Button>
      ))}
    </aside>
  );
}

/** Instrument drawing shown on a channel's name plate. */
export function KindIcon({ t, className }: { t: Track; className?: string }) {
  return <TrackIcon track={t} className={className} tinted={false} />;
}

/** Colour + icon picker so every channel can be restyled from the console. */
export function ColorDot({ t }: { t: Track }) {
  return (
    <TrackStylePicker track={t}>
      <button
        onClick={(e) => e.stopPropagation()}
        title="Channel colour and icon"
        aria-label="Channel colour and icon"
        className="size-3.5 shrink-0 rounded-full border border-black/40"
        style={{ background: t.color }}
      />
    </TrackStylePicker>
  );
}
