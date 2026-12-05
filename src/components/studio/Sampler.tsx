import { isPadSamplerTrack as isPadTrack, isVideoSamplerTrack } from "@/lib/synclab/track-editor";
/** Pad and Video Sampler channels have their own editors, so the Sampler never takes them over. */
const isPadSamplerTrack = (t: Track) => isPadTrack(t) || isVideoSamplerTrack(t);
import { SamplerModelPicker } from "./SamplerModelPicker";
import { WaveformZoom, waveformFraction, useWaveformDetail } from "./WaveformZoom";
import { SampleExportButtons } from "./SampleExportButtons";
import { HardwareBypass } from "./HardwareBypass";
import { captureFromUrl } from "@/lib/synclab/sample-export";
import { centerOneSided } from "@/lib/synclab/one-sided-audio";
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  AudioLines,
  Circle,
  Piano,
  Play,
  RotateCcw,
  Scissors,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { LiveWave } from "./LiveWave";
import { SampleSourcePicker } from "./SampleSourcePicker";
import { openInOwnTab } from "@/lib/synclab/mic";
import {
  deviceSystemSupport,
  openSampleSource,
  recordStream,
  recordingExt,
  SOURCE_LABEL,
  useSampleSource,
  type SampleSource,
} from "@/lib/synclab/sample-sources";
import { Keyboard } from "./Keyboard";
import { MultiPitchModeSwitch, MultiPitchPads } from "./MultiPitchPads";
import {
  MULTI_PITCH_PADS,
  normalizeMultiPitch,
  padPitches,
  type MultiPitchSettings,
} from "@/lib/synclab/multi-pitch";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useStudio } from "@/lib/synclab/store";
import type { Track } from "@/lib/synclab/types";
import { toast } from "sonner";
import { getEngine } from "@/lib/synclab/audio-engine";
import { encodeMp3, encodeWav } from "@/lib/synclab/bounce";
import { uid } from "@/lib/synclab/presets";
import { wsolaStretch } from "@/lib/synclab/stretch";
import { WaveformView } from "@/components/studio/WaveformView";
import { MidiLearnButton } from "./MidiLearn";
import { Knob } from "./Knob";
import { MidiPadLearnBar, useMidiPads } from "./MidiPadLearn";
import { SkinControls, skinBackground, useImageDrop } from "@/components/studio/SkinControls";
import { useSkin } from "@/lib/synclab/skins";
import { getPadBank, setPadBank, type SavedPad } from "@/lib/synclab/pad-session";
import { detectSampleChops } from "@/lib/synclab/sample-chops";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { decodeAudioFile } from "@/lib/synclab/aiff-decode";
import { NoteRepeatBar } from "./NoteRepeatBar";
import { SoundLibraryPicker } from "./SoundLibraryPicker";
import { librarySoundFile, type LibrarySound } from "@/lib/synclab/sample-library";
import {
  DEFAULT_NOTE_REPEAT,
  DEFAULT_PAD_SOUND,
  PAD_SOUND_RANGES,
  createNoteRepeater,
  type ChopSound,
  type NoteRepeatSettings,
} from "@/lib/synclab/mpc-pad";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const noteName = (m: number) => `${NOTE_NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
const AUDIO_RE = /\.(mp3|wav|wave|aif|aiff|m4a|aac|ogg|flac|webm|mp4|mov)$/i;
/** every chop gets its own colour so a sliced sample reads at a glance */
const chopColor = (i: number) => `hsl(${(187 + i * 27) % 360} 85% 56%)`;

function Row({
  label,
  value,
  children,
  midiId,
  midiParam,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
  midiId?: string;
  midiParam?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between">
        <span className="label-xs">{label}</span>
        <span className="font-mono text-[10px] text-primary">{value}</span>
        {midiId && midiParam && (
          <MidiLearnButton id={midiId} param={`sampler:${midiParam}`} label={`Sampler ${label}`} />
        )}
      </div>
      {children}
    </div>
  );
}

/** Sampler sound knob: drag, scroll or arrow keys; double-click resets; MIDI-learnable like the old rows. */
function SK({
  label,
  aria,
  mt,
  v,
  min,
  max,
  step,
  def,
  fmt,
  set,
  disabled,
}: {
  label: string;
  aria: string;
  mt?: { id: string; param: string };
  v: number;
  min: number;
  max: number;
  step: number;
  def: number;
  fmt: (v: number) => string;
  set: (v: number) => void;
  disabled?: boolean;
}) {
  return (
    <div
      className={disabled ? "pointer-events-none opacity-40" : undefined}
      aria-disabled={disabled || undefined}
    >
      <Knob
        label={label}
        ariaLabel={aria}
        size={46}
        value={v}
        min={min}
        max={max}
        step={step}
        defaultValue={def}
        format={fmt}
        onChange={set}
        midiTarget={mt}
      />
    </div>
  );
}

/** Waveform with draggable trim handles and chop markers. */
function Waveform({
  track,
  onSlice,
  drawSlice = false,
}: {
  track: Track;
  onSlice: (i: number) => void;
  drawSlice?: boolean;
}) {
  const { updateSampler } = useStudio();
  const s = track.sampler;
  const ref = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<"start" | "end" | number | null>(null);
  const peaks = useWaveformDetail(s?.url ?? "", s?.peaks ?? []);
  if (!s) return null;
  const chops = s.slices ?? [];

  const fracAt = (clientX: number, clientY: number) => {
    const boxEl = ref.current;
    if (!boxEl) return 0;
    return waveformFraction(boxEl, clientX, clientY);
  };

  const move = (e: ReactPointerEvent) => {
    if (drag === null) return;
    const f = fracAt(e.clientX, e.clientY);
    if (drag === "start") updateSampler(track.id, { start: Math.min(f, s.end - 0.002) });
    else if (drag === "end") updateSampler(track.id, { end: Math.max(f, s.start + 0.002) });
    else {
      const next = chops.slice();
      next[drag] = Math.min(Math.max(f, s.start), s.end);
      updateSampler(track.id, { slices: next.slice().sort((a, b) => a - b) });
    }
  };

  return (
    <WaveformZoom duration={s.duration} label="Sample">
      <div
        ref={ref}
        className={`relative h-32 min-h-32 w-full overflow-hidden rounded border border-border bg-surface-2 sm:h-20 sm:min-h-20 ${drawSlice ? "touch-none" : "touch-pan-y"}`}
        aria-label="Sample chop waveform"
        onPointerDown={(e) => {
          if (!drawSlice || (e.target as HTMLElement).closest('[role="slider"]')) return;
          const at = Math.min(s.end - 0.002, Math.max(s.start, fracAt(e.clientX, e.clientY)));
          if (chops.some((c) => Math.abs(c - at) < 0.002)) return;
          updateSampler(track.id, {
            slices: Array.from(new Set([s.start, ...chops, at])).sort((a, b) => a - b),
          });
        }}
        onPointerMove={move}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
      >
        <div className="pointer-events-none absolute inset-0">
          <WaveformView peaks={peaks} color="var(--display-wave)" label={`${s.name} waveform`} />
        </div>

        <div
          className="absolute inset-y-0 left-0 bg-background/70"
          style={{ width: `${s.start * 100}%` }}
        />
        <div
          className="absolute inset-y-0 right-0 bg-background/70"
          style={{ width: `${(1 - s.end) * 100}%` }}
        />

        {chops.map((c, i) => (
          <div
            key={`chop-${i}`}
            role="slider"
            tabIndex={0}
            aria-label={`Chop ${i + 1}`}
            aria-valuenow={Math.round(c * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag(i);
            }}
            onKeyDown={(e) => {
              const delta = e.key === "ArrowLeft" ? -0.001 : e.key === "ArrowRight" ? 0.001 : 0;
              if (!delta) return;
              e.preventDefault();
              updateSampler(track.id, {
                slices: chops
                  .map((value, index) =>
                    index === i ? Math.min(s.end - 0.002, Math.max(s.start, value + delta)) : value,
                  )
                  .sort((a, b) => a - b),
              });
            }}
            onDoubleClick={() => onSlice(i)}
            className="absolute inset-y-0 z-20 w-3 -translate-x-1/2 cursor-col-resize"
            style={{ left: `${c * 100}%` }}
          >
            <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-destructive" />
            <span className="absolute bottom-1 left-1/2 -translate-x-1/2 rounded-sm bg-destructive px-1 font-mono text-[9px] text-destructive-foreground">
              {i + 1}
            </span>
          </div>
        ))}

        {(["start", "end"] as const).map((h) => (
          <div
            key={h}
            role="slider"
            tabIndex={0}
            aria-label={h === "start" ? "Trim start" : "Trim end"}
            aria-valuenow={Math.round((h === "start" ? s.start : s.end) * 100)}
            aria-valuemin={0}
            aria-valuemax={100}
            onPointerDown={(e) => {
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setDrag(h);
            }}
            onKeyDown={(e) => {
              const d = e.key === "ArrowLeft" ? -0.01 : e.key === "ArrowRight" ? 0.01 : 0;
              if (!d) return;
              e.preventDefault();
              if (h === "start")
                updateSampler(track.id, {
                  start: Math.min(Math.max(0, s.start + d), s.end - 0.002),
                });
              else
                updateSampler(track.id, { end: Math.max(Math.min(1, s.end + d), s.start + 0.002) });
            }}
            className="absolute inset-y-0 z-10 w-3 -translate-x-1/2 cursor-col-resize"
            style={{ left: `${(h === "start" ? s.start : s.end) * 100}%` }}
          >
            <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-primary" />
            <span className="absolute top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-sm bg-primary" />
          </div>
        ))}
      </div>
    </WaveformZoom>
  );
}

/** Note Repeat stays set while the app is open. */
let samplerNoteRepeat: NoteRepeatSettings = DEFAULT_NOTE_REPEAT;

/** MPC per-pad edit for one chop: tune, fine, level and pan on top of the whole sample. */
function ChopEdit({
  index,
  sound,
  onChange,
  onReset,
}: {
  index: number;
  sound: ChopSound;
  onChange: (next: ChopSound) => void;
  onReset: () => void;
}) {
  const knob = (
    field: "pitch" | "fine" | "gain" | "pan",
    label: string,
    min: number,
    max: number,
    step: number,
    def: number,
    fmt: (v: number) => string,
  ) => (
    <SK
      key={field}
      label={label}
      aria={`Chop ${index + 1} ${label.toLowerCase()}`}
      v={sound[field] ?? def}
      min={min}
      max={max}
      step={step}
      def={def}
      fmt={fmt}
      set={(v) => onChange({ [field]: v })}
    />
  );
  return (
    <div
      className="flex flex-wrap items-center gap-x-2 gap-y-2 rounded-md border border-border bg-card/60 p-2"
      role="group"
      aria-label={`Chop ${index + 1} edit`}
    >
      <span className="label-xs w-full sm:w-auto">CHOP {index + 1} EDIT</span>
      {knob("pitch", "TUNE", -24, 24, 1, 0, (v) => `${v > 0 ? "+" : ""}${Math.round(v)} st`)}
      {knob("fine", "FINE", -100, 100, 1, 0, (v) => `${v > 0 ? "+" : ""}${Math.round(v)} ct`)}
      {knob("gain", "LEVEL", 0, 2, 0.01, 1, (v) => `${Math.round(v * 100)}%`)}
      {knob("pan", "PAN", -1, 1, 0.01, 0, (v) =>
        Math.abs(v) < 0.01 ? "C" : `${v < 0 ? "L" : "R"}${Math.round(Math.abs(v) * 100)}`,
      )}
      <div className="flex flex-col gap-1.5">
        <label className="flex items-center justify-between gap-2">
          <span className="label-xs">Reverse</span>
          <Switch
            aria-label={`Chop ${index + 1} reverse`}
            checked={!!sound.reverse}
            onCheckedChange={(reverse) => onChange({ reverse })}
          />
        </label>
        <label className="flex items-center justify-between gap-2">
          <span className="label-xs">Mute</span>
          <Switch
            aria-label={`Chop ${index + 1} mute`}
            checked={!!sound.mute}
            onCheckedChange={(mute) => onChange({ mute })}
          />
        </label>
      </div>
      <Button size="sm" variant="ghost" className="h-8 text-[10px]" onClick={onReset}>
        Reset chop
      </Button>
      <span className="text-[11px] text-muted-foreground">
        Tap a chop pad to edit it. These add to the sample's own tune and level.
      </span>
    </div>
  );
}

export function Sampler() {
  const skin = useSkin("sample");
  const drop = useImageDrop("sample");
  const {
    tracks,
    selected,
    select,
    addTrack,
    addClip,
    loadSample,
    updateSampler,
    clearSample,
    stopSamples,
    previewNote,
    releaseNote,
    setPanel,
  } = useStudio();
  const [over, setOver] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(true);
  /** chop pad currently held down */
  const [held, setHeld] = useState<number | null>(null);
  const [chopBank, setChopBank] = useState(0);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const armReplaceRef = useRef(0);

  const samplerTracks = tracks.filter((t) => t.kind === "sampler");
  const track =
    selected?.kind === "sampler" && !isPadSamplerTrack(selected)
      ? selected
      : (samplerTracks.find((t) => t.sampler && !isPadSamplerTrack(t)) ??
        samplerTracks.find((t) => !isPadSamplerTrack(t)) ??
        (selected?.kind === "sampler"
          ? selected
          : (samplerTracks.find((t) => t.sampler) ?? samplerTracks[0] ?? null)));

  const resample = async (t: Track) => {
    if (!t.sampler) return;
    try {
      const engine = getEngine();
      const cap = await engine.renderSample(t.sampler);
      if (!cap) throw new Error("no sample");
      const name = `${t.name} RESAMPLE`.slice(0, 28);
      const loaded = await engine.loadSampleFile(encodeWav(cap), name);
      const trackId = addTrack("audio", name);
      addClip(trackId, {
        id: uid(),
        name,
        peaks: loaded.peaks,
        duration: loaded.duration,
        url: loaded.url,
        start: 0,
        offset: 0,
        length: loaded.duration,
        gain: 1,
      });
      toast.success("Resampled", {
        description: "A new audio track holds the processed sound. The original is unchanged.",
      });
    } catch {
      toast.error("SYNCLAB couldn't complete this operation.", {
        description: "Load a sample first, then try again.",
      });
    }
  };

  /** Tempo / pitch / mode for the stretch tool; nothing changes until Apply. */
  const [wTempo, setWTempo] = useState<number | null>(null);
  const [wPitch, setWPitch] = useState(0);
  const [wMode, setWMode] = useState<"keep" | "repitch">("keep");
  const [wBusy, setWBusy] = useState(false);
  const [wPlaying, setWPlaying] = useState(false);
  const previewRef = useRef<{ blob: Blob; key: string } | null>(null);
  const warpSourceRef = useRef<AudioBufferSourceNode | null>(null);

  // Leaving the sampler (switching tools) must silence the looping preview.
  useEffect(
    () => () => {
      try {
        warpSourceRef.current?.stop();
      } catch {
        /* already stopped */
      }
      warpSourceRef.current?.disconnect();
      warpSourceRef.current = null;
      previewRef.current = null;
    },
    [],
  );

  /**
   * Loads the sample's audio as soon as the sampler opens, so pads, keys and Preview are ready.
   * Saved cloud samples use 12-hour links; an expired link is renewed instead of playing silently.
   */
  const [sampleIssue, setSampleIssue] = useState<string | null>(null);
  const sampleUrl = track?.sampler?.url ?? "";
  const sampleCloudPath = track?.sampler?.cloudPath;
  const sampleTrackId = track?.id;
  const updateSamplerRef = useRef(updateSampler);
  updateSamplerRef.current = updateSampler;
  useEffect(() => {
    setSampleIssue(null);
    if (!sampleTrackId || (!sampleUrl && !sampleCloudPath)) return;
    let cancelled = false;
    void (async () => {
      const engine = getEngine();
      if (sampleUrl && (await engine.ensureBuffer(sampleUrl))) return;
      if (sampleCloudPath) {
        try {
          const { freshCloudUrl } = await import("@/lib/synclab/cloud");
          const fresh = await freshCloudUrl(sampleCloudPath);
          if (fresh && fresh !== sampleUrl && (await engine.ensureBuffer(fresh))) {
            if (!cancelled) updateSamplerRef.current(sampleTrackId, { url: fresh });
            return;
          }
        } catch {
          /* reported below */
        }
      }
      if (!cancelled)
        setSampleIssue(
          "This sample's audio couldn't be loaded, so it will be silent. This browser may not read its file type — re-import it as WAV or MP3.",
        );
    })();
    return () => {
      cancelled = true;
    };
  }, [sampleTrackId, sampleUrl, sampleCloudPath]);

  const stopPreview = () => {
    try {
      warpSourceRef.current?.stop();
    } catch {
      /* already stopped */
    }
    warpSourceRef.current?.disconnect();
    warpSourceRef.current = null;
    setWPlaying(false);
  };

  const renderWarp = async (t: Track): Promise<Blob | null> => {
    const sm = t.sampler;
    if (!sm) return null;
    const engine = getEngine();
    const from = sm.sampleBpm ?? 120;
    const target = wTempo ?? engine.tempo;
    const ratio = target / from;
    const base = {
      ...sm,
      syncToBpm: false,
      filterType: "off" as const,
      fadeIn: 0,
      fadeOut: 0,
      gain: 1,
    };
    if (wMode === "repitch") {
      const cap = await engine.renderSample({ ...base, pitch: wPitch + 12 * Math.log2(ratio) });
      return cap ? encodeWav(cap) : null;
    }
    const r = Math.pow(2, wPitch / 12);
    const cap = await engine.renderSample({ ...base, pitch: wPitch });
    if (!cap) return null;
    const speed = ratio / r;
    if (Math.abs(speed - 1) < 0.001) return encodeWav(cap);
    return encodeWav({
      left: wsolaStretch(cap.left, speed),
      right: wsolaStretch(cap.right, speed),
      sampleRate: cap.sampleRate,
    });
  };

  const warpKey = (t: Track) =>
    JSON.stringify([
      t.sampler?.url,
      t.sampler?.start,
      t.sampler?.end,
      t.sampler?.reverse,
      t.sampler?.sampleBpm,
      wTempo ?? getEngine().tempo,
      wPitch,
      wMode,
    ]);

  const getWarp = async (t: Track) => {
    const key = warpKey(t);
    if (previewRef.current?.key === key) return previewRef.current;
    const blob = await renderWarp(t);
    if (!blob) return null;
    previewRef.current = { blob, key };
    return previewRef.current;
  };

  const previewWarp = async (t: Track) => {
    if (wPlaying) return stopPreview();
    // Unlock audio in the click itself, before asynchronous rendering.
    const engine = getEngine();
    const ctx = engine.init();
    setWBusy(true);
    try {
      const pv = await getWarp(t);
      if (!pv) throw new Error("none");
      const buffer = await decodeAudioFile(ctx, await pv.blob.arrayBuffer());
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.connect(engine.master ?? ctx.destination);
      warpSourceRef.current = source;
      source.start();
      setWPlaying(true);
    } catch {
      toast.error("SYNCLAB couldn't complete this operation.", {
        description: "Load a sample first, then try again.",
      });
    } finally {
      setWBusy(false);
    }
  };

  const applyWarp = async (t: Track) => {
    setWBusy(true);
    try {
      const pv = await getWarp(t);
      if (!pv) throw new Error("none");
      stopPreview();
      const target = Math.round(wTempo ?? getEngine().tempo);
      await loadSample(
        t.id,
        new File([pv.blob], `${t.name}-${target}bpm.wav`, { type: "audio/wav" }),
      );
      updateSampler(t.id, {
        sampleBpm: target,
        syncToBpm: false,
        start: 0,
        end: 1,
        reverse: false,
        slices: undefined,
      });
      setWPitch(0);
      toast.success(`Applied: ${target} BPM`, {
        description: "The sampler now plays the new version. Your original file is unchanged.",
      });
    } catch {
      toast.error("SYNCLAB couldn't complete this operation.", {
        description: "Load a sample first, then try again.",
      });
    } finally {
      setWBusy(false);
    }
  };

  const take = async (file: File | undefined) => {
    if (!file) return;
    if (
      !file.type.startsWith("audio") &&
      !/^video\/(mp4|quicktime)$/.test(file.type) &&
      !AUDIO_RE.test(file.name)
    ) {
      toast.error("That is not an audio file", {
        description:
          "Drop an MP3, WAV, AIFF, M4A, OGG, FLAC or a phone screen recording (MP4/MOV).",
      });
      return;
    }
    let id = track?.id;
    if (!id) {
      id = addTrack(
        "sampler",
        file.name
          .replace(/\.[^.]+$/, "")
          .toUpperCase()
          .slice(0, 16),
      );
      select(id);
    }
    await loadSample(id, file);
  };

  /** Loads a built-in library sound; pitched sounds keep their own root key and loops repeat. */
  const takeLibrary = async (sound: LibrarySound) => {
    let id = track?.id;
    if (!id) {
      id = addTrack("sampler", sound.name.toUpperCase().slice(0, 16));
      select(id);
    }
    if (!(await loadSample(id, await librarySoundFile(sound.id)))) return;
    updateSampler(id, { rootNote: sound.root ?? 60, loop: !!sound.loop });
    toast.success(`${sound.name} loaded`, {
      description: sound.loop
        ? "A loop at 120 BPM: hold a key and it repeats."
        : sound.root
          ? "Play it up and down the keys."
          : "Press a key or the pad to play it.",
    });
  };

  /* Koala-style sampling: record the mic, computer sound or SYNCLAB's own mix straight into the sampler. */
  const { source: chosenSource } = useSampleSource();
  const [recOn, setRecOn] = useState(false);
  const [recStream, setRecStream] = useState<MediaStream | null>(null);
  const [recSecs, setRecSecs] = useState(0);
  const recRef = useRef<{
    stop: () => Promise<Blob>;
    release: () => void;
    source: SampleSource;
    mime: string;
    started: number;
  } | null>(null);
  const recSource = (): SampleSource =>
    chosenSource === "system" && !deviceSystemSupport().ok ? "mic" : chosenSource;
  useEffect(() => {
    if (!recOn) return;
    const id = window.setInterval(
      () => setRecSecs(recRef.current ? (performance.now() - recRef.current.started) / 1000 : 0),
      200,
    );
    return () => window.clearInterval(id);
  }, [recOn]);
  useEffect(
    () => () => {
      const r = recRef.current;
      recRef.current = null;
      if (r) {
        void r.stop();
        r.release();
      }
    },
    [],
  );
  const startRecording = async () => {
    if (recRef.current) return;
    const which = recSource();
    const res = await openSampleSource(which, "sampler");
    if ("error" in res) {
      toast.error(`${SOURCE_LABEL[which]} not available`, {
        description: res.error,
        duration: 10000,
        ...(res.canOpenTab ? { action: { label: "Open in tab", onClick: openInOwnTab } } : {}),
      });
      return;
    }
    const r = recordStream(res.stream);
    recRef.current = {
      stop: r.stop,
      release: res.release,
      source: which,
      mime: r.mimeType,
      started: performance.now(),
    };
    setRecSecs(0);
    setRecStream(res.stream);
    setRecOn(true);
  };
  const stopRecording = async () => {
    const r = recRef.current;
    if (!r) return;
    recRef.current = null;
    const blob = await r.stop();
    r.release();
    setRecOn(false);
    setRecStream(null);
    if (!blob.size) {
      toast.error("Nothing was recorded", {
        description: "Record for at least a moment, then press Stop.",
      });
      return;
    }
    const base =
      r.source === "system" ? "PC SAMPLE" : r.source === "studio" ? "MIX SAMPLE" : "MIC SAMPLE";
    await take(new File([blob], `${base}.${recordingExt(r.mime)}`, { type: blob.type || r.mime }));
  };

  const s = track?.sampler;
  const chops = s?.slices ?? [];
  const savedMp = normalizeMultiPitch(s?.multiPitch);
  /** Multi pitch falls back to the whole sample when its chop no longer exists. */
  const mp = { ...savedMp, source: savedMp.source < chops.length ? savedMp.source : -1 };
  const mpOn = mp.mode !== "off";
  const setMultiPitch = (next: MultiPitchSettings) => {
    if (!track) return;
    stopSamples(track.id);
    updateSampler(track.id, { multiPitch: next });
  };
  /** Letting go of a multi pitch pad: Gate stops its notes, One-shot lets them ring. */
  const releaseMulti = (pitches: number[]) => {
    if (!track || !s) return;
    releaseNote(track.id, s.rootNote + (pitches[0] ?? 0));
  };
  const [pickChop, setPickChop] = useState(0);
  const [padTarget, setPadTarget] = useState(0);
  const chopFileRef = useRef<HTMLInputElement>(null);
  const [drawSlice, setDrawSlice] = useState(false);
  const [sensitivity, setSensitivity] = useState(0.5);
  const [chopBusy, setChopBusy] = useState(false);
  const autoChop = async () => {
    if (!track || !s) return;
    setChopBusy(true);
    try {
      const buffer = await decodeAudioFile(
        getEngine().init(),
        await (await fetch(s.url)).arrayBuffer(),
      );
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
        buffer.getChannelData(i),
      );
      const slices = detectSampleChops(channels, buffer.sampleRate, s.start, s.end, sensitivity);
      updateSampler(track.id, { slices });
      toast.success(
        slices.length > 1 ? `${slices.length} transient chops` : "No additional attacks found",
      );
    } catch (error) {
      toast.error("Could not auto-chop", {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      setChopBusy(false);
    }
  };
  /* MPC extras: note repeat on the chop pads, per-chop sound, and the extra sound knobs. */
  const [repeat, setRepeatState] = useState<NoteRepeatSettings>(() => samplerNoteRepeat);
  const repeatRef = useRef(repeat);
  repeatRef.current = repeat;
  const setRepeat = (next: NoteRepeatSettings) => {
    samplerNoteRepeat = next;
    setRepeatState(next);
    if (!next.on) repeaterRef.current?.releaseAll();
  };
  /** `held`: a pad press that will be let go (Gate plays until then); repeat hits pass false. */
  const playRef = useRef<(key: string, held?: boolean) => void>(() => {});
  playRef.current = (key, held = false) => {
    if (!track || !s) return;
    const [kind, n] = key.split(":");
    const i = Number(n);
    const midi = kind === "mp" ? s.rootNote + (padPitches(i, mp)[0] ?? 0) : s.rootNote + i;
    previewNote(track.id, midi, s.duration, true, undefined, held);
  };
  /** Repeat hits waiting for their moment; letting go of the pad cancels them. */
  const pendingRef = useRef(new Map<string, Set<number>>());
  const releaseRepeat = (key: string) => {
    repeaterRef.current?.release(key);
    for (const timer of pendingRef.current.get(key) ?? []) window.clearTimeout(timer);
    pendingRef.current.delete(key);
  };
  const repeaterRef = useRef<ReturnType<typeof createNoteRepeater> | null>(null);
  if (!repeaterRef.current)
    repeaterRef.current = createNoteRepeater({
      now: () => getEngine().init().currentTime,
      bpm: () => getEngine().tempo || 120,
      settings: () => repeatRef.current,
      // previewNote both sounds and records the hit, so each repeat waits for its moment.
      fire: (key, when) => {
        const delay = Math.max(0, (when - getEngine().init().currentTime) * 1000);
        if (delay < 5) return playRef.current(key);
        const timer = window.setTimeout(() => {
          pendingRef.current.get(key)?.delete(timer);
          playRef.current(key);
        }, delay);
        const set = pendingRef.current.get(key) ?? new Set<number>();
        set.add(timer);
        pendingRef.current.set(key, set);
      },
    });
  useEffect(() => () => repeaterRef.current?.releaseAll(), []);
  /** Press a chop pad ("chop:3") or a multi pitch pad ("mp:5"). */
  const pressChopKey = (key: string) => {
    if (repeatRef.current.on) repeaterRef.current?.press(key);
    else playRef.current(key, true);
  };
  const chopSound = (i: number): ChopSound => s?.chopSounds?.[i] ?? {};
  const setChopSound = (i: number, next: ChopSound) => {
    if (!track || !s) return;
    updateSampler(track.id, {
      chopSounds: { ...(s.chopSounds ?? {}), [i]: { ...chopSound(i), ...next } },
    });
  };
  const mpcKnob = (
    field:
      | "fine"
      | "pan"
      | "velSens"
      | "filterEnv"
      | "filterDecay"
      | "velFilter"
      | "pitchEnv"
      | "pitchDecay",
    label: string,
    aria: string,
    fmt: (v: number) => string,
    disabled = false,
  ) => {
    if (!track || !s) return null;
    const [min, max, step] = PAD_SOUND_RANGES[field];
    const def = DEFAULT_PAD_SOUND[field] as number;
    return (
      <SK
        key={field}
        label={label}
        aria={aria}
        mt={{ id: track.id, param: `sampler:${field}` }}
        v={(s[field] as number | undefined) ?? def}
        min={min}
        max={max}
        step={step}
        def={def}
        disabled={disabled}
        fmt={fmt}
        set={(v) => updateSampler(track.id, { [field]: v })}
      />
    );
  };
  const releaseChop = (index: number) => {
    setHeld(null);
    releaseRepeat(`chop:${index}`);
    // One-shot chops play to their end after you let go; Gate (and looping) fades them out.
    if (track && s) releaseNote(track.id, s.rootNote + index);
  };
  const chopPads = useMidiPads(
    `sampler:${track?.id ?? "none"}`,
    mpOn ? MULTI_PITCH_PADS : Math.min(64, chops.length),
    (i, velocity) => {
      if (!track || !s) return;
      void velocity;
      if (mpOn) {
        pressChopKey(`mp:${i}`);
        return;
      }
      setHeld(i);
      setPickChop(i);
      pressChopKey(`chop:${i}`);
    },
    (i) => {
      if (mpOn) {
        releaseRepeat(`mp:${i}`);
        releaseMulti(padPitches(i, mp));
      } else releaseChop(i);
    },
  );

  /** Cuts the trimmed region into n equal chops. */
  const chopInto = (n: number) => {
    if (!track || !s) return;
    const span = s.end - s.start;
    const next = Array.from({ length: n }, (_, i) => s.start + (span * i) / n);
    updateSampler(track.id, { slices: next });
    toast.success(`Chopped into ${n}`, {
      description: "Each chop plays from the root note upwards.",
    });
  };

  /** Cuts the trimmed region on a musical grid (1/div note) using the sample's BPM. */
  const chopByNote = (div: number) => {
    if (!track || !s || !s.duration) return;
    const bpm = s.sampleBpm ?? getEngine().tempo ?? 120;
    const step = ((60 / bpm) * (4 / div)) / s.duration;
    const next: number[] = [];
    for (let at = s.start; at < s.end - step * 0.25 && next.length < 64; at += step) next.push(at);
    updateSampler(track.id, { slices: next });
    toast.success(`Chopped in 1/${div} notes`, {
      description: `${next.length} chops at ${bpm} BPM${next.length >= 64 ? " (max 64)" : ""}. Set Sample BPM to match the audio.`,
    });
  };

  /** Cuts each chop out of the real sample as its own WAV (respects reverse off; uses the source file audio). */
  const renderChops = async () => {
    if (!track || !s || chops.length === 0) return [];
    const ctx = getEngine().init();
    const buf = await decodeAudioFile(ctx, await (await fetch(s.url)).arrayBuffer());
    centerOneSided(buf);
    const sr = buf.sampleRate;
    return chops.map((c, i) => {
      const end = chops[i + 1] ?? s.end;
      const a = Math.floor(c * buf.length),
        b = Math.max(a + 1, Math.floor(end * buf.length));
      const left = buf.getChannelData(0).slice(a, b);
      const right = (
        buf.numberOfChannels > 1 ? buf.getChannelData(1) : buf.getChannelData(0)
      ).slice(a, b);
      const cap = { left, right, sampleRate: sr };
      const blob = encodeWav(cap);
      const buckets = 160,
        size = Math.max(1, Math.floor(left.length / buckets));
      const peaks: number[] = [];
      for (let k = 0; k < buckets; k++) {
        let p = 0;
        for (let j = k * size; j < Math.min(left.length, (k + 1) * size); j++)
          p = Math.max(p, Math.abs(left[j] ?? 0));
        peaks.push(p);
      }
      return {
        name: `${s.name} ${i + 1}`.slice(0, 18),
        blob,
        cap,
        peaks,
        duration: left.length / sr,
      };
    });
  };

  const saveChops = async (only?: number) => {
    try {
      const all = await renderChops();
      const out = only === undefined ? all : all.slice(only, only + 1);
      const files = out.map(
        (c) =>
          new File([encodeMp3(c.cap, 192)], `${c.name.replace(/[^\w-]+/g, "_")}.mp3`, {
            type: "audio/mpeg",
          }),
      );
      // Phones: use the system share sheet so chops can be saved to Files / Drive / etc.
      const nav = navigator as Navigator & {
        canShare?: (d: { files: File[] }) => boolean;
        share?: (d: { files: File[]; title?: string }) => Promise<void>;
      };
      if (nav.canShare?.({ files }) && nav.share) {
        try {
          await nav.share({ files, title: `${s?.name ?? "Sample"} chops` });
          toast.success(
            `Shared ${out.length === 1 ? "the chop" : `${out.length} chops`} as MP3 — choose Save to Files on your phone`,
          );
          return;
        } catch (e) {
          if (e instanceof Error && e.name === "AbortError") return; // user cancelled the share sheet
        }
      }
      files.forEach((f, i) =>
        setTimeout(() => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(f);
          a.download = f.name;
          a.click();
        }, i * 250),
      );
      toast.success(
        out.length === 1 ? `Saved ${files[0]?.name}` : `Saved ${out.length} chops as MP3 files`,
      );
    } catch (e) {
      toast.error("Could not save the chops", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  const makePad = (name: string, url: string, duration: number, peaks: number[]): SavedPad => ({
    name,
    url,
    duration,
    peaks,
    start: 0,
    end: 1,
    gain: 1,
    pitch: 0,
    reverse: false,
    loop: false,
    oneShot: s?.oneShot ?? true,
    attack: 0.002,
    release: 0.08,
    choke: s?.chopChoke ?? 0,
    steps: Array.from({ length: 16 }, () => 0),
  });

  const sendChopsToPads = async (only?: number) => {
    try {
      const all = await renderChops();
      const out = only === undefined ? all.slice(0, 16) : all.slice(only, only + 1);
      const bank = getPadBank();
      const firstPad = padTarget;
      if (only === undefined && firstPad + out.length > 16) {
        toast.error("Choose an earlier starting pad so every chop fits");
        return;
      }
      const targets = out.map((_, i) => (only === undefined ? firstPad + i : padTarget));
      // window.confirm is unsupported in the desktop app, so replacing armed pads is a two-tap action.
      if (
        targets.some((target) => bank[target]?.url) &&
        Date.now() - armReplaceRef.current > 4000
      ) {
        armReplaceRef.current = Date.now();
        toast.info("Those pads already have sounds — tap again to replace them");
        return;
      }
      armReplaceRef.current = 0;
      const engine = getEngine();
      for (let i = 0; i < out.length; i++) {
        const c = out[i];
        if (!c) continue;
        // Decode into the engine now so the pad sounds on the very first hit.
        const loaded = await engine.loadSampleFile(c.blob, c.name);
        bank[only === undefined ? firstPad + i : padTarget] = makePad(
          c.name,
          loaded.url,
          c.duration,
          c.peaks,
        );
      }
      setPadBank(bank);
      toast.success(
        only === undefined
          ? `${out.length} chops sent to sample pads ${firstPad + 1}–${firstPad + out.length}`
          : `Chop ${only + 1} sent to pad ${padTarget + 1}`,
        {
          description: "Those pads' old sounds were replaced.",
          action: { label: "Open pads", onClick: () => setPanel("pads") },
        },
      );
    } catch (e) {
      toast.error("Could not send the chops", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  /** Loads one chop (or any audio file) from the phone or computer onto the chosen pad. */
  const loadChopFile = async (file: File) => {
    try {
      const loaded = await getEngine().loadSampleFile(file, file.name);
      const bank = getPadBank();
      const name = file.name.replace(/\.[^.]+$/, "").slice(0, 18);
      const peaks = loaded.peaks.filter((_, i) => i % 3 === 0);
      bank[padTarget] = makePad(name, loaded.url, loaded.duration, peaks);
      setPadBank(bank);
      toast.success(`${name} loaded on pad ${padTarget + 1}`, {
        action: { label: "Open pads", onClick: () => setPanel("pads") },
      });
    } catch (e) {
      toast.error("Could not load that file", {
        description: e instanceof Error ? e.message : undefined,
      });
    }
  };

  const removeChop = (i: number) => {
    if (!track) return;
    updateSampler(track.id, { slices: chops.filter((_, x) => x !== i) });
  };

  return (
    <div
      className="studio-wallpaper sampler-device hardware-device space-y-3 rounded-md p-3"
      data-studio-panel="sample"
      style={skinBackground(skin)}
      {...drop}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="sampler-badge" aria-hidden>
          SAMPLE ONE · SYNCLAB SAMPLER
        </span>
        <HardwareBypass track={track} name="Sampler" />
      </div>
      <SamplerModelPicker current="sampler" />
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer py-2">Sampler colors & wallpaper</summary>
        <SkinControls skinKey="sample" image />
      </details>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void take(e.dataTransfer.files[0]);
        }}
        onClick={() => fileRef.current?.click()}
        className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 ${s ? "py-2" : "py-5"} text-center transition-colors ${
          over ? "border-primary bg-primary/10" : "border-border hover:border-primary/50"
        }`}
      >
        <Upload className="size-4 text-primary" />
        <span className="font-mono text-[11px] tracking-wider">
          Drop an MP3 or WAV here — or click to choose a file
        </span>
        <input
          ref={fileRef}
          type="file"
          aria-label="Load sampler audio"
          accept="audio/*,video/mp4,video/quicktime,.mp3,.wav,.aiff,.aif,.m4a,.ogg,.flac,.mp4,.mov"
          className="hidden"
          onChange={(e) => {
            void take(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SoundLibraryPicker
          label="Sound library"
          className="min-h-11 sm:min-h-9"
          ariaLabel="Sound library: load a built-in sound into the sampler"
          onPick={takeLibrary}
        />
        <span className="min-w-0 flex-1 text-[11px] text-muted-foreground">
          Drums, bass, keys, synths, pads, music loops, voices, FX and club sounds, sorted by
          category.
        </span>
      </div>

      <div className="space-y-2" aria-label="Record a sample">
        <SampleSourcePicker disabled={recOn} />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={recOn ? "destructive" : "default"}
            className="min-h-11 gap-2 sm:min-h-9"
            aria-pressed={recOn}
            onClick={() => (recOn ? void stopRecording() : void startRecording())}
          >
            {recOn ? <Square className="size-4" /> : <Circle className="size-4" />}
            {recOn
              ? `Stop · ${recSecs.toFixed(1)}s`
              : `Record ${SOURCE_LABEL[recSource()].toLowerCase()}`}
          </Button>
          <span className="text-[11px] text-muted-foreground">
            {recOn
              ? "Recording… press Stop to load it into the sampler."
              : track?.sampler
                ? "A new recording replaces the sample on this sampler channel."
                : "The recording lands on a new sampler channel."}
          </span>
        </div>
        {recOn && recStream && (
          <div className="signal-screen relative h-16 overflow-hidden rounded-md border border-border">
            <LiveWave stream={recStream} color="hsl(0 85% 62%)" label="Live recording waveform" />
            <span className="absolute left-2 top-1 font-mono text-[9px] tracking-widest text-white/70">
              REC · {SOURCE_LABEL[recRef.current?.source ?? recSource()].toUpperCase()}
            </span>
          </div>
        )}
      </div>

      {samplerTracks.length > 1 && (
        <div className="flex flex-wrap gap-1">
          {samplerTracks.map((t) => (
            <Button
              key={t.id}
              size="sm"
              variant={t.id === track?.id ? "secondary" : "ghost"}
              className="h-9 font-mono text-[10px] tracking-widest sm:h-7"
              onClick={() => select(t.id)}
            >
              {t.name}
            </Button>
          ))}
        </div>
      )}

      {!track || !s ? (
        <p className="text-sm text-muted-foreground">
          No sample loaded yet. Drop a file above and it lands on a sampler channel you can play
          from the keyboard, piano roll or your MIDI controller.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <AudioLines className="size-4 text-primary" />
            <span className="font-mono text-[11px]">{s.name}</span>
            <span className="label-xs">
              {s.duration.toFixed(2)}s · trimmed {(s.duration * (s.end - s.start)).toFixed(2)}s
            </span>
            <div className="ml-auto flex flex-wrap gap-1">
              <Button
                size="sm"
                variant="secondary"
                className="h-9 touch-none gap-1.5 sm:h-7"
                onClick={() => {
                  const engine = getEngine();
                  engine.init();
                  if (sampleIssue) {
                    toast.error("This sample can't play", { description: sampleIssue });
                    return;
                  }
                  if (track.muted || (tracks.some((t) => t.solo) && !track.solo)) {
                    toast.warning("This channel is silenced", {
                      description: track.muted
                        ? "Unmute (M) this sampler channel to hear it."
                        : "Another channel is soloed (S). Solo this channel or clear the other solo to hear it.",
                    });
                  }
                  engine.syncMixIfChanged(tracks);
                  stopSamples(track.id);
                  engine.playSample(track.id, { ...s, loop: false, oneShot: true }, s.rootNote);
                }}
              >
                <Play className="size-3.5" /> Preview sample
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1.5 sm:h-7"
                onClick={() => stopSamples(track.id)}
              >
                <Square className="size-3.5" /> Stop
              </Button>
              <SampleExportButtons
                name={s.name ?? track.name}
                getCapture={async () => {
                  let url = s.url;
                  if (s.cloudPath) {
                    const { freshCloudUrl } = await import("@/lib/synclab/cloud");
                    url = (await freshCloudUrl(s.cloudPath)) || url;
                  }
                  return url
                    ? captureFromUrl(url, s.start ?? 0, s.end ?? 1, s.reverse ?? false)
                    : null;
                }}
              />
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1.5 sm:h-7"
                onClick={() => updateSampler(track.id, { start: 0, end: 1 })}
              >
                <RotateCcw className="size-3.5" /> Full length
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1.5 sm:h-7"
                title="Render the processed sound to a new audio track. The original sample is not changed."
                onClick={() => void resample(track)}
              >
                <AudioLines className="size-3.5" /> Resample
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1.5 text-destructive sm:h-7"
                onClick={() => clearSample(track.id)}
              >
                <Trash2 className="size-3.5" /> Remove
              </Button>
            </div>
          </div>
          {sampleIssue && (
            <p
              role="alert"
              className="rounded-md border border-destructive/60 bg-destructive/15 px-3 py-2 text-xs text-foreground"
            >
              {sampleIssue}
            </p>
          )}

          <div
            className="sampler-wave-window sticky top-0 z-30 space-y-1 border-b border-border bg-background pb-2"
            aria-label="Sample waveform editor"
          >
            <div className="flex items-center justify-between gap-2 py-1">
              <span className="truncate font-mono text-xs text-primary">{s.name}</span>
              <Button
                size="sm"
                variant={drawSlice ? "default" : "outline"}
                aria-pressed={drawSlice}
                onClick={() => setDrawSlice(!drawSlice)}
                className="h-9 shrink-0"
              >
                <Scissors className="size-4" /> Manual slice
              </Button>
            </div>
            <Waveform
              key={`${track.id}:${s.url}`}
              track={track}
              onSlice={removeChop}
              drawSlice={drawSlice}
            />
          </div>

          <div className="sampler-deck space-y-3 border-y border-border py-3">
            <p className="label-xs">TIME STRETCH & PITCH</p>
            <div className="flex flex-wrap gap-1">
              {(["keep", "repitch"] as const).map((m) => (
                <Button
                  key={m}
                  size="sm"
                  variant={wMode === m ? "secondary" : "outline"}
                  aria-pressed={wMode === m}
                  onClick={() => {
                    stopPreview();
                    setWMode(m);
                  }}
                  className={`rounded border px-2 py-1 text-[10px] uppercase ${wMode === m ? "border-primary bg-primary/20 text-primary" : "border-border text-muted-foreground"}`}
                >
                  {m === "keep" ? "Keep pitch" : "Repitch"}
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
              <Row label="Sample BPM" value={`${s.sampleBpm ?? 120} BPM`}>
                <Slider
                  aria-label="Time stretch sample BPM"
                  value={[s.sampleBpm ?? 120]}
                  min={60}
                  max={200}
                  step={1}
                  onValueChange={([v]) => {
                    stopPreview();
                    updateSampler(track.id, { sampleBpm: v ?? 120 });
                  }}
                />
              </Row>
              <Row label="Target tempo" value={`${Math.round(wTempo ?? getEngine().tempo)} BPM`}>
                <Slider
                  aria-label="Time stretch target tempo"
                  value={[wTempo ?? getEngine().tempo]}
                  min={60}
                  max={200}
                  step={1}
                  onValueChange={([v]) => {
                    stopPreview();
                    setWTempo(v ?? 120);
                  }}
                />
              </Row>
              <Row label="Pitch" value={`${wPitch > 0 ? "+" : ""}${wPitch} st`}>
                <Slider
                  value={[wPitch]}
                  min={-12}
                  max={12}
                  step={1}
                  onValueChange={([v]) => {
                    stopPreview();
                    setWPitch(v ?? 0);
                  }}
                />
              </Row>
            </div>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                className="h-8 flex-1 gap-1.5"
                disabled={wBusy}
                onClick={() => void previewWarp(track)}
              >
                {wPlaying ? <Square className="size-3.5" /> : <Play className="size-3.5" />}{" "}
                {wPlaying ? "Stop" : wBusy ? "Rendering…" : "Preview"}
              </Button>
              <Button
                size="sm"
                className="h-8 flex-1"
                disabled={wBusy}
                onClick={() => void applyWarp(track)}
              >
                Apply stretch
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground">
              Stretches from Sample BPM to the target. Keep pitch changes speed only; Repitch
              changes speed and pitch together. Preview loops the result; nothing changes until
              Apply.
            </p>
          </div>

          <div className="sampler-deck space-y-2 rounded-lg border border-border bg-surface-2/40 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <Scissors className="size-4 text-primary" />
              <span className="label-xs">Chop sample</span>
              <Button
                size="sm"
                variant="secondary"
                disabled={chopBusy}
                onClick={() => void autoChop()}
                className="h-12 sm:h-8"
              >
                {chopBusy ? "Analyzing…" : "Auto-chop attacks"}
              </Button>
              {[4, 8, 12, 16].map((n) => (
                <Button
                  key={n}
                  size="sm"
                  variant="secondary"
                  className="h-9 font-mono text-[10px] tracking-widest sm:h-7"
                  onClick={() => chopInto(n)}
                >
                  {n}
                </Button>
              ))}
              <span className="label-xs">Note grid</span>
              {[1, 2, 4, 8, 16, 32].map((d) => (
                <Button
                  key={`n${d}`}
                  size="sm"
                  variant="outline"
                  className="h-9 font-mono text-[10px] tracking-widest sm:h-7"
                  aria-label={`Chop in 1/${d} notes`}
                  onClick={() => chopByNote(d)}
                >
                  1/{d}
                </Button>
              ))}
              <Button
                size="sm"
                variant="ghost"
                className="h-9 font-mono text-[10px] tracking-widest sm:h-7"
                onClick={() =>
                  updateSampler(track.id, {
                    slices: [...chops, (s.start + s.end) / 2].sort((a, b) => a - b),
                  })
                }
              >
                + Add chop
              </Button>
              {chops.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-9 font-mono text-[10px] tracking-widest sm:h-7 text-destructive"
                  onClick={() => updateSampler(track.id, { slices: [] })}
                >
                  Clear chops
                </Button>
              )}
              {chops.length > 0 && (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 font-mono text-[10px] tracking-widest sm:h-7"
                    onClick={() => saveChops()}
                  >
                    Save all chops (MP3)
                  </Button>
                  <Button
                    size="sm"
                    className="h-9 font-mono text-[10px] tracking-widest sm:h-7"
                    onClick={() => sendChopsToPads()}
                  >
                    Send all to sample pads
                  </Button>
                </>
              )}
            </div>
            <div className="grid min-w-0 gap-3 sm:grid-cols-3">
              <Row label="Attack sensitivity" value={`${Math.round(sensitivity * 100)}%`}>
                <Slider
                  aria-label="Attack sensitivity"
                  value={[sensitivity]}
                  min={0}
                  max={1}
                  step={0.01}
                  onValueChange={([value = 0.5]) => setSensitivity(value)}
                />
              </Row>
              <div className="min-w-0 space-y-1">
                <span className="label-xs">Chop playback</span>
                <div className="flex gap-1">
                  {[true, false].map((oneShot) => (
                    <Button
                      key={String(oneShot)}
                      variant={s.oneShot === oneShot ? "default" : "outline"}
                      aria-pressed={s.oneShot === oneShot}
                      className="h-12 flex-1 sm:h-8"
                      onClick={() => {
                        stopSamples(track.id);
                        updateSampler(track.id, { oneShot });
                      }}
                    >
                      {oneShot ? "One-shot" : "Gate"}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="min-w-0 space-y-1">
                <span className="label-xs">Chop choke group</span>
                <Select
                  value={String(s.chopChoke ?? 0)}
                  onValueChange={(value) => {
                    stopSamples(track.id);
                    updateSampler(track.id, { chopChoke: Number(value) });
                  }}
                >
                  <SelectTrigger aria-label="Chop choke group" className="h-12 w-full sm:h-8">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[0, 1, 2, 3, 4].map((group) => (
                      <SelectItem key={group} value={String(group)}>
                        {group ? `Group ${group}` : "Off · overlap"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-border bg-card/60 p-2 font-mono text-[10px] tracking-widest">
              <span className="text-muted-foreground">ONE CHOP</span>
              {chops.length > 0 && (
                <>
                  <select
                    aria-label="Chop"
                    value={Math.min(pickChop, chops.length - 1)}
                    onChange={(e) => setPickChop(Number(e.target.value))}
                    className="h-9 rounded border border-border bg-background px-2 sm:h-7"
                  >
                    {chops.map((_, i) => (
                      <option key={i} value={i}>
                        Chop {i + 1}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 text-[10px] sm:h-7"
                    onClick={() => saveChops(Math.min(pickChop, chops.length - 1))}
                  >
                    Save this chop (MP3)
                  </Button>
                </>
              )}
              <span className="text-muted-foreground">PAD</span>
              <select
                aria-label="Target pad"
                value={padTarget}
                onChange={(e) => setPadTarget(Number(e.target.value))}
                className="h-9 rounded border border-border bg-background px-2 sm:h-7"
              >
                {Array.from({ length: 16 }, (_, i) => (
                  <option key={i} value={i}>
                    Pad {i + 1}
                  </option>
                ))}
              </select>
              <Button
                size="sm"
                variant="outline"
                className="h-9 text-[10px] sm:h-7"
                onClick={() => chopFileRef.current?.click()}
              >
                <Upload className="mr-1 h-3 w-3" /> Load a chop onto pad
              </Button>
              <input
                ref={chopFileRef}
                type="file"
                accept="audio/*,.mp3,.wav,.aiff,.aif,.m4a,.ogg,.flac"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void loadChopFile(f);
                  e.target.value = "";
                }}
              />
            </div>

            <NoteRepeatBar settings={repeat} onChange={setRepeat} />
            <MultiPitchModeSwitch
              settings={mp}
              onChange={(next) =>
                setMultiPitch({ ...next, source: next.source < chops.length ? next.source : -1 })
              }
            />
            {mpOn ? (
              <>
                <MultiPitchPads
                  settings={mp}
                  onChange={setMultiPitch}
                  sources={[
                    { value: -1, label: "Whole sample" },
                    ...chops.map((_, i) => ({ value: i, label: `Chop ${i + 1}` })),
                  ]}
                  rootNote={s.rootNote}
                  onPress={(pad) => pressChopKey(`mp:${pad}`)}
                  onRelease={(pad, pitches) => {
                    releaseRepeat(`mp:${pad}`);
                    releaseMulti(pitches);
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  The keyboard, piano roll and your MIDI controller also play{" "}
                  {mp.source >= 0 ? `chop ${mp.source + 1}` : "the whole sample"}
                  {mp.mode === "chord" ? " as chords" : " at every pitch"}; turn multi pitch OFF to
                  play the chops one per pad again.
                </p>
              </>
            ) : chops.length > 0 ? (
              <>
                <MidiPadLearnBar pads={chopPads} label="chops" names={(i) => `chop ${i + 1}`} />
                <div className="flex items-center gap-2" role="group" aria-label="Chop banks">
                  <span className="label-xs">BANK</span>
                  {["A", "B", "C", "D"].map((label, bank) => (
                    <Button
                      key={label}
                      variant={
                        Math.min(chopBank, Math.floor((chops.length - 1) / 16)) === bank
                          ? "default"
                          : "outline"
                      }
                      className="size-12 p-0"
                      aria-label={`Chop bank ${label}`}
                      aria-pressed={
                        Math.min(chopBank, Math.floor((chops.length - 1) / 16)) === bank
                      }
                      disabled={bank * 16 >= chops.length}
                      onClick={() => setChopBank(bank)}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
                <div className="sampler-chop-grid grid grid-cols-5 gap-2">
                  {chops
                    .slice(
                      Math.min(chopBank, Math.floor((chops.length - 1) / 16)) * 16,
                      (Math.min(chopBank, Math.floor((chops.length - 1) / 16)) + 1) * 16,
                    )
                    .map((c, localIndex) => {
                      const i =
                        Math.min(chopBank, Math.floor((chops.length - 1) / 16)) * 16 + localIndex;
                      const color = chopColor(i);
                      const next = chops[i + 1] ?? s.end;
                      const slice = s.peaks.slice(
                        Math.floor(c * s.peaks.length),
                        Math.max(
                          Math.floor(c * s.peaks.length) + 2,
                          Math.floor(next * s.peaks.length),
                        ),
                      );
                      const live = held === i;
                      return (
                        <Button
                          key={`pad-${i}`}
                          type="button"
                          variant="outline"
                          aria-label={`Play chop ${i + 1}`}
                          onKeyDown={(e) => {
                            if ((e.key === " " || e.key === "Enter") && !e.repeat) {
                              e.preventDefault();
                              setHeld(i);
                              setPickChop(i);
                              pressChopKey(`chop:${i}`);
                            }
                          }}
                          onKeyUp={(e) => {
                            if (e.key === " " || e.key === "Enter") releaseChop(i);
                          }}
                          onPointerDown={(e) => {
                            e.preventDefault();
                            try {
                              e.currentTarget.setPointerCapture(e.pointerId);
                            } catch {
                              /* pointer capture is unavailable in a few mobile webviews */
                            }
                            setHeld(i);
                            setPickChop(i);
                            pressChopKey(`chop:${i}`);
                          }}
                          onPointerUp={() => releaseChop(i)}
                          onPointerCancel={() => releaseChop(i)}
                          onLostPointerCapture={() => releaseChop(i)}
                          style={{
                            borderColor: color,
                            background: live
                              ? `linear-gradient(145deg, ${color}, color-mix(in hsl, ${color} 50%, transparent))`
                              : `linear-gradient(145deg, color-mix(in hsl, ${color} 28%, transparent), color-mix(in hsl, ${color} 8%, transparent))`,
                            boxShadow: live ? `0 0 18px ${color}` : undefined,
                          }}
                          className="relative flex h-24 min-w-0 touch-none flex-col items-center justify-between rounded-md border-2 p-2 font-mono text-xs transition-all select-none active:scale-[0.97]"
                        >
                          <span className="relative z-10 text-sm text-foreground">{i + 1}</span>
                          <span className="pointer-events-none absolute inset-x-1 top-5 bottom-4">
                            <WaveformView
                              peaks={slice}
                              color="var(--display-wave)"
                              grid={false}
                              label={`Chop ${i + 1} waveform`}
                            />
                          </span>
                          <span className="relative z-10 text-[9px] text-foreground/80">
                            {s.chopSounds?.[i]?.mute ? "MUTED · " : ""}
                            {(c * s.duration).toFixed(2)}s
                          </span>
                        </Button>
                      );
                    })}
                </div>
                <ChopEdit
                  index={Math.min(pickChop, chops.length - 1)}
                  sound={chopSound(Math.min(pickChop, chops.length - 1))}
                  onChange={(next) => setChopSound(Math.min(pickChop, chops.length - 1), next)}
                  onReset={() => {
                    const i = Math.min(pickChop, chops.length - 1);
                    const rest = { ...(s.chopSounds ?? {}) };
                    delete rest[i];
                    updateSampler(track.id, { chopSounds: rest });
                  }}
                />
                <p className="text-xs text-muted-foreground">
                  {chops.length} chops · {s.oneShot ? "One-shot" : "Gate"} ·{" "}
                  {s.chopChoke ? `Choke ${s.chopChoke}` : "Overlap"} · {noteName(s.rootNote)}
                </p>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Pick 4, 8, 12 or 16 to slice the trimmed part into even chops, or add your own
                markers and drag them where you want the cuts.
              </p>
            )}
          </div>

          <div className="sampler-deck grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div
              className="sampler-knob-deck col-span-full flex flex-wrap items-start gap-x-2 gap-y-3"
              role="group"
              aria-label="Sample shape"
            >
              <SK
                label="START"
                aria="Trim start"
                mt={{ id: track.id, param: "sampler:start" }}
                v={s.start}
                min={0}
                max={1}
                step={0.001}
                def={0}
                fmt={(v) => `${(v * s.duration).toFixed(2)}s`}
                set={(v) => updateSampler(track.id, { start: Math.min(v, s.end - 0.002) })}
              />
              <SK
                label="END"
                aria="Trim end"
                mt={{ id: track.id, param: "sampler:end" }}
                v={s.end}
                min={0}
                max={1}
                step={0.001}
                def={1}
                fmt={(v) => `${(v * s.duration).toFixed(2)}s`}
                set={(v) => updateSampler(track.id, { end: Math.max(v, s.start + 0.002) })}
              />
              <SK
                label="LEVEL"
                aria="Level"
                mt={{ id: track.id, param: "sampler:gain" }}
                v={s.gain}
                min={0}
                max={2}
                step={0.01}
                def={1}
                fmt={(v) => `${Math.round(v * 100)}%`}
                set={(v) => updateSampler(track.id, { gain: v })}
              />
              <div className="flex flex-col items-center gap-1 pt-1">
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-8 px-2 text-[10px]"
                  title="Set LEVEL so the loudest point of the trimmed part reaches −1 dB (up to 200%)"
                  onClick={() => {
                    const peak = getEngine().samplePeak(s.url, s.start, s.end);
                    if (!(peak > 0)) {
                      toast("Nothing to normalize", {
                        description: "The trimmed part is silent or not loaded yet.",
                      });
                      return;
                    }
                    const gain = Math.min(2, 0.89 / peak);
                    updateSampler(track.id, { gain: Math.round(gain * 100) / 100 });
                    toast.success(`Normalized to −1 dB`, {
                      description:
                        gain >= 2
                          ? "Level set to the 200% maximum — the sample is very quiet."
                          : `Level ${Math.round(gain * 100)}%`,
                    });
                  }}
                >
                  NORMALIZE
                </Button>
              </div>
              <SK
                label="TUNE"
                aria="Tune"
                mt={{ id: track.id, param: "sampler:pitch" }}
                v={s.pitch}
                min={-24}
                max={24}
                step={0.1}
                def={0}
                fmt={(v) => `${v > 0 ? "+" : ""}${v.toFixed(1)} st`}
                set={(v) => updateSampler(track.id, { pitch: v })}
              />
              <SK
                label="ROOT"
                aria="Root note"
                mt={{ id: track.id, param: "sampler:rootNote" }}
                v={s.rootNote}
                min={24}
                max={96}
                step={1}
                def={60}
                fmt={(v) => noteName(Math.round(v))}
                set={(v) => updateSampler(track.id, { rootNote: Math.round(v) })}
              />
              {mpcKnob(
                "fine",
                "FINE",
                "Fine tune",
                (v) => `${v > 0 ? "+" : ""}${Math.round(v)} ct`,
              )}
              {mpcKnob("pan", "PAN", "Pan", (v) =>
                Math.abs(v) < 0.01 ? "C" : `${v < 0 ? "L" : "R"}${Math.round(Math.abs(v) * 100)}`,
              )}
              {mpcKnob("velSens", "VEL→LVL", "Velocity to level", (v) => `${Math.round(v * 100)}%`)}
              <SK
                label="ATTACK"
                aria="Attack"
                mt={{ id: track.id, param: "sampler:attack" }}
                v={s.attack}
                min={0}
                max={2}
                step={0.001}
                def={0.002}
                fmt={(v) => `${Math.round(v * 1000)} ms`}
                set={(v) => updateSampler(track.id, { attack: v })}
              />
              <SK
                label="DECAY"
                aria="Decay"
                mt={{ id: track.id, param: "sampler:decay" }}
                v={s.decay ?? 0}
                min={0}
                max={3}
                step={0.005}
                def={0}
                fmt={(v) => `${Math.round(v * 1000)} ms`}
                set={(v) => updateSampler(track.id, { decay: v })}
              />
              <SK
                label="SUSTAIN"
                aria="Sustain"
                mt={{ id: track.id, param: "sampler:sustain" }}
                v={s.sustain ?? 1}
                min={0}
                max={1}
                step={0.01}
                def={1}
                fmt={(v) => `${Math.round(v * 100)}%`}
                set={(v) => updateSampler(track.id, { sustain: v })}
              />
              <SK
                label="RELEASE"
                aria="Release"
                mt={{ id: track.id, param: "sampler:release" }}
                v={s.release}
                min={0.005}
                max={4}
                step={0.005}
                def={0.06}
                fmt={(v) => `${Math.round(v * 1000)} ms`}
                set={(v) => updateSampler(track.id, { release: v })}
              />
              <SK
                label="FADE IN"
                aria="Fade in"
                mt={{ id: track.id, param: "sampler:fadeIn" }}
                v={s.fadeIn ?? 0}
                min={0}
                max={2}
                step={0.005}
                def={0}
                fmt={(v) => `${Math.round(v * 1000)} ms`}
                set={(v) => updateSampler(track.id, { fadeIn: v })}
              />
              <SK
                label="FADE OUT"
                aria="Fade out"
                mt={{ id: track.id, param: "sampler:fadeOut" }}
                v={s.fadeOut ?? 0}
                min={0}
                max={2}
                step={0.005}
                def={0}
                fmt={(v) => `${Math.round(v * 1000)} ms`}
                set={(v) => updateSampler(track.id, { fadeOut: v })}
              />
            </div>
            <div className="space-y-1.5">
              <span className="label-xs">Filter</span>
              <div className="flex flex-wrap gap-1">
                {(["off", "lowpass", "highpass", "bandpass", "notch"] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    aria-pressed={(s.filterType ?? "off") === f}
                    onClick={() => updateSampler(track.id, { filterType: f })}
                    className={`rounded border px-2 py-1 text-[10px] uppercase ${(s.filterType ?? "off") === f ? "border-primary bg-primary/20 text-primary" : "border-border text-muted-foreground"}`}
                  >
                    {f === "off"
                      ? "Off"
                      : f === "lowpass"
                        ? "LP"
                        : f === "highpass"
                          ? "HP"
                          : f === "bandpass"
                            ? "BP"
                            : "Notch"}
                  </button>
                ))}
              </div>
            </div>
            <div
              className="flex flex-wrap items-start gap-x-2"
              role="group"
              aria-label="Filter and tempo"
            >
              <SK
                label="CUTOFF"
                aria="Cutoff"
                mt={{ id: track.id, param: "sampler:cutoff" }}
                v={Math.log10(s.cutoff ?? 18000)}
                min={Math.log10(20)}
                max={Math.log10(20000)}
                step={0.01}
                def={Math.log10(18000)}
                disabled={(s.filterType ?? "off") === "off"}
                fmt={(v) => {
                  const hz = Math.pow(10, v);
                  return hz >= 1000 ? `${(hz / 1000).toFixed(1)}k` : `${Math.round(hz)}`;
                }}
                set={(v) => updateSampler(track.id, { cutoff: Math.round(Math.pow(10, v)) })}
              />
              <SK
                label="RES"
                aria="Resonance"
                mt={{ id: track.id, param: "sampler:resonance" }}
                v={s.resonance ?? 0.7}
                min={0.1}
                max={20}
                step={0.1}
                def={0.7}
                disabled={(s.filterType ?? "off") === "off"}
                fmt={(v) => v.toFixed(1)}
                set={(v) => updateSampler(track.id, { resonance: v })}
              />
              {mpcKnob(
                "filterEnv",
                "ENV AMT",
                "Filter envelope amount",
                (v) => `${v > 0 ? "+" : ""}${v.toFixed(1)} oct`,
                (s.filterType ?? "off") === "off",
              )}
              {mpcKnob(
                "filterDecay",
                "ENV DEC",
                "Filter envelope decay",
                (v) => `${Math.round(v * 1000)} ms`,
                (s.filterType ?? "off") === "off",
              )}
              {mpcKnob(
                "velFilter",
                "VEL→FLT",
                "Velocity to filter",
                (v) => `${v.toFixed(1)} oct`,
                (s.filterType ?? "off") === "off",
              )}
              {mpcKnob(
                "pitchEnv",
                "P.ENV",
                "Pitch envelope amount",
                (v) => `${v > 0 ? "+" : ""}${v.toFixed(1)} st`,
              )}
              {mpcKnob(
                "pitchDecay",
                "P.DEC",
                "Pitch envelope decay",
                (v) => `${Math.round(v * 1000)} ms`,
                !s.pitchEnv,
              )}
              <SK
                label="SMP BPM"
                aria="Sample BPM"
                v={s.sampleBpm ?? 120}
                min={60}
                max={200}
                step={1}
                def={120}
                fmt={(v) => `${Math.round(v)}`}
                set={(v) => updateSampler(track.id, { sampleBpm: Math.round(v) })}
              />
            </div>
            <div className="flex items-center justify-between">
              <span
                className="label-xs"
                title="Repitch mode: speed and pitch change together. Pitch-preserving warp (Beats/Tones/Complex) needs the desktop engine."
              >
                Sync to project BPM (repitch)
              </span>
              <Switch
                checked={!!s.syncToBpm}
                onCheckedChange={(v) =>
                  updateSampler(track.id, { syncToBpm: v, sampleBpm: s.sampleBpm ?? 120 })
                }
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="label-xs">Loop</span>
                <Switch
                  checked={s.loop}
                  onCheckedChange={(v) => updateSampler(track.id, { loop: v })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="label-xs">Reverse</span>
                <Switch
                  checked={s.reverse}
                  onCheckedChange={(v) => updateSampler(track.id, { reverse: v })}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="label-xs">One shot</span>
                <Switch
                  checked={s.oneShot}
                  onCheckedChange={(v) => updateSampler(track.id, { oneShot: v })}
                />
              </div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Play the trimmed sample from the on-screen keyboard, the piano roll or your MIDI
            controller — the root note plays it at its original speed and every other key pitches it
            up or down. Tempo sync uses Repitch (speed and pitch move together); use Time Stretch &
            Pitch to preview and apply a stretch that keeps pitch.
          </p>
        </>
      )}
      <Button
        variant={showKeyboard ? "secondary" : "outline"}
        aria-pressed={showKeyboard}
        onClick={() => setShowKeyboard((value) => !value)}
      >
        <Piano className="size-4" />
        {showKeyboard ? "Hide keyboard" : "Show keyboard"}
      </Button>
      {showKeyboard && (
        <section aria-label="Sampler keyboard" className="min-w-0 border-t border-border pt-3">
          <Keyboard
            {...(track ? { track } : {})}
            skinKey="sampler-keyboard"
            disabled={!s}
            onPlay={(midi) => {
              if (track && s) previewNote(track.id, midi, s.duration, true, undefined, true);
            }}
            onRelease={(midi) => {
              if (track) releaseNote(track.id, midi);
            }}
          />
        </section>
      )}
    </div>
  );
}
