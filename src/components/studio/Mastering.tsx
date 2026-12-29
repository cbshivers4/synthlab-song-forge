import { SkinControls, skinBackground, useImageDrop } from "@/components/studio/SkinControls";
import { encodeInBackground } from "@/lib/synclab/audio-encode";
import { useSkin } from "@/lib/synclab/skins";
import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Gauge, Play, Share2, Square, Upload, X } from "lucide-react";
import { MasterDevices } from "@/components/studio/mastering/MasterDevices";
import "./mastering/mastering-gold.css";
import { ListenRooms } from "@/components/studio/mastering/ListenRooms";
import { Button } from "@/components/ui/button";
import { Knob } from "@/components/studio/Knob";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useStudio } from "@/lib/synclab/store";
import { useApp } from "@/lib/synclab/app-state";
import { getEngine } from "@/lib/synclab/audio-engine";
import {
  canShareFile,
  downloadBlob,
  encodeMp3,
  encodeWav,
  shareFile,
  type Capture,
} from "@/lib/synclab/bounce";
import { usePlan } from "@/lib/synclab/plan";
import { retainMediaInBackground } from "@/lib/synclab/media-library";
import {
  MASTER_IMPORT_ACCEPT,
  decodeSongForMastering,
  masterImportName,
} from "@/lib/synclab/master-import";
import {
  MASTER_DEFAULTS,
  MASTER_PRESETS,
  master,
  measure,
  type LoudnessReport,
  type MasterResult,
  type MasterSettings,
} from "@/lib/synclab/mastering";

type Phase = "idle" | "capturing" | "opening" | "working" | "ready";

const KNOBS: {
  key: keyof MasterSettings;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  hint: string;
}[] = [
  {
    key: "targetLufs",
    label: "Loudness",
    min: -24,
    max: -5,
    step: 0.5,
    unit: "LUFS",
    hint: "How loud the finished track sits",
  },
  {
    key: "ceilingDb",
    label: "Ceiling",
    min: -3,
    max: -0.1,
    step: 0.1,
    unit: "dBTP",
    hint: "Highest peak allowed — keeps it from distorting",
  },
  {
    key: "bass",
    label: "Bass",
    min: -6,
    max: 6,
    step: 0.25,
    unit: "dB",
    hint: "Low end weight at 90 Hz",
  },
  {
    key: "air",
    label: "Air",
    min: -6,
    max: 6,
    step: 0.25,
    unit: "dB",
    hint: "Top end sparkle at 6 kHz",
  },
  {
    key: "width",
    label: "Width",
    min: 0,
    max: 2,
    step: 0.05,
    unit: "x",
    hint: "Stereo spread — 1 leaves it as mixed",
  },
  {
    key: "glue",
    label: "Glue",
    min: 0,
    max: 1,
    step: 0.05,
    unit: "",
    hint: "Holds the mix together",
  },
  {
    key: "drive",
    label: "Drive",
    min: 0,
    max: 1,
    step: 0.05,
    unit: "",
    hint: "Warmth and saturation",
  },
  {
    key: "monoBass",
    label: "Mono bass",
    min: 0,
    max: 250,
    step: 5,
    unit: "Hz",
    hint: "Keeps deep bass centred",
  },
];

const fmt = (v: number, unit: string) =>
  `${v > 0 && unit === "dB" ? "+" : ""}${v.toFixed(unit === "Hz" ? 0 : 2)}${unit ? ` ${unit}` : ""}`;

function Meter({
  label,
  value,
  unit,
  good,
}: {
  label: string;
  value: number;
  unit: string;
  good?: boolean | undefined;
}) {
  return (
    <div className="rounded-sm border border-border bg-surface-2 px-2 py-1.5">
      <div className="label-xs">{label}</div>
      <div
        className={cn(
          "font-mono text-sm",
          good === false ? "text-destructive" : good ? "text-primary" : "text-foreground",
        )}
      >
        {Number.isFinite(value) ? value.toFixed(1) : "—"}
        <span className="ml-1 text-[9px] text-muted-foreground">{unit}</span>
      </div>
    </div>
  );
}

/**
 * Mastering panel — bounces the song through the mixer, measures real loudness
 * (BS.1770) and renders a mastered version you can compare and download.
 */
export function Mastering() {
  const skin = useSkin("mastering");
  const skinDrop = useImageDrop("mastering");
  const skinned = !!(skin.image || skin.color);
  const { transport, stop, setTransport } = useStudio();
  const { project } = useApp();
  const [settings, setSettings] = useState<MasterSettings>(MASTER_DEFAULTS);
  const [presetId, setPresetId] = useState("streaming");
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [capture, setCapture] = useState<Capture | null>(null);
  const [before, setBefore] = useState<LoudnessReport | null>(null);
  const [result, setResult] = useState<MasterResult | null>(null);
  const timer = useRef<number | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  /** Invalidates decoding/mastering work when its song is replaced or removed. */
  const work = useRef(0);
  /** Name of a song brought in from the device; null while mastering the SYNCLAB song. */
  const [imported, setImported] = useState<string | null>(null);

  const safeName = imported
    ? masterImportName(imported)
    : (project?.name ?? "synclab-master").replace(/[^\w\-. ]+/g, "").trim() || "synclab-master";
  const barSeconds = (60 / transport.bpm) * (transport.beatsPerBar ?? 4);
  const bars = Math.max(1, transport.bars ?? 8);
  const total = bars * barSeconds + 0.6;

  useEffect(
    () => () => {
      work.current += 1;
      if (timer.current) window.clearInterval(timer.current);
    },
    [],
  );

  const set = (k: keyof MasterSettings, v: number | boolean) => {
    setSettings((s) => ({ ...s, [k]: v }));
    setPresetId("custom");
  };

  const runMaster = async (cap: Capture, s = settings) => {
    const token = ++work.current;
    setPhase("working");
    setProgress(0);
    try {
      const out = await master(cap, s, (_stage, pct) => {
        if (work.current === token) setProgress(pct);
      });
      if (work.current !== token) return;
      setResult(out);
      setBefore(out.before);
      setPhase("ready");
      toast.success("Master finished", {
        description: `${out.after.lufs.toFixed(1)} LUFS, peaks at ${out.after.truePeakDb.toFixed(1)} dB.`,
      });
    } catch (err) {
      if (work.current !== token) return;
      setPhase("ready");
      toast.error("The master could not be finished", {
        description: err instanceof Error ? err.message : "Try a shorter section of the song.",
      });
    }
  };

  const finishCapture = async (cap: Capture | null) => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    stop();
    if (!cap || cap.left.length < 4096) {
      setPhase("idle");
      toast("Nothing was captured", {
        description: "Make sure the song actually plays, then press Bounce again.",
      });
      return;
    }
    setCapture(cap);
    setBefore(await measure(cap));
    await runMaster(cap);
  };

  /** Masters a finished song from this device instead of the open SYNCLAB song. */
  const importSong = async (file: File | undefined) => {
    if (!file) return;
    const previous = { imported, capture, before, result };
    const token = ++work.current;
    stop();
    setPhase("opening");
    setImported(file.name);
    setCapture(null);
    setBefore(null);
    setResult(null);
    setProgress(0);
    try {
      const cap = await decodeSongForMastering(file);
      if (work.current !== token) return;
      retainMediaInBackground(file, file.name);
      setCapture(cap);
      const measured = await measure(cap);
      if (work.current !== token) return;
      setBefore(measured);
      await runMaster(cap);
    } catch (err) {
      if (work.current !== token) return;
      setImported(previous.imported);
      setCapture(previous.capture);
      setBefore(previous.before);
      setResult(previous.result);
      setPhase(previous.capture ? "ready" : "idle");
      toast.error("That song could not be imported", {
        description: err instanceof Error ? err.message : "Try a different audio file.",
      });
    }
  };

  const clearImport = () => {
    work.current += 1;
    setImported(null);
    setCapture(null);
    setBefore(null);
    setResult(null);
    setProgress(0);
    setPhase("idle");
    toast.success("Imported song removed", {
      description: "Mastering is back to your SYNCLAB song. Your original file was not changed.",
    });
  };

  const bounce = () => {
    if (!requireMastering("Mastering")) return;
    work.current += 1;
    setImported(null);
    setResult(null);
    setElapsed(0);
    const engine = getEngine();
    stop();
    engine.startCapture();
    setPhase("capturing");
    setTransport({ playing: true, paused: false, step: 0 });
    const started = performance.now();
    timer.current = window.setInterval(() => {
      const t = (performance.now() - started) / 1000;
      setElapsed(t);
      if (t >= total) void finishCapture(engine.stopCapture());
    }, 100);
  };

  const { requireMastering } = usePlan();

  const save = async (format: "wav" | "mp3") => {
    if (!result) return;
    if (!requireMastering("Mastering")) return;
    try {
      // MP3 encodes in the background so a long master never freezes the page.
      const blob =
        format === "wav"
          ? encodeWav(result.audio)
          : await encodeInBackground(result.audio, "mp3", 320);
      downloadBlob(blob, `${safeName}-master.${format}`);
    } catch (e) {
      toast.error("Couldn't save the master", { description: (e as Error).message });
    }
  };

  // Phones and tablets expose a share sheet; desktops usually don't. Probe once
  // per master with a tiny file instead of encoding the whole MP3 up front.
  const canShare = useMemo(() => {
    if (!result) return false;
    const probe = new File([new Uint8Array(16)], "master.mp3", { type: "audio/mpeg" });
    return canShareFile(probe);
  }, [result]);

  const share = async () => {
    if (!result) return;
    if (!requireMastering("Mastering")) return;
    const file = new File([encodeMp3(result.audio, 320)], `${safeName}-master.mp3`, {
      type: "audio/mpeg",
    });
    try {
      await shareFile(file, safeName);
    } catch {
      toast("Sharing was cancelled");
    }
  };

  const busy = phase === "capturing" || phase === "working" || phase === "opening";

  return (
    <div
      className={`tool-controls-readable mastering-gold space-y-4${skinned ? " studio-wallpaper rounded-md p-3" : ""}`}
      data-skin-panel="mastering"
      style={skinBackground(skin)}
      {...skinDrop}
    >
      <SkinControls skinKey="mastering" image />
      <div className="master-gold-plate master-gold-header flex flex-wrap items-center gap-2 rounded-sm border border-border bg-surface-2/60 p-2">
        <Gauge className="size-4 text-primary" />
        <span className="font-display text-[11px] font-semibold tracking-[0.2em]">MASTERING</span>
        <span className="label-xs">real loudness measurement · true-peak limiting</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {phase === "capturing" && (
            <Button
              size="sm"
              variant="destructive"
              className="h-8 gap-1.5"
              onClick={() => void finishCapture(getEngine().stopCapture())}
            >
              <Square className="size-3.5" /> Stop
            </Button>
          )}
          <input
            ref={fileInput}
            type="file"
            accept={MASTER_IMPORT_ACCEPT}
            className="hidden"
            aria-label="Song file to master"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              void importSong(file);
            }}
          />
          <Button
            size="sm"
            variant="outline"
            className="master-import-button h-8 gap-1.5 font-mono text-xs font-bold"
            disabled={busy}
            title="Master a finished song from your computer or phone"
            onClick={() => {
              if (requireMastering("Mastering")) fileInput.current?.click();
            }}
          >
            <Upload className="size-3.5" />
            {phase === "opening" ? "Opening…" : "Import a song"}
          </Button>
          <Button
            size="sm"
            variant="destructive"
            className="master-remove-button h-8 shrink-0 gap-1.5 text-xs font-bold"
            disabled={!imported}
            title={
              imported
                ? "Remove this song from Mastering without changing the original file"
                : "Import a song first — there is no imported song to remove"
            }
            onClick={clearImport}
          >
            <X className="size-3.5" /> Remove song
          </Button>
          <Button
            size="sm"
            className="h-8 gap-1.5 font-mono text-[10px] uppercase tracking-widest"
            disabled={busy}
            onClick={bounce}
          >
            <Play className="size-3.5" />
            {phase === "capturing"
              ? `Bouncing ${elapsed.toFixed(0)}s`
              : phase === "working"
                ? `Mastering ${(progress * 100) | 0}%`
                : "Bounce & master"}
          </Button>
        </div>
      </div>

      {imported && (
        <div
          className="master-gold-preset flex flex-wrap items-center gap-2 rounded-sm border px-2 py-1.5"
          data-testid="master-imported-song"
        >
          <span className="label-xs shrink-0">Imported song</span>
          <span className="min-w-0 flex-1 truncate font-mono text-[11px]">{imported}</span>
        </div>
      )}

      <div>
        <div className="label-xs mb-1">Style</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MASTER_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              title={p.note}
              onClick={() => {
                setPresetId(p.id);
                setSettings(p.settings);
                if (capture) void runMaster(capture, p.settings);
              }}
              aria-pressed={presetId === p.id}
              className={cn(
                "master-gold-preset rounded-sm border px-2 py-2 text-left",
                presetId === p.id ? "border-primary bg-primary/15" : "border-border bg-surface-2",
              )}
            >
              <div className="font-mono text-[10px] uppercase tracking-widest">{p.name}</div>
              <div className="mt-0.5 text-[9px] leading-tight text-muted-foreground">{p.note}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <div className="master-gold-plate mastering-knobs flex flex-wrap justify-center gap-x-4 gap-y-3 rounded-md border border-border bg-surface-2/50 p-3">
          {KNOBS.map((k) => (
            <div key={k.key} title={k.hint}>
              <Knob
                label={k.label}
                value={settings[k.key] as number}
                min={k.min}
                max={k.max}
                step={k.step}
                size={60}
                className="w-20"
                defaultValue={k.unit === "dB" ? 0 : k.key === "width" ? 1 : undefined}
                format={(v) => fmt(v, k.unit)}
                onChange={(v) => set(k.key, v)}
                onCommit={() => capture && void runMaster(capture)}
              />
            </div>
          ))}
        </div>
        <div className="master-gold-plate flex items-center justify-between rounded-sm border border-border bg-surface-2/50 p-2">
          <div>
            <div className="label-xs">Dither</div>
            <div className="text-[9px] text-muted-foreground">
              Smooths the very quietest detail for CD-style files
            </div>
          </div>
          <Switch
            checked={settings.dither}
            onCheckedChange={(v) => {
              set("dither", v);
              if (capture) void runMaster(capture, { ...settings, dither: v });
            }}
          />
        </div>
      </div>

      <MasterDevices
        settings={settings}
        set={set}
        commit={(next) => capture && void runMaster(capture, next ?? settings)}
        reductionDb={result?.reductionDb}
      />

      {(before || result) && (
        <div className="space-y-2">
          <div className="label-xs">Measured</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Meter label="Before · loudness" value={before?.lufs ?? NaN} unit="LUFS" />
            <Meter label="Before · peak" value={before?.truePeakDb ?? NaN} unit="dBTP" />
            <Meter
              label="After · loudness"
              value={result?.after.lufs ?? NaN}
              unit="LUFS"
              good={result ? Math.abs(result.after.lufs - settings.targetLufs) < 1 : undefined}
            />
            <Meter
              label="After · peak"
              value={result?.after.truePeakDb ?? NaN}
              unit="dBTP"
              good={result ? result.after.truePeakDb <= settings.ceilingDb + 0.2 : undefined}
            />
            <Meter
              label="Dynamics (LRA)"
              value={result?.after.lra ?? before?.lra ?? NaN}
              unit="LU"
            />
            <Meter
              label="Headroom (PLR)"
              value={result?.after.plr ?? before?.plr ?? NaN}
              unit="dB"
            />
            <Meter label="Gain applied" value={result?.matchDb ?? NaN} unit="dB" />
            <Meter
              label="Length"
              value={capture ? capture.left.length / capture.sampleRate : NaN}
              unit="sec"
            />
          </div>
        </div>
      )}

      {result && (
        <div className="flex flex-wrap items-center gap-2 rounded-sm border border-border bg-surface-2/60 p-2">
          <span className="label-xs">Mastered file</span>
          <Button
            size="sm"
            variant="outline"
            className="ml-auto h-8 gap-1.5"
            onClick={() => save("wav")}
          >
            <Download className="size-3.5" /> WAV
          </Button>
          <Button size="sm" variant="outline" className="h-8 gap-1.5" onClick={() => save("mp3")}>
            <Download className="size-3.5" /> MP3
          </Button>
          {canShare && (
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1.5"
              onClick={() => void share()}
            >
              <Share2 className="size-3.5" /> Share
            </Button>
          )}
        </div>
      )}

      <ListenRooms original={capture} mastered={result?.audio ?? null} />

      <p className="text-[10px] leading-relaxed text-muted-foreground">
        This is real measuring and processing done on your device — loudness is read the same way
        streaming services read it, and the ceiling is held by a true-peak limiter. It shapes and
        levels a finished mix; it cannot repair a mix that needs fixing at the channels first.
      </p>
    </div>
  );
}
