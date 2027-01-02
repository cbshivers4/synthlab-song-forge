import { MpcButton, MpcMeter } from "./MpcHardware";
import { WaveformZoom, waveformFraction, useWaveformDetail } from "./WaveformZoom";
import { SampleExportButtons } from "./SampleExportButtons";
import { BypassButton } from "./HardwareBypass";
import { captureFromUrl } from "@/lib/synclab/sample-export";
import { getLocalFile } from "@/lib/synclab/local-files";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  AudioLines,
  Circle,
  Copy,
  Filter as FilterIcon,
  Grid2x2,
  Mic,
  Play,
  Piano,
  Scissors,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { openInOwnTab } from "@/lib/synclab/mic";
import {
  connectLineIn,
  lineConnected,
  openSampleSource,
  recordStream,
  SOURCE_LABEL,
  useSampleSource,
  deviceSystemSupport,
  systemConnected,
  connectSystemAudio,
  type SampleSource,
  recordedSampleName,
  setSampleSource,
} from "@/lib/synclab/sample-sources";
import { SampleSourcePicker } from "./SampleSourcePicker";
import { isPadFile, isPadVideo, PAD_FILE_ACCEPT, takeIsSilent } from "@/lib/synclab/pad-take";
import { useIsMobile } from "@/hooks/use-mobile";
import { Slider } from "@/components/ui/slider";
import { useStudio } from "@/lib/synclab/store";
import { getEngine } from "@/lib/synclab/audio-engine";
import { usePadSequencer } from "@/lib/synclab/use-pad-sequencer";
import { toast } from "sonner";
import {
  SkinControls,
  skinBackground,
  useImageDrag,
  useImageDrop,
} from "@/components/studio/SkinControls";
import { useSkin } from "@/lib/synclab/skins";
import { WaveformView } from "@/components/studio/WaveformView";
import { LiveWave } from "@/components/studio/LiveWave";
import { getPadBank, setPadBank, subscribePadBank, type SavedPad } from "@/lib/synclab/pad-session";
import { emptyPadSteps, makePad } from "@/lib/synclab/pad-make";
import { renderStarterSamples } from "@/lib/synclab/starter-samples";
import { renderLibrarySound } from "@/lib/synclab/sample-library";
import { SoundLibraryPicker } from "./SoundLibraryPicker";
import { MidiLearnButton } from "./MidiLearn";
import { Knob } from "./Knob";
import { MidiPadLearnBar, useMidiPads } from "./MidiPadLearn";
import { Keyboard } from "./Keyboard";
import { MultiPitchModeSwitch, MultiPitchPads } from "./MultiPitchPads";
import {
  DEFAULT_MULTI_PITCH,
  multiPitchVoiceKeys,
  notePitches,
  padPitches,
  type MultiPitchSettings,
} from "@/lib/synclab/multi-pitch";
import { qwertyEnabled } from "@/lib/synclab/qwerty";
import { NoteRepeatBar } from "./NoteRepeatBar";
import { PadSoundEditor } from "./PadSoundEditor";
import { GATE_HOLD_SECONDS, stopsOnRelease } from "@/lib/synclab/sampler-gate";

/** How long a latched pad loop may keep going round before it ends by itself. */
const LOOP_HOLD_SECONDS = 3600;
import {
  DEFAULT_NOTE_REPEAT,
  PAD_SOUND_RANGES,
  slotPad,
  clampSwing,
  createNoteRepeater,
  swungStepTime,
  type NoteRepeatSettings,
} from "@/lib/synclab/mpc-pad";
import { SavePadsDialog } from "./SavePadsDialog";
import { SaveSampleDialog } from "./SaveSampleDialog";
import { PadSampleTools } from "./PadSampleTools";
import { cropPadPeaks } from "@/lib/synclab/pad-chops";

const BANKS = ["A", "B", "C", "D"] as const;
/** Koala-style bank colors — each bank tints its loaded pads. */
const BANK_COLORS = [
  "hsl(187 85% 50%)",
  "hsl(38 95% 55%)",
  "hsl(330 80% 62%)",
  "hsl(95 70% 52%)",
] as const;
const BANK_HUES = [187, 38, 330, 95] as const;
/** Every pad gets its own colour so a full bank reads at a glance. */
const padColor = (bank: number, i: number) =>
  `hsl(${((BANK_HUES[bank] ?? 187) + i * 13) % 360} 85% 56%)`;
const PADS_PER_BANK = 16;
const STEPS = 16;
const KEYMAP = "1234qwerasdfzxcv".split("");
/** Typing key for each pad, laid out like the pads on screen (top row = 1 2 3 4). */
const PAD_KEYS = Array.from({ length: 16 }, (_, pad) => KEYMAP[slotPad(pad)] ?? "");
type MpcMode = "pads" | "sample" | "seq" | "chop" | "filter" | "padfx";
const MODES: { id: MpcMode; label: string }[] = [
  { id: "pads", label: "Pads" },
  { id: "sample", label: "Sample" },
  { id: "seq", label: "Sequence" },
  { id: "chop", label: "Chop" },
  { id: "filter", label: "Filter" },
  { id: "padfx", label: "Pad sound" },
];
type KnobPage = "trim" | "tune" | "filter";
const KNOB_PAGES: { id: KnobPage; label: string }[] = [
  { id: "trim", label: "Trim" },
  { id: "tune", label: "Tune" },
  { id: "filter", label: "Filter" },
];
/** What pads 1–4 do while SHIFT is on. */
const SHIFT_PAD_LABELS = ["FULL LEVEL", "KEYBOARD", "STARTER KIT", "NORMALIZE"];
let padFullLevel = false;
/** Phone: the whole hardware unit was asked for instead of the easy pads (kept while the app is open). */
let padFullUnit = false;

interface Pad extends SavedPad {
  name: string;
  url: string;
  duration: number;
  peaks: number[];
  start: number;
  end: number;
  gain: number;
  pitch: number;
  reverse: boolean;
  loop: boolean;
  oneShot: boolean;
  attack: number;
  release: number;
  /** 0 = no choke group, 1..4 = pads in the same group cut each other off */
  choke: number;
  steps: number[];
}

/** Multi pitch stays set while the app is open, so switching panels never turns it off. */
let padMultiPitch: MultiPitchSettings = DEFAULT_MULTI_PITCH;
/** Note Repeat and pattern swing also stay set while the app is open. */
let padNoteRepeat: NoteRepeatSettings = DEFAULT_NOTE_REPEAT;
let padPatternSwing = 50;

/** Sound settings a pad passes to the engine (everything except its sample and trim). */
const padSoundOptions = (pad: Pad) => ({
  gain: pad.gain,
  pitch: pad.pitch,
  fine: pad.fine,
  pan: pad.pan,
  loop: pad.loop,
  reverse: pad.reverse,
  oneShot: pad.oneShot,
  attack: pad.attack,
  decay: pad.decay,
  sustain: pad.sustain,
  release: pad.release,
  fadeIn: pad.fadeIn,
  fadeOut: pad.fadeOut,
  filterType: pad.filterType,
  cutoff: pad.cutoff,
  resonance: pad.resonance,
  filterEnv: pad.filterEnv,
  filterDecay: pad.filterDecay,
  pitchEnv: pad.pitchEnv,
  pitchDecay: pad.pitchDecay,
  velSens: pad.velSens,
  velFilter: pad.velFilter,
  sampleBpm: pad.sampleBpm,
  syncToBpm: pad.syncToBpm,
});

const emptySteps = emptyPadSteps;

function Row({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between">
        <span className="label-xs">{label}</span>
        <span className="font-mono text-[10px] text-primary">{value}</span>
      </div>
      {children}
    </div>
  );
}

/** Waveform of one pad with draggable trim handles. */
function PadWave({
  pad,
  color,
  onChange,
  manual,
}: {
  pad: Pad;
  color: string;
  onChange: (p: Partial<Pad>) => void;
  manual: boolean;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [drag, setDrag] = useState<"start" | "end" | number | null>(null);
  const peaks = useWaveformDetail(pad.url, pad.peaks);

  const move = (e: ReactPointerEvent) => {
    if (drag === null) return;
    const boxEl = ref.current;
    if (!boxEl) return;
    const f = waveformFraction(boxEl, e.clientX, e.clientY);
    if (typeof drag === "number") {
      const slices = [...(pad.slices ?? [])];
      slices[drag] = Math.min(
        (slices[drag + 1] ?? pad.end) - 0.002,
        Math.max((slices[drag - 1] ?? pad.start) + 0.002, f),
      );
      onChange({ slices });
    } else if (drag === "start") onChange({ start: Math.min(f, pad.end - 0.002) });
    else onChange({ end: Math.max(f, pad.start + 0.002) });
  };

  return (
    <WaveformZoom duration={pad.duration} label="Pad sample">
      <div
        ref={ref}
        className="relative h-28 w-full touch-none overflow-hidden rounded-lg border border-border bg-surface-2/60"
        aria-label="Pad sample chop waveform"
        onPointerDown={(e) => {
          if (!manual || e.target !== e.currentTarget) return;
          const at = waveformFraction(e.currentTarget, e.clientX, e.clientY);
          if (at <= pad.start + 0.002 || at >= pad.end - 0.002) return;
          onChange({
            slices: [...new Set([pad.start, ...(pad.slices ?? []), at])].sort((a, b) => a - b),
          });
        }}
        onPointerMove={move}
        onPointerUp={() => setDrag(null)}
        onPointerCancel={() => setDrag(null)}
      >
        <div className="pointer-events-none absolute inset-0">
          <WaveformView peaks={peaks} color="var(--display-wave)" label="Pad waveform" />
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 left-0 bg-background/70"
          style={{ width: `${pad.start * 100}%` }}
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 bg-background/70"
          style={{ width: `${(1 - pad.end) * 100}%` }}
        />
        {(pad.slices ?? []).map(
          (at, i) =>
            at > pad.start &&
            at < pad.end && (
              <div
                key={i}
                role="slider"
                tabIndex={0}
                aria-label={`Pad cut ${i + 1}`}
                aria-valuenow={Math.round(at * 100)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="absolute inset-y-0 z-20 w-5 -translate-x-1/2 cursor-col-resize"
                style={{ left: `${at * 100}%` }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDrag(i);
                }}
                onDoubleClick={() =>
                  onChange({ slices: pad.slices?.filter((_, index) => index !== i) })
                }
                onKeyDown={(e) => {
                  if (e.key === "Delete" || e.key === "Backspace") {
                    e.preventDefault();
                    e.stopPropagation();
                    onChange({ slices: pad.slices?.filter((_, index) => index !== i) });
                  }
                  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    e.preventDefault();
                    e.stopPropagation();
                    const slices = [...(pad.slices ?? [])];
                    slices[i] = Math.max(
                      (slices[i - 1] ?? pad.start) + 0.002,
                      Math.min(
                        (slices[i + 1] ?? pad.end) - 0.002,
                        at + (e.key === "ArrowLeft" ? -0.005 : 0.005),
                      ),
                    );
                    onChange({ slices });
                  }
                }}
              >
                <span className="absolute inset-y-0 left-1/2 w-0.5 bg-destructive" />
                <span className="absolute bottom-1 left-1/2 size-2 -translate-x-1/2 bg-destructive" />
              </div>
            ),
        )}
        {(["start", "end"] as const).map((h) => (
          <div
            key={h}
            role="slider"
            tabIndex={0}
            aria-label={h === "start" ? "Trim start" : "Trim end"}
            aria-valuenow={Math.round((h === "start" ? pad.start : pad.end) * 100)}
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
                onChange({ start: Math.min(Math.max(0, pad.start + d), pad.end - 0.002) });
              else onChange({ end: Math.max(Math.min(1, pad.end + d), pad.start + 0.002) });
            }}
            className="absolute inset-y-0 z-10 w-3 -translate-x-1/2 cursor-col-resize"
            style={{ left: `${(h === "start" ? pad.start : pad.end) * 100}%` }}
          >
            <span
              className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2"
              style={{ backgroundColor: color }}
            />
            <span
              className="absolute top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-sm"
              style={{ backgroundColor: color }}
            />
          </div>
        ))}
      </div>
    </WaveformZoom>
  );
}

export function PadSampler() {
  const { tracks, transport, addTrack, select, captureNote, updateTrack, setTransport } =
    useStudio();
  const [mode, setMode] = useState<MpcMode>("pads");
  const isMobile = useIsMobile();
  const [fullUnit, setFullUnitState] = useState(() => padFullUnit);
  const setFullUnit = (on: boolean) => {
    padFullUnit = on;
    setFullUnitState(on);
  };
  /** Phones open on the easy pads: every pad on screen, hold one to sample into it. */
  const easy = isMobile && !fullUnit;
  const easyRef = useRef(easy);
  easyRef.current = easy;
  const [shift, setShift] = useState(false);
  const [page, setPage] = useState<KnobPage>("trim");
  const [fullLevel, setFullLevelState] = useState(() => padFullLevel);
  const fullLevelRef = useRef(fullLevel);
  fullLevelRef.current = fullLevel;
  const setFullLevel = (on: boolean) => {
    padFullLevel = on;
    setFullLevelState(on);
  };
  const tapsRef = useRef<number[]>([]);
  const [pads, setPadsState] = useState<Record<number, Pad>>(() => getPadBank());
  const setPads: typeof setPadsState = useCallback((next) => {
    setPadsState((current) => {
      const value = typeof next === "function" ? next(current) : next;
      setPadBank(value);
      return value;
    });
  }, []);
  const [bank, setBank] = useState(0);
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [sel, setSel] = useState(0);
  const [manualCuts, setManualCuts] = useState(false);
  const [hit, setHit] = useState<number | null>(null);
  const [seqOn, setSeqOn] = useState(false);
  const [step, setStep] = useState(0);
  const [liveRec, setLiveRec] = useState(false);
  const [micOn, setMicOn] = useState(false);
  /** hold-to-record mode: press a pad to record, release to keep the take */
  const [armRec, setArmRec] = useState(false);
  const [recPad, setRecPad] = useState<number | null>(null);
  /** live microphone stream shown as a moving wave while a pad records */
  const [recStream, setRecStream] = useState<MediaStream | null>(null);
  /** pad currently held down and sounding */
  const [playing, setPlaying] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [trackId, setTrackId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const targetRef = useRef<number>(0);
  const recRef = useRef<{
    stop: () => Promise<Blob>;
    release: () => void;
    pad: number;
    source: SampleSource;
  } | null>(null);
  const { source: chosenSource } = useSampleSource();
  const holdRef = useRef<{ pad: number; active: boolean; at: number } | null>(null);
  const voiceTrackRef = useRef<string | null>(null);
  const padsRef = useRef(pads);
  padsRef.current = pads;
  /** Held pads sweep a playhead across their pad waveform: pad id → press time. */
  const holdsRef = useRef<Map<number, number>>(new Map());
  const [sweep, setSweep] = useState<Record<number, number>>({});
  const [sweeping, setSweeping] = useState(false);
  const startSweep = useCallback((id: number) => {
    holdsRef.current.set(id, performance.now());
    setSweeping(true);
  }, []);
  const endSweep = useCallback((id: number) => {
    if (!holdsRef.current.delete(id)) return;
    setSweep((s) => {
      if (!(id in s)) return s;
      const n = { ...s };
      delete n[id];
      return n;
    });
    if (!holdsRef.current.size) setSweeping(false);
  }, []);
  // 20 fps display timer — only while a pad is actually held, never on the audio path.
  useEffect(() => {
    if (!sweeping) return;
    const timer = window.setInterval(() => {
      const now = performance.now();
      const next: Record<number, number> = {};
      for (const [id, t0] of holdsRef.current) {
        const pad = padsRef.current[id];
        if (!pad) continue;
        const span = Math.max(0.02, pad.duration * (pad.end - pad.start));
        const rate = Math.pow(2, (pad.pitch || 0) / 12);
        let p = (((now - t0) / 1000) * rate) / span;
        p = pad.loop ? p - Math.floor(p) : Math.min(1, p);
        next[id] = p;
      }
      setSweep(next);
    }, 50);
    return () => window.clearInterval(timer);
  }, [sweeping]);
  /** Undo / redo for pad edits: one step per gesture (changes within 0.6 s count as one). */
  const historyRef = useRef<{
    undo: Record<number, SavedPad>[];
    redo: Record<number, SavedPad>[];
    last: Record<number, SavedPad> | null;
    at: number;
    silent: boolean;
  }>({ undo: [], redo: [], last: null, at: 0, silent: false });
  useEffect(() => {
    const h = historyRef.current;
    h.last = getPadBank();
    return subscribePadBank((next) => {
      setPadsState(next as Record<number, Pad>);
      if (h.silent) h.silent = false;
      else if (h.last) {
        const now = performance.now();
        if (now - h.at > 600) {
          h.undo.push(h.last);
          if (h.undo.length > 20) h.undo.shift();
        }
        h.redo = [];
        h.at = now;
      }
      h.last = next;
    });
  }, []);
  const stepHistory = (dir: "undo" | "redo") => {
    const h = historyRef.current;
    const from = dir === "undo" ? h.undo : h.redo;
    const to = dir === "undo" ? h.redo : h.undo;
    const target = from.pop();
    if (!target) {
      toast(dir === "undo" ? "Nothing to undo on the pads" : "Nothing to redo on the pads");
      return;
    }
    if (h.last) to.push(h.last);
    h.silent = true;
    h.at = 0;
    getEngine().stopSamples(voiceTrackRef.current ?? undefined);
    loopingRef.current.clear();
    setPadBank(target);
  };
  const stepRef = useRef(0);
  /** Pads whose LOOP is latched on: they keep going round until pressed again. */
  const loopingRef = useRef<Set<number>>(new Set());
  const [looping, setLooping] = useState<number[]>([]);
  const setLoopLatch = useCallback(
    (i: number | null, on: boolean) => {
      const set = loopingRef.current;
      if (i === null) {
        if (!set.size) return;
        for (const id of set) endSweep(id);
        set.clear();
      } else if (on) set.add(i);
      else if (set.delete(i)) endSweep(i);
      else return;
      setLooping([...set]);
    },
    [endSweep],
  );
  const liveRef = useRef(liveRec);
  liveRef.current = liveRec;
  useEffect(
    () => () => {
      const current = recRef.current;
      if (!current) return;
      recRef.current = null;
      void current.stop();
      current.release();
    },
    [],
  );

  /** The mixer channel every pad plays through. */
  const ensureTrack = useCallback(() => {
    if (trackId && tracks.some((t) => t.id === trackId)) {
      voiceTrackRef.current = trackId;
      return trackId;
    }
    const existing = tracks.find((t) => t.kind === "sampler" && t.name === "PAD SAMPLER");
    if (existing) {
      setTrackId(existing.id);
      voiceTrackRef.current = existing.id;
      return existing.id;
    }
    const id = addTrack("sampler", "PAD SAMPLER", undefined, { keepPanel: true });
    setTrackId(id);
    voiceTrackRef.current = id;
    select(id);
    return id;
  }, [addTrack, select, trackId, tracks]);

  const index = (i: number) => bank * PADS_PER_BANK + i;
  const selPad = pads[sel];

  /** Poly pads get a fresh voice per hit so repeats ring over each other; mono pads reuse one. */
  const polyKeysRef = useRef<Map<number, string[]>>(new Map());
  const polyCountRef = useRef(0);
  const padVoiceKey = (i: number, pad: Pad) => {
    if (pad.choke) return `choke${pad.choke}`;
    if (!pad.poly) return `pad${i}`;
    const key = `pad${i}~${polyCountRef.current++}`;
    const keys = polyKeysRef.current.get(i) ?? [];
    keys.push(key);
    polyKeysRef.current.set(i, keys.slice(-32));
    return key;
  };

  const trigger = useCallback(
    (
      i: number,
      velocity = 1,
      when?: number,
      midi = 60,
      region?: { start: number; end: number },
      /** own voice for keyboard notes, so letting go of one key leaves the others */
      voice?: string,
      /** how long a looping sound may keep going round (without it a loop plays just once) */
      hold?: number,
    ) => {
      const pad = padsRef.current[i];
      if (!pad) return;
      // A muted pad stays loaded but makes no sound (preview from the edit panel still plays).
      if (pad.mute && !region) return;
      const id = ensureTrack();
      const engine = getEngine();
      const delay = Math.max(
        0,
        ((when ?? engine.init().currentTime) - engine.init().currentTime) * 1000,
      );
      engine.playSample(
        id,
        {
          url: pad.url,
          start: region?.start ?? pad.start,
          end: region?.end ?? pad.end,
          rootNote: 60,
          ...padSoundOptions(pad),
        },
        midi,
        hold,
        velocity,
        when,
        voice ?? padVoiceKey(i, pad),
      );
      // While the transport records, drop the hit into the sampler track's take on the timeline
      // at the moment it sounds (Note Repeat and patterns queue hits a little ahead).
      if (!region) {
        if (delay < 10) captureNote(id, midi, velocity);
        else window.setTimeout(() => captureNote(id, midi, velocity), delay);
      }
      window.setTimeout(() => {
        setHit(i);
        window.setTimeout(() => setHit((h) => (h === i ? null : h)), 120);
      }, delay);
      if (!region && liveRef.current && delay < 10) {
        const s = stepRef.current;
        setPads((p) => {
          const target = p[i];
          if (!target) return p;
          const steps = target.steps.slice();
          steps[s] = 1;
          return { ...p, [i]: { ...target, steps } };
        });
      }
    },
    [captureNote, ensureTrack],
  );
  const [multi, setMultiState] = useState<MultiPitchSettings>(() => padMultiPitch);
  const multiRef = useRef(multi);
  multiRef.current = multi;
  const multiOn = multi.mode !== "off";
  const setMulti = useCallback((next: MultiPitchSettings) => {
    padMultiPitch = next;
    setMultiState(next);
    const id = voiceTrackRef.current;
    if (id) getEngine().stopSamples(id);
  }, []);
  /** Plays the multi pitch sound at the given semitone offsets (one for SPREAD, a chord for CHORD). */
  const playPitches = useCallback(
    (voice: string, pitches: number[], velocity = 1, when?: number) => {
      const m = multiRef.current;
      const pad = padsRef.current[m.source];
      if (!pad || !pitches.length) return;
      const id = ensureTrack();
      const engine = getEngine();
      const keys = multiPitchVoiceKeys(voice);
      const delay = Math.max(
        0,
        ((when ?? engine.init().currentTime) - engine.init().currentTime) * 1000,
      );
      pitches.forEach((p, k) => {
        engine.playSample(
          id,
          { url: pad.url, start: pad.start, end: pad.end, rootNote: 60, ...padSoundOptions(pad) },
          60 + p,
          undefined,
          velocity,
          when,
          keys[k],
        );
        if (delay < 10) captureNote(id, 60 + p, velocity);
        else window.setTimeout(() => captureNote(id, 60 + p, velocity), delay);
      });
      setHit(m.source);
      window.setTimeout(() => setHit((h) => (h === m.source ? null : h)), 120);
    },
    [captureNote, ensureTrack],
  );
  const firePitches = useCallback(
    (pad: number, velocity = 1, when?: number) =>
      playPitches(`mp${pad}`, padPitches(pad, multiRef.current), velocity, when),
    [playPitches],
  );

  /* Note Repeat: holding a pad keeps hitting it at the chosen rate and swing. */
  const [repeat, setRepeatState] = useState<NoteRepeatSettings>(() => padNoteRepeat);
  const repeatRef = useRef(repeat);
  repeatRef.current = repeat;
  const setRepeat = (next: NoteRepeatSettings) => {
    padNoteRepeat = next;
    setRepeatState(next);
    if (!next.on) repeaterRef.current?.releaseAll();
  };
  const fireRef = useRef<(id: string, when: number, velocity: number) => void>(() => {});
  fireRef.current = (key, when, velocity) => {
    const [kind, n] = key.split(":");
    if (kind === "mp") firePitches(Number(n), velocity, when);
    else trigger(Number(n), velocity, when);
  };
  const repeaterRef = useRef<ReturnType<typeof createNoteRepeater> | null>(null);
  if (!repeaterRef.current)
    repeaterRef.current = createNoteRepeater({
      now: () => getEngine().init().currentTime,
      bpm: () => getEngine().tempo || 120,
      settings: () => repeatRef.current,
      fire: (key, when, velocity) => fireRef.current(key, when, velocity),
    });
  useEffect(() => () => repeaterRef.current?.releaseAll(), []);
  /** Press a pad (absolute pad id): one hit, or repeating hits while Note Repeat is on. */
  const pressPad = (i: number, hitVelocity = 1): boolean => {
    // Full Level: every hit plays at full strength, however softly the pad was struck.
    const velocity = fullLevelRef.current ? 1 : hitVelocity;
    const pad = padsRef.current[i];
    if (pad?.loop && !pad.mute && !repeatRef.current.on) {
      // LOOP latches: the first press starts the sound going round, the next press stops it.
      const id = voiceTrackRef.current ?? trackId;
      const engine = getEngine();
      const keys = [
        pad.choke ? `choke${pad.choke}` : `pad${i}`,
        ...(polyKeysRef.current.get(i) ?? []),
      ];
      if (loopingRef.current.has(i) && id && keys.some((k) => engine.hasVoiceKey(id, k))) {
        for (const k of keys) engine.releaseVoiceKey(id, k);
        polyKeysRef.current.delete(i);
        setLoopLatch(i, false);
        return false;
      }
      // A pad in the same mute group is cut off by this one, so it is no longer looping.
      if (pad.choke)
        for (const other of [...loopingRef.current])
          if (other !== i && padsRef.current[other]?.choke === pad.choke)
            setLoopLatch(other, false);
      setLoopLatch(i, true);
      trigger(i, velocity, undefined, 60, undefined, undefined, LOOP_HOLD_SECONDS);
      return true;
    }
    if (repeatRef.current.on) repeaterRef.current?.press(`pad:${i}`, velocity);
    else trigger(i, velocity);
    return true;
  };
  const pressMulti = (pad: number, hitVelocity = 1) => {
    const velocity = fullLevelRef.current ? 1 : hitVelocity;
    if (repeatRef.current.on) repeaterRef.current?.press(`mp:${pad}`, velocity);
    else firePitches(pad, velocity);
  };
  const releaseMulti = useCallback((pad: number) => {
    repeaterRef.current?.release(`mp:${pad}`);
    const id = voiceTrackRef.current;
    if (!id) return;
    // One-shot sounds keep ringing after you let go, like the normal pads.
    const src = padsRef.current[multiRef.current.source];
    if (!stopsOnRelease(src)) return;
    for (const key of multiPitchVoiceKeys(`mp${pad}`)) getEngine().releaseVoiceKey(id, key);
  }, []);
  const padMidi = useMidiPads(
    "pad-sampler",
    16,
    (i, velocity) =>
      multiRef.current.mode !== "off" ? pressMulti(i, velocity) : pressPad(index(i), velocity),
    (i) => {
      if (multiRef.current.mode !== "off") releaseMulti(i);
      else releasePad(index(i));
    },
  );

  const [swing, setSwingState] = useState(() => padPatternSwing);
  const swingRef = useRef(swing);
  swingRef.current = swing;
  const setSwing = (v: number) => {
    padPatternSwing = clampSwing(Math.round(v));
    setSwingState(padPatternSwing);
  };

  /* pad step sequencer */
  usePadSequencer(
    seqOn,
    transport.bpm,
    STEPS,
    stepRef.current,
    (scheduledStep, nextTime, stepDuration) => {
      // MPC swing pushes every second 16th later; the grid itself stays straight.
      const at =
        nextTime +
        swungStepTime(scheduledStep % 2, stepDuration, swingRef.current) -
        (scheduledStep % 2) * stepDuration;
      for (const [key, pad] of Object.entries(padsRef.current)) {
        const velocity = pad.steps[scheduledStep] ?? 0;
        if (velocity > 0) trigger(Number(key), velocity, at);
      }
      return at;
    },
    (scheduledStep) => {
      stepRef.current = scheduledStep;
      setStep(scheduledStep);
    },
  );

  /* computer keyboard pads */
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (showKeyboard && qwertyEnabled()) return;
      const el = e.target as HTMLElement | null;
      if (
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        el?.tagName === "INPUT" ||
        el?.tagName === "TEXTAREA" ||
        el?.isContentEditable
      )
        return;
      const k = KEYMAP.indexOf(e.key.toLowerCase());
      if (k < 0) return;
      // Claim the key so the typing-keys instrument doesn't also play (and record) it.
      e.preventDefault();
      // A held key auto-repeats; only the first press is a hit (Note Repeat does its own timing).
      if (e.repeat) return;
      if (multiRef.current.mode !== "off") pressMulti(k);
      else pressPad(index(slotPad(k)));
    };
    const up = (e: KeyboardEvent) => {
      const k = KEYMAP.indexOf(e.key.toLowerCase());
      if (k < 0) return;
      if (multiRef.current.mode !== "off") releaseMulti(k);
      else releasePad(index(slotPad(k)));
    };
    // capture phase: pads win over the global typing keys, so one press = one note
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
    };
  });

  /** Stop just one pad's voice (and its choke group) without touching the others. */
  const stopPad = useCallback(
    (i: number) => {
      const pad = padsRef.current[i];
      const id = voiceTrackRef.current ?? trackId;
      if (!pad || !id) return;
      getEngine().stopVoiceKey(id, `pad${i}`);
      for (const key of polyKeysRef.current.get(i) ?? []) getEngine().stopVoiceKey(id, key);
      polyKeysRef.current.delete(i);
      if (pad.choke) getEngine().stopVoiceKey(id, `choke${pad.choke}`);
      setLoopLatch(i, false);
    },
    [trackId, setLoopLatch],
  );
  /** Letting go of a pad: Note Repeat stops, and Gate (or looping) pads fade out through their release. */
  const releasePad = (i: number) => {
    repeaterRef.current?.release(`pad:${i}`);
    // A latched loop keeps going round after you let go; pressing the pad again stops it.
    if (loopingRef.current.has(i)) return;
    const pad = padsRef.current[i];
    const id = voiceTrackRef.current ?? trackId;
    if (!pad || !id || !stopsOnRelease(pad)) return;
    const engine = getEngine();
    engine.releaseVoiceKey(id, `pad${i}`);
    for (const key of polyKeysRef.current.get(i) ?? []) engine.releaseVoiceKey(id, key);
    polyKeysRef.current.delete(i);
    if (pad.choke) engine.releaseVoiceKey(id, `choke${pad.choke}`);
  };
  /** Letting go of a keyboard key on the pads keyboard (Gate sounds stop). */
  const releaseKey = (midi: number) => {
    const id = voiceTrackRef.current ?? trackId;
    if (!id) return;
    const multiOnNow = multiRef.current.mode !== "off";
    const src = multiOnNow ? padsRef.current[multiRef.current.source] : padsRef.current[sel];
    if (!stopsOnRelease(src)) return;
    const keys = multiOnNow ? multiPitchVoiceKeys(`mpkey${midi}`) : [`padkey${midi}`];
    for (const key of keys) getEngine().releaseVoiceKey(id, key);
  };

  const loadInto = async (i: number, file: File | undefined) => {
    if (!file) return;
    if (!isPadFile(file)) {
      toast.error("That file has no sound to load", {
        description:
          "Choose an MP3, WAV, AIFF, M4A, OGG or FLAC file, or an MP4/MOV screen recording.",
      });
      return;
    }
    ensureTrack();
    let loaded: Awaited<ReturnType<ReturnType<typeof getEngine>["loadSampleFile"]>>;
    try {
      loaded = await getEngine().loadSampleFile(file, file.name.replace(/\.[^.]+$/, ""));
    } catch {
      toast.error("That file couldn't be read", {
        description: isPadVideo(file)
          ? "This video's sound can't be opened here. Try a shorter screen recording."
          : "Try another file, or convert it to MP3 or WAV first.",
      });
      return;
    }
    if (takeIsSilent(loaded.peaks)) {
      toast.error("That file is silent", {
        description: isPadVideo(file)
          ? "The screen recording has no sound. Record again with the phone's sound turned up and not on silent."
          : "Nothing can be heard in it, so the pad was left as it was.",
      });
      return;
    }
    setPadBank({ ...getPadBank(), [i]: makePad(loaded) });
    setSel(i);
    toast.success(`${loaded.name ?? file.name} loaded on the pad`, {
      description: "Tap the pad to play it.",
    });
  };

  const patch = (i: number, next: Partial<Pad>) => {
    const current = padsRef.current[i];
    if (!current) return;
    const updated = { ...current, ...next };
    setPads((p) => (p[i] ? { ...p, [i]: { ...(p[i] as Pad), ...next } } : p));
    if ("filterType" in next || "cutoff" in next || "resonance" in next) {
      const id = voiceTrackRef.current ?? trackId;
      if (id) {
        const keys = [`pad${i}`, ...(polyKeysRef.current.get(i) ?? [])];
        if (updated.choke) keys.push(`choke${updated.choke}`);
        getEngine().updateSampleFilter(id, keys, updated);
      }
    }
  };

  const clearPad = (i: number) => {
    stopPad(i);
    setPads((p) => {
      const n = { ...p };
      delete n[i];
      return n;
    });
  };

  /** The source to record from: a saved "Computer sound" choice falls back to the mic where sharing is impossible. */
  const recSource = (): SampleSource =>
    chosenSource === "system" && !deviceSystemSupport().ok ? "mic" : chosenSource;

  /* record straight into a pad from the chosen source (mic, computer sound or SYNCLAB's own mix) */
  const startMic = async (i: number, which: SampleSource = recSource()) => {
    const res = await openSampleSource(which, "pad-sampler");
    if ("error" in res) {
      toast.error(`${SOURCE_LABEL[which]} not available`, {
        description: res.error,
        duration: 3000,
        ...(res.canOpenTab ? { action: { label: "Open in tab", onClick: openInOwnTab } } : {}),
      });
      return;
    }
    const { stop } = recordStream(res.stream);
    recRef.current = { stop, release: res.release, pad: i, source: which };
    setMicOn(true);
    setRecStream(res.stream);
  };

  const stopMic = async () => {
    const r = recRef.current;
    if (!r) return;
    recRef.current = null;
    const blob = await r.stop();
    r.release();
    setMicOn(false);
    setRecStream(null);
    if (!blob.size) {
      toast.error("Nothing was recorded", {
        description: "The phone gave no sound. Hold the pad a little longer and try again.",
      });
      return;
    }
    ensureTrack();
    try {
      const loaded = await getEngine().loadSampleFile(
        blob,
        recordedSampleName(r.source, (r.pad % PADS_PER_BANK) + 1),
      );
      if (takeIsSilent(loaded.peaks)) {
        toast.error("That recording was silent", {
          description:
            r.source === "mic"
              ? "The microphone heard nothing. A phone pauses YouTube and other apps while SYNCLAB records, so screen-record the video, then use Load file to put it on a pad."
              : r.source === "studio"
                ? "SYNCLAB wasn't playing. Press PLAY, then hold the pad again."
                : "No sound came in. Start the music, check the level, then hold the pad again.",
        });
        return;
      }
      setPadBank({ ...getPadBank(), [r.pad]: makePad(loaded) });
    } catch {
      toast.error("That recording couldn't be read", {
        description: "Try recording a little longer, then try again.",
      });
    }
    // Stay on the pad grid — only open the pad's detail view when the user taps the pad.
  };

  /** Throw away a take that is too short to be a sound, and say how holding works on the easy pads. */
  const discardRec = async () => {
    const r = recRef.current;
    recRef.current = null;
    if (r) {
      await r.stop().catch(() => null);
      r.release();
    }
    setMicOn(false);
    setRecStream(null);
    if (easyRef.current)
      toast("Hold the pad down to record", {
        id: "pad-hold-hint",
        description: "Keep your finger on the pad while the sound plays, then let go.",
      });
  };

  /** press and hold a pad to record into it, release to stop */
  const beginHold = async (i: number) => {
    if (recRef.current || holdRef.current) return;
    if (recSource() === "system" && !systemConnected()) {
      // The share picker would interrupt the hold — connect first, then hold again to record.
      const c = await connectSystemAudio();
      if (c.ok)
        toast.success("Computer sound connected", {
          description: "Now hold a pad to record what's playing.",
        });
      else
        toast.error("Computer sound not connected", {
          description: c.error,
          duration: 3000,
          ...(c.canOpenTab ? { action: { label: "Open in tab", onClick: openInOwnTab } } : {}),
        });
      return;
    }
    if (recSource() === "line" && !lineConnected()) {
      // The permission prompt would interrupt the hold — connect first, then hold again.
      const c = await connectLineIn();
      if (c.ok)
        toast.success("Player connected", {
          description: "Play the record or CD, then hold a pad to sample it.",
        });
      else
        toast.error("Player not connected", {
          description: c.error,
          duration: 3000,
          ...(c.canOpenTab ? { action: { label: "Open in tab", onClick: openInOwnTab } } : {}),
        });
      return;
    }
    holdRef.current = { pad: i, active: true, at: performance.now() };
    setRecPad(i);
    await startMic(i);
    if (!recRef.current) {
      // microphone refused — clear the hold so the next press can try again
      holdRef.current = null;
      setRecPad(null);
      return;
    }
    if (!holdRef.current?.active) {
      // The finger left before recording could start (a quick tap, or the permission prompt):
      // nothing useful was captured, so drop it instead of loading a blip onto the pad.
      setRecPad(null);
      await discardRec();
    }
  };

  const endHold = () => {
    if (!holdRef.current) return;
    // A tap is not a recording: anything shorter than a third of a second is dropped.
    const brief = performance.now() - holdRef.current.at < 300;
    holdRef.current.active = false;
    holdRef.current = null;
    setRecPad(null);
    if (recRef.current) void (brief ? discardRec() : stopMic());
  };

  /** What the easy pads record from; a "Computer sound" choice becomes the mic where phones block it. */
  const easySource = recSource();

  const filled = useMemo(() => Object.keys(pads).length, [pads]);

  /** which pad the big waveform monitor is showing */
  const monitorId = playing ?? recPad ?? sel;
  const skin = useSkin("sampler");
  const imageDrag = useImageDrag("sampler", skin);
  const drop = useImageDrop("sampler");
  const monitorSample = pads[monitorId];
  const monitorPad = monitorSample
    ? {
        pad: monitorSample,
        color: padColor(Math.floor(monitorId / PADS_PER_BANK), monitorId % PADS_PER_BANK),
      }
    : null;

  const padTrack = tracks.find(
    (t) => t.id === trackId || (t.kind === "sampler" && t.name === "PAD SAMPLER"),
  );
  const padLabel = `${BANKS[Math.floor(sel / PADS_PER_BANK)]}${(sel % PADS_PER_BANK) + 1}`;
  const loadStarters = async () => {
    ensureTrack();
    const starters = await renderStarterSamples();
    const current = getPadBank();
    const empties: number[] = [];
    for (let i = 0; i < PADS_PER_BANK && empties.length < starters.length; i++)
      if (!current[i]) empties.push(i);
    if (!empties.length) {
      toast("Bank A is full", {
        description: "Clear a pad or switch banks — starter samples load onto bank A's empty pads.",
      });
      return;
    }
    const next = { ...current };
    for (let s = 0; s < empties.length; s++) {
      const st = starters[s]!;
      const loaded = await getEngine().loadSampleFile(st.blob, st.name);
      next[empties[s]!] = makePad(loaded);
    }
    setPadBank(next);
    toast.success(`Loaded ${empties.length} starter samples`, {
      description:
        "Kick, snare, clap, hats, rim, shaker and tom — real synthesized audio on bank A.",
    });
  };
  const normalizeSel = () => {
    if (!selPad) {
      toast("Pick a loaded pad first");
      return;
    }
    (() => {
      const peak = getEngine().samplePeak(selPad.url, selPad.start, selPad.end);
      if (!(peak > 0)) {
        toast("Nothing to normalize", {
          description: "This pad's trimmed part is silent or not loaded yet — play it once first.",
        });
        return;
      }
      const gain = Math.min(2, 0.89 / peak);
      patch(sel, { gain: Math.round(gain * 100) / 100 });
      toast.success("Pad normalized to −1 dB", {
        description:
          gain >= 2
            ? "Level set to the 200% maximum — the sample is very quiet."
            : `Level ${Math.round(gain * 100)}%`,
      });
    })();
  };
  /** SHIFT + pads 1–4. */
  const shiftPad = (i: number) => {
    setShift(false);
    if (i === 0) {
      setFullLevel(!fullLevelRef.current);
      toast(fullLevelRef.current ? "Full Level off" : "Full Level on", {
        description: "With Full Level on, every pad hit plays at full strength.",
      });
    } else if (i === 1) setShowKeyboard((v) => !v);
    else if (i === 2) void loadStarters();
    else normalizeSel();
  };
  /** A button with a second function: the SHIFT one runs once, then SHIFT lets go. */
  const withShift = (plain: () => void, shifted?: () => void) => () => {
    if (shift && shifted) {
      setShift(false);
      shifted();
    } else plain();
  };
  const needPad = (run: (pad: Pad) => void) => () => {
    if (selPad) run(selPad);
    else toast(`Pad ${padLabel} is empty`, { description: "Load or record a sound on it first." });
  };
  const tapTempo = () => {
    const now = performance.now();
    const taps = tapsRef.current.filter((t) => now - t < 2000);
    taps.push(now);
    tapsRef.current = taps.slice(-5);
    const list = tapsRef.current;
    if (list.length < 2) return;
    const gap = (list[list.length - 1]! - list[0]!) / (list.length - 1);
    setTransport({ bpm: Math.max(40, Math.min(240, Math.round(60000 / gap))) });
  };
  const copySel = needPad(() => {
    const free = Array.from({ length: PADS_PER_BANK }, (_, i) => index(i)).find((i) => !pads[i]);
    if (free === undefined) {
      toast("Bank is full", { description: "Switch to another bank to copy this pad." });
      return;
    }
    setPads((p) => ({ ...p, [free]: { ...(p[sel] as Pad), steps: emptySteps() } }));
    setSel(free);
  });
  const selectStep = (dir: number) => {
    const next = (((sel + dir) % 64) + 64) % 64;
    setSel(next);
    setBank(Math.floor(next / PADS_PER_BANK));
  };
  const range = (key: keyof typeof PAD_SOUND_RANGES) => PAD_SOUND_RANGES[key];
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  /** The three knobs follow the screen page and always edit the selected pad. */
  const knobs: {
    label: string;
    value: number;
    min: number;
    max: number;
    step: number;
    text: string;
    set: (v: number) => void;
  }[] = !selPad
    ? []
    : page === "trim"
      ? [
          {
            label: "START",
            value: selPad.start,
            min: 0,
            max: 1,
            step: 0.001,
            text: pct(selPad.start),
            set: (v) => patch(sel, { start: Math.max(0, Math.min(v, selPad.end - 0.005)) }),
          },
          {
            label: "END",
            value: selPad.end,
            min: 0,
            max: 1,
            step: 0.001,
            text: pct(selPad.end),
            set: (v) => patch(sel, { end: Math.min(1, Math.max(v, selPad.start + 0.005)) }),
          },
          {
            label: "LEVEL",
            value: selPad.gain,
            min: 0,
            max: 2,
            step: 0.01,
            text: pct(selPad.gain),
            set: (v) => patch(sel, { gain: v }),
          },
        ]
      : page === "tune"
        ? [
            {
              label: "TUNE",
              value: selPad.pitch,
              min: range("pitch")[0],
              max: range("pitch")[1],
              step: 1,
              text: `${selPad.pitch > 0 ? "+" : ""}${selPad.pitch} st`,
              set: (v) => patch(sel, { pitch: v }),
            },
            {
              label: "FINE",
              value: selPad.fine ?? 0,
              min: -100,
              max: 100,
              step: 1,
              text: `${Math.round(selPad.fine ?? 0)} ct`,
              set: (v) => patch(sel, { fine: v }),
            },
            {
              label: "PAN",
              value: selPad.pan ?? 0,
              min: -1,
              max: 1,
              step: 0.01,
              text:
                Math.abs(selPad.pan ?? 0) < 0.01
                  ? "C"
                  : `${(selPad.pan ?? 0) < 0 ? "L" : "R"}${Math.round(Math.abs(selPad.pan ?? 0) * 100)}`,
              set: (v) => patch(sel, { pan: v }),
            },
          ]
        : [
            {
              label: "CUTOFF",
              value: Math.log10(selPad.cutoff ?? 18000),
              min: Math.log10(20),
              max: Math.log10(20000),
              step: 0.01,
              text: `${Math.round(selPad.cutoff ?? 18000)} Hz`,
              // Turning the knob switches the filter on, so the move is always heard.
              set: (v) =>
                patch(sel, {
                  cutoff: Math.round(Math.pow(10, v)),
                  ...((selPad.filterType ?? "off") === "off"
                    ? { filterType: "lowpass" as const }
                    : {}),
                }),
            },
            {
              label: "RESO",
              value: selPad.resonance ?? range("resonance")[0],
              min: range("resonance")[0],
              max: range("resonance")[1],
              step: range("resonance")[2],
              text: (selPad.resonance ?? range("resonance")[0]).toFixed(1),
              set: (v) =>
                patch(sel, {
                  resonance: v,
                  ...((selPad.filterType ?? "off") === "off"
                    ? { filterType: "lowpass" as const }
                    : {}),
                }),
            },
            {
              label: "ENV",
              value: selPad.filterEnv ?? 0,
              min: range("filterEnv")[0],
              max: range("filterEnv")[1],
              step: range("filterEnv")[2],
              text: `${(selPad.filterEnv ?? 0).toFixed(1)} oct`,
              set: (v) =>
                patch(sel, {
                  filterEnv: v,
                  ...((selPad.filterType ?? "off") === "off"
                    ? { filterType: "lowpass" as const }
                    : {}),
                }),
            },
          ];

  return (
    <div className="studio-wallpaper space-y-3 rounded-md p-3" data-studio-panel="pads" {...drop}>
      {easy && (
        <section className="pad-easy" aria-label="Easy sampling">
          <div className="pad-easy-bar">
            <div className="pad-easy-seg" role="group" aria-label="Record from">
              {(
                [
                  ["mic", "Microphone", Mic],
                  ["studio", "SYNCLAB sound", AudioLines],
                ] as const
              ).map(([id, label, Icon]) => (
                <Button
                  key={id}
                  type="button"
                  variant={easySource === id ? "default" : "secondary"}
                  aria-pressed={easySource === id}
                  disabled={micOn}
                  className="gap-1.5"
                  onClick={() => setSampleSource(id)}
                >
                  <Icon className="size-4 shrink-0" /> {label}
                </Button>
              ))}
            </div>
            <Button
              type="button"
              variant="secondary"
              className="pad-easy-controls gap-1.5"
              onClick={() => setFullUnit(true)}
            >
              <SlidersHorizontal className="size-4 shrink-0" /> All controls
            </Button>
            <div className="pad-easy-seg pad-easy-banks" role="group" aria-label="Pad bank">
              {BANKS.map((b, i) => (
                <Button
                  key={b}
                  type="button"
                  variant={i === bank ? "default" : "secondary"}
                  aria-pressed={i === bank}
                  aria-label={`Bank ${b}`}
                  className="pad-easy-bank font-mono"
                  onClick={() => setBank(i)}
                >
                  {b}
                </Button>
              ))}
            </div>
          </div>
          <div
            className="pad-easy-grid"
            role="group"
            aria-label="Sample pads"
            style={skinBackground(skin)}
          >
            {Array.from({ length: PADS_PER_BANK }, (_, i) => {
              const id = index(i);
              const pad = pads[id];
              const c = skin.padColor ?? padColor(bank, i);
              const recording = recPad === id || (micOn && recRef.current?.pad === id);
              const active = hit === id || playing === id || looping.includes(id);
              const lift = () => {
                if (!loopingRef.current.has(id)) endSweep(id);
                if (holdRef.current?.pad === id) {
                  endHold();
                  return;
                }
                if (padsRef.current[id]) {
                  releasePad(id);
                  setPlaying((current) => (current === id ? null : current));
                }
              };
              return (
                <button
                  key={id}
                  type="button"
                  className="pad-easy-pad"
                  data-loaded={Boolean(pad)}
                  data-recording={recording}
                  data-selected={sel === id}
                  data-lit={active}
                  aria-label={
                    recording
                      ? `Pad ${BANKS[bank]}${i + 1}, recording`
                      : pad
                        ? `Pad ${BANKS[bank]}${i + 1}, ${pad.name}`
                        : `Pad ${BANKS[bank]}${i + 1}, empty, hold to record`
                  }
                  style={{ "--pad": c } as import("react").CSSProperties}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setSel(id);
                    try {
                      e.currentTarget.setPointerCapture(e.pointerId);
                    } catch {
                      /* pointer capture is unavailable in a few mobile webviews */
                    }
                    if (micOn) return;
                    if (!pad) {
                      void beginHold(id);
                      return;
                    }
                    if (pressPad(id)) {
                      setPlaying(id);
                      startSweep(id);
                    }
                  }}
                  onPointerUp={lift}
                  onPointerCancel={lift}
                  onLostPointerCapture={lift}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <span className="pad-easy-num">
                    {BANKS[bank]}
                    {i + 1}
                  </span>
                  {recording && recStream ? (
                    <span className="pad-easy-wave">
                      <LiveWave
                        stream={recStream}
                        color="hsl(0 0% 100%)"
                        label="Recording waveform"
                      />
                    </span>
                  ) : pad && pad.peaks.length > 1 ? (
                    <span className="pad-easy-wave">
                      <WaveformView
                        peaks={cropPadPeaks(pad)}
                        color="hsl(0 0% 100%)"
                        grid={false}
                        outline={false}
                        className="!h-full !w-full"
                        label={`${pad.name} waveform`}
                      />
                    </span>
                  ) : (
                    !pad && <Mic className="pad-easy-mic" aria-hidden="true" />
                  )}
                  <span className="pad-easy-name">
                    {recording ? "RECORDING" : pad ? pad.name : "HOLD"}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="pad-easy-foot">
            <p className="pad-easy-hint" aria-live="polite">
              {micOn || recPad !== null ? (
                <>
                  <b>
                    Recording {SOURCE_LABEL[recRef.current?.source ?? easySource].toLowerCase()}…
                  </b>{" "}
                  {recPad !== null ? "Let go to keep it." : "Press Stop & keep when you're done."}
                </>
              ) : selPad ? (
                <>
                  <b>
                    {padLabel} · {selPad.name}
                  </b>{" "}
                  {(selPad.duration * (selPad.end - selPad.start)).toFixed(1)}s
                </>
              ) : easySource === "studio" ? (
                <>
                  <b>SYNCLAB sound:</b> press PLAY on top, then hold an empty pad to record what
                  SYNCLAB is playing.
                </>
              ) : easySource === "mic" ? (
                <>
                  <b>Microphone:</b> hold an empty pad, make a sound, let go. For YouTube or another
                  app, screen-record it on the phone, then press <b>Load file</b>.
                </>
              ) : (
                <>
                  <b>{SOURCE_LABEL[easySource]}:</b> hold an empty pad to record it. Set it up under
                  All controls.
                </>
              )}
            </p>
            {selPad && (
              <>
                <Button
                  type="button"
                  variant={micOn ? "destructive" : "secondary"}
                  className="gap-1.5"
                  onClick={() => (micOn ? void stopMic() : void startMic(sel))}
                >
                  {micOn ? (
                    <Square className="size-4 shrink-0" />
                  ) : (
                    <Mic className="size-4 shrink-0" />
                  )}
                  {micOn ? "Stop & keep" : "Record over"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="gap-1.5"
                  disabled={micOn}
                  onClick={() => {
                    setFullUnit(true);
                    setMode("filter");
                  }}
                >
                  <FilterIcon className="size-4 shrink-0" /> Filter
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="gap-1.5"
                  disabled={micOn}
                  onClick={() => {
                    setFullUnit(true);
                    setMode("chop");
                  }}
                >
                  <Scissors className="size-4 shrink-0" /> Chop & edit
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="gap-1.5 text-destructive"
                  disabled={micOn}
                  onClick={() => clearPad(sel)}
                >
                  <Trash2 className="size-4 shrink-0" /> Delete
                </Button>
              </>
            )}
            <Button
              type="button"
              variant="secondary"
              className="gap-1.5"
              disabled={micOn}
              onClick={() => {
                targetRef.current = sel;
                fileRef.current?.click();
              }}
            >
              <Upload className="size-4 shrink-0" /> Load file
            </Button>
          </div>
        </section>
      )}
      <div className={easy ? "hidden" : "space-y-3"}>
        <div
          className="flex flex-wrap items-center gap-2 border-b border-border pb-3"
          role="group"
          aria-label="Add samples to Pad Sampler"
        >
          <span className="mr-auto font-mono text-sm font-semibold text-foreground">
            Pad {BANKS[Math.floor(sel / PADS_PER_BANK)]}
            {(sel % PADS_PER_BANK) + 1}
          </span>
          {isMobile && (
            <Button
              className="min-h-12 gap-2 px-4"
              variant="secondary"
              onClick={() => setFullUnit(false)}
            >
              <Grid2x2 className="size-4 shrink-0" /> Easy pads
            </Button>
          )}
          <Button
            className="min-h-12 gap-2 px-4"
            disabled={micOn}
            onClick={() => {
              targetRef.current = sel;
              fileRef.current?.click();
            }}
          >
            <Upload className="size-4 shrink-0" /> Load sample / music
          </Button>
          <Button
            variant={micOn ? "destructive" : "secondary"}
            className="min-h-12 gap-2 px-4"
            onClick={() => {
              setMode("sample");
              if (micOn) void stopMic();
              else void startMic(sel, "mic");
            }}
          >
            {micOn ? <Square className="size-4 shrink-0" /> : <Mic className="size-4 shrink-0" />}
            {micOn ? "Stop & keep recording" : "Record microphone"}
          </Button>
          <SaveSampleDialog sample={selPad?.url ? selPad : null} />
          <Button
            variant="outline"
            className="pz-pad-clear hidden min-h-12 gap-2 px-4 text-destructive"
            disabled={!selPad || micOn}
            onClick={() => clearPad(sel)}
          >
            <Trash2 className="size-4 shrink-0" /> Clear selected pad
          </Button>
        </div>
        <div className="mpc-unit" role="group" aria-label="Pad Sampler unit">
          <div className="mpc-glass">
            <div className="grid justify-items-center gap-2">
              <div className="mpc-brand">
                SYNCLAB
                <small>PAD SAMPLER</small>
              </div>
              <Knob
                label="MAIN VOLUME"
                ariaLabel="Pad Sampler main volume"
                size={54}
                value={padTrack?.volume ?? 0.8}
                min={0}
                max={1}
                step={0.01}
                defaultValue={0.8}
                format={pct}
                onChange={(v) => updateTrack(ensureTrack(), { volume: v })}
              />
            </div>
            <div className="mpc-bank-leds" role="group" aria-label="Pad bank">
              {BANKS.map((b, i) => (
                <button
                  key={b}
                  type="button"
                  aria-pressed={i === bank}
                  aria-label={`Bank ${b}`}
                  onClick={() => setBank(i)}
                >
                  {b}
                </button>
              ))}
            </div>
            <div className="mpc-screen" aria-label="Pad Sampler screen">
              <div className="mpc-screen-tabs" role="tablist" aria-label="Knob page">
                {KNOB_PAGES.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="tab"
                    aria-selected={page === p.id}
                    onClick={() => setPage(p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="mpc-screen-line">
                <b>{padLabel}</b>
                <span className="name">
                  {recStream
                    ? `RECORDING · ${SOURCE_LABEL[recRef.current?.source ?? recSource()].toUpperCase()}`
                    : monitorPad
                      ? monitorPad.pad.name
                      : "EMPTY PAD"}
                </span>
                {shift && <span className="mpc-flag">SHIFT</span>}
                {fullLevel && <span className="mpc-flag">FULL</span>}
                {repeat.on && <span className="mpc-flag">RPT {repeat.rate}</span>}
                {multiOn && <span className="mpc-flag">16 LV</span>}
                {liveRec && (
                  <span className="mpc-flag" data-tone="red">
                    SEQ REC
                  </span>
                )}
                <span className="tabular-nums">{transport.bpm} BPM</span>
              </div>
              <div className="mpc-screen-wave">
                {recStream ? (
                  <LiveWave
                    stream={recStream}
                    color="hsl(0 85% 62%)"
                    label="Live recording waveform"
                  />
                ) : monitorPad ? (
                  <>
                    <WaveformView
                      peaks={monitorPad.pad.peaks}
                      color="var(--display-wave)"
                      className="!h-full !w-full"
                      label={`${monitorPad.pad.name} waveform`}
                    />
                    <span
                      className="pointer-events-none absolute inset-y-0 left-0 bg-background/70"
                      style={{ width: `${monitorPad.pad.start * 100}%` }}
                    />
                    <span
                      className="pointer-events-none absolute inset-y-0 right-0 bg-background/70"
                      style={{ width: `${(1 - monitorPad.pad.end) * 100}%` }}
                    />
                  </>
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center px-2 text-center text-[10px] tracking-widest opacity-70">
                    HOLD AN EMPTY PAD TO RECORD · DROP AUDIO ON A PAD
                  </span>
                )}
              </div>
              <div className="mpc-screen-params">
                {knobs.length
                  ? knobs.map((k, n) => (
                      <span key={k.label}>
                        K{n + 1} {k.label}
                        <em>{k.text}</em>
                      </span>
                    ))
                  : ["K1", "K2", "K3"].map((k) => <span key={k}>{k} —</span>)}
              </div>
            </div>
            <MpcMeter trackId={padTrack?.id ?? null} />
            <div className="mpc-speaker" aria-hidden="true" />
          </div>

          <div className="mpc-deck">
            <div className="mpc-col">
              <span className="mpc-group-title">MODE</span>
              <div className="mpc-btn-grid">
                <MpcButton
                  label="SAMPLE"
                  lit={mode === "sample"}
                  pressed={mode === "sample"}
                  title="Record or load sounds onto pads"
                  onClick={() => setMode(mode === "sample" ? "pads" : "sample")}
                />
                <MpcButton
                  label="SEQ"
                  lit={mode === "seq"}
                  pressed={mode === "seq"}
                  title="Step-edit the 16-step pattern"
                  onClick={() => setMode(mode === "seq" ? "pads" : "seq")}
                />
                <MpcButton
                  label="PAD FX"
                  tone="orange"
                  lit={mode === "padfx"}
                  pressed={mode === "padfx"}
                  title="Envelope, filter and playback of the selected pad"
                  onClick={() => setMode(mode === "padfx" ? "pads" : "padfx")}
                />
                <MpcButton
                  label="FILTER"
                  tone="orange"
                  lit={mode === "filter"}
                  pressed={mode === "filter"}
                  title="Filter the selected pad: type, cutoff, resonance and envelope"
                  onClick={() => setMode(mode === "filter" ? "pads" : "filter")}
                />
                <MpcButton
                  label="KNOB PAGE"
                  tone="orange"
                  title="Switch what the three knobs control: Trim, Tune or Filter"
                  onClick={() =>
                    setPage(page === "trim" ? "tune" : page === "tune" ? "filter" : "trim")
                  }
                />
                <MpcButton
                  label="SHIFT"
                  tone="dark"
                  lit={shift}
                  pressed={shift}
                  title="Press, then press a button or pad 1–4 for the function printed under it"
                  onClick={() => setShift((v) => !v)}
                />
                <MpcButton
                  label="PAD BANK"
                  title="Next bank (A–D)"
                  ariaLabel={`Pad bank ${BANKS[bank]}, press for next`}
                  onClick={() => setBank((bank + 1) % BANKS.length)}
                />
              </div>
              <div className="mpc-fader">
                <Slider
                  orientation="vertical"
                  aria-label={`Pad ${padLabel} level`}
                  disabled={!selPad}
                  min={0}
                  max={2}
                  step={0.01}
                  value={[selPad?.gain ?? 1]}
                  onValueChange={([v]) => patch(sel, { gain: v ?? 1 })}
                />
                <span className="mpc-btn-sub">PAD LEVEL</span>
              </div>
              <div className="mpc-btn-grid">
                <MpcButton
                  label="ERASE"
                  sub="COPY"
                  title="Erase the selected pad's pattern steps · SHIFT: copy the pad to the next free pad"
                  onClick={withShift(
                    needPad(() => patch(sel, { steps: emptySteps() })),
                    copySel,
                  )}
                />
                <MpcButton
                  label="NOTE REPEAT"
                  sub="TRIPLET"
                  lit={repeat.on}
                  pressed={repeat.on}
                  title="Hold a pad to repeat it in time · SHIFT: triplet rate"
                  onClick={withShift(
                    () => setRepeat({ ...repeat, on: !repeat.on }),
                    () => setRepeat({ ...repeat, on: true, rate: "1/16T" }),
                  )}
                />
              </div>
            </div>

            <div className="mpc-center min-w-0">
              <div className="mpc-knobs">
                {[0, 1, 2].map((n) => {
                  const k = knobs[n];
                  return (
                    <div key={n} className={k ? undefined : "pointer-events-none opacity-50"}>
                      <Knob
                        label={`K${n + 1}`}
                        ariaLabel={k ? `Pad ${padLabel} ${k.label.toLowerCase()}` : `Knob ${n + 1}`}
                        size={52}
                        value={k?.value ?? 0}
                        min={k?.min ?? 0}
                        max={k?.max ?? 1}
                        step={k?.step ?? 0.01}
                        format={() => (k ? `${k.label} ${k.text}` : "—")}
                        onChange={(v) => k?.set(v)}
                      />
                    </div>
                  );
                })}
              </div>
              <div
                className="mpc-well"
                style={{ ...skinBackground(skin), cursor: skin.image ? "move" : undefined }}
                {...imageDrag}
              >
                {multiOn ? (
                  <MultiPitchPads
                    settings={multi}
                    onChange={setMulti}
                    sources={Object.keys(pads)
                      .map(Number)
                      .sort((a, b) => a - b)
                      .map((id) => ({
                        value: id,
                        label: `${BANKS[Math.floor(id / PADS_PER_BANK)]}${(id % PADS_PER_BANK) + 1} · ${pads[id]?.name ?? ""}`,
                      }))}
                    onPress={(pad) => pressMulti(pad)}
                    onRelease={(pad) => releaseMulti(pad)}
                    padKeys={KEYMAP}
                    emptyMessage="Load or record a sound on a pad first, then pick it under SOUND."
                  />
                ) : (
                  <div className="mpc-well-grid">
                    {Array.from({ length: PADS_PER_BANK }, (_, slot) => {
                      const i = slotPad(slot);
                      const id = index(i);
                      const pad = pads[id];
                      const active = hit === id || playing === id || looping.includes(id);
                      const c = skin.padColor ?? padColor(bank, i);
                      const recording = recPad === id;
                      const sp = sweep[id];
                      const release = () => {
                        if (!loopingRef.current.has(id)) endSweep(id);
                        if (holdRef.current?.pad === id || recRef.current?.pad === id) {
                          endHold();
                          return;
                        }
                        if (pad) {
                          releasePad(id);
                          setPlaying((current) => (current === id ? null : current));
                        }
                      };
                      return (
                        <Button
                          variant="ghost"
                          key={id}
                          type="button"
                          data-loaded={Boolean(pad)}
                          onPointerDown={(e) => {
                            if (shift && i < 4) {
                              e.preventDefault();
                              shiftPad(i);
                              return;
                            }
                            setSel(id);
                            if (armRec || !pad) {
                              e.preventDefault();
                              try {
                                e.currentTarget.setPointerCapture(e.pointerId);
                              } catch {
                                /* pointer capture is unavailable in a few mobile webviews */
                              }
                              void beginHold(id);
                              return;
                            }
                            if (pad) {
                              e.preventDefault();
                              try {
                                e.currentTarget.setPointerCapture(e.pointerId);
                              } catch {
                                /* pointer capture is unavailable in a few mobile webviews */
                              }
                              if (pressPad(id)) {
                                setPlaying(id);
                                startSweep(id);
                              }
                            }
                          }}
                          onPointerUp={release}
                          onPointerCancel={release}
                          onLostPointerCapture={release}
                          onPointerLeave={release}
                          onContextMenu={(e) => armRec && e.preventDefault()}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setOver(id);
                          }}
                          onDragLeave={() => setOver((o) => (o === id ? null : o))}
                          onDrop={(e) => {
                            e.preventDefault();
                            setOver(null);
                            const file = e.dataTransfer.files[0];
                            if (file) return void loadInto(id, file);
                            const raw =
                              e.dataTransfer.getData("application/synclab") ||
                              e.dataTransfer.getData("text/plain");
                            try {
                              const v = JSON.parse(raw) as { type?: string; id?: string };
                              const local =
                                v?.type === "localfile" && v.id ? getLocalFile(v.id) : undefined;
                              if (local) void loadInto(id, local.file);
                            } catch {
                              /* not a file drag */
                            }
                          }}
                          style={
                            recording
                              ? {
                                  borderColor: "hsl(0 85% 58%)",
                                  background:
                                    "linear-gradient(145deg, hsl(0 85% 45%), hsl(0 75% 28%))",
                                  boxShadow: "0 0 22px hsl(0 85% 55% / 0.8)",
                                }
                              : pad
                                ? {
                                    borderColor: c,
                                    background: active
                                      ? `linear-gradient(145deg, ${c}, color-mix(in hsl, ${c} 55%, transparent))`
                                      : sel === id
                                        ? `linear-gradient(145deg, color-mix(in oklab, ${c} 65%, var(--sampler-pad-face)), color-mix(in oklab, ${c} 40%, var(--sampler-pad-face)))`
                                        : `linear-gradient(145deg, color-mix(in oklab, ${c} 45%, var(--sampler-pad-face)), color-mix(in oklab, ${c} 25%, var(--sampler-pad-face)))`,
                                    boxShadow: active
                                      ? `0 0 18px ${c}`
                                      : sel === id
                                        ? `0 0 0 1px ${c}`
                                        : undefined,
                                    opacity: over === id ? 0.85 : 1,
                                  }
                                : over === id
                                  ? {
                                      borderColor: c,
                                      backgroundColor: `color-mix(in hsl, ${c} 15%, transparent)`,
                                    }
                                  : armRec
                                    ? { borderColor: `color-mix(in hsl, ${c} 60%, transparent)` }
                                    : undefined
                          }
                          className={`sample-pad-wallpaper mpc-pad relative flex min-w-0 touch-none flex-col items-start justify-between whitespace-normal p-2 text-left select-none ${
                            pad || recording ? "" : "mpc-pad-rubber"
                          } ${active ? "is-lit" : ""} ${recording ? "animate-pulse" : ""}`}
                        >
                          <span
                            className="relative z-10 font-mono text-[9px]"
                            style={{ color: pad ? "hsl(0 0% 100% / 0.75)" : undefined }}
                          >
                            <span className={pad ? "" : "text-foreground"}>
                              {BANKS[bank]}
                              {i + 1} · {PAD_KEYS[i]?.toUpperCase()}
                            </span>
                          </span>
                          {pad && !recording && pad.peaks.length > 1 && (
                            <span
                              className={`pointer-events-none absolute inset-x-1.5 top-5 bottom-7 rounded-sm ${playing === id ? "bg-black/75" : ""}`}
                              style={{ opacity: playing === id ? 1 : 0.9 }}
                            >
                              <WaveformView
                                peaks={cropPadPeaks(pad)}
                                color="var(--display-wave)"
                                grid={false}
                                outline={false}
                                className="!h-full !w-full"
                                label={`${pad.name} waveform`}
                              />
                              {playing === id &&
                                sp !== undefined &&
                                (() => {
                                  // Playhead tracks the real playback position: sample time is
                                  // linear, so pitch, reverse and loop only shape the sweep.
                                  const pos = pad.reverse ? 1 - sp : sp;
                                  const played = pad.reverse
                                    ? { left: `${pos * 100}%`, right: 0 }
                                    : { left: 0, width: `${pos * 100}%` };
                                  return (
                                    <>
                                      <span
                                        className="absolute inset-y-0 bg-white/20"
                                        style={played as import("react").CSSProperties}
                                      />
                                      <span
                                        className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white"
                                        style={{ left: `${pos * 100}%` }}
                                      />
                                    </>
                                  );
                                })()}
                            </span>
                          )}
                          {recording && recStream && (
                            <span className="pointer-events-none absolute inset-x-1.5 top-4 bottom-6">
                              <LiveWave
                                stream={recStream}
                                color="hsl(0 0% 100%)"
                                label="Recording waveform"
                              />
                            </span>
                          )}
                          <span
                            className={`line-clamp-2 font-mono text-[10px] ${pad || recording ? "" : "text-foreground"}`}
                            style={
                              pad || recording
                                ? {
                                    color: "hsl(0 0% 100%)",
                                    textShadow: "0 1px 2px hsl(0 0% 0% / 0.5)",
                                  }
                                : undefined
                            }
                          >
                            {shift && i < 4
                              ? SHIFT_PAD_LABELS[i]
                              : recording
                                ? "RECORDING…"
                                : pad
                                  ? pad.name
                                  : "HOLD TO RECORD"}
                          </span>
                          {pad?.mute && (
                            <span className="absolute left-1 bottom-1 z-10 rounded-sm bg-destructive px-1 font-mono text-[8px] text-destructive-foreground">
                              MUTE
                            </span>
                          )}
                          {pad && pad.choke > 0 && (
                            <span className="absolute right-1 top-1 rounded-sm bg-accent px-1 font-mono text-[8px] text-accent-foreground">
                              C{pad.choke}
                            </span>
                          )}
                          {pad && (
                            <span
                              role="button"
                              tabIndex={0}
                              aria-label={`Delete ${pad.name}`}
                              title="Delete this sample"
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={(e) => {
                                e.stopPropagation();
                                clearPad(id);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.stopPropagation();
                                  clearPad(id);
                                }
                              }}
                              className="mpc-pad-delete absolute bottom-1 right-1 flex size-8 items-center justify-center rounded-sm bg-black/45 text-white/80 opacity-80 transition-opacity hover:bg-destructive hover:text-white hover:opacity-100"
                            >
                              <Trash2 className="size-4" />
                            </span>
                          )}
                        </Button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="mpc-col">
              <span className="mpc-group-title">PAD PLAY</span>
              <div className="mpc-btn-grid">
                <MpcButton
                  label="CHOP"
                  sub="NOTE ON"
                  tone="blue"
                  lit={mode === "chop"}
                  pressed={mode === "chop"}
                  title="Chop, trim and stretch the selected pad · SHIFT: switch the pad between Gate (stops on release) and One-shot"
                  onClick={withShift(
                    () => setMode(mode === "chop" ? "pads" : "chop"),
                    needPad((pad) => {
                      stopPad(sel);
                      patch(sel, { oneShot: !pad.oneShot });
                      toast(
                        pad.oneShot ? "Gate: stops when you let go" : "One-shot: plays to the end",
                      );
                    }),
                  )}
                />
                <MpcButton
                  label="MUTE"
                  sub="UNMUTE ALL"
                  tone="blue"
                  lit={Boolean(selPad?.mute)}
                  pressed={Boolean(selPad?.mute)}
                  title="Mute the selected pad · SHIFT: unmute every pad"
                  onClick={withShift(
                    needPad((pad) => {
                      stopPad(sel);
                      patch(sel, { mute: !pad.mute });
                    }),
                    () =>
                      setPads((p) =>
                        Object.fromEntries(
                          Object.entries(p).map(([k, v]) => [k, { ...v, mute: false }]),
                        ),
                      ),
                  )}
                />
                <MpcButton
                  label="LOOP"
                  sub="REVERSE"
                  tone="blue"
                  lit={Boolean(selPad?.loop)}
                  pressed={Boolean(selPad?.loop)}
                  title="Loop the selected pad: press the pad to start it going round, press it again to stop · SHIFT: play it backwards"
                  onClick={withShift(
                    needPad((pad) => {
                      stopPad(sel);
                      patch(sel, { loop: !pad.loop });
                    }),
                    needPad((pad) => {
                      stopPad(sel);
                      patch(sel, { reverse: !pad.reverse });
                      toast(pad.reverse ? "Plays forwards" : "Plays backwards");
                    }),
                  )}
                />
                <MpcButton
                  label="16 LEVELS"
                  sub="CHORDS"
                  tone="blue"
                  lit={multiOn}
                  pressed={multiOn}
                  title="Spread the selected pad's sound over all 16 pads at different pitches · SHIFT: chords"
                  onClick={withShift(
                    needPad(() =>
                      setMulti({ ...multi, mode: multiOn ? "off" : "spread", source: sel }),
                    ),
                    needPad(() => setMulti({ ...multi, mode: "chord", source: sel })),
                  )}
                />
                <MpcButton
                  label="SAMPLE SELECT"
                  sub="SAVE"
                  title="Choose an audio file for the selected pad · SHIFT: save options"
                  onClick={withShift(
                    () => {
                      targetRef.current = sel;
                      fileRef.current?.click();
                    },
                    () => setMode("sample"),
                  )}
                />
                <MpcButton
                  label="TAP TEMPO"
                  sub="METRO"
                  lit={shift && transport.metronome}
                  title="Tap in time to set the song tempo · SHIFT: metronome on/off"
                  onClick={withShift(tapTempo, () =>
                    setTransport({ metronome: !transport.metronome }),
                  )}
                />
              </div>
              <div className="mpc-wheel">
                <Knob
                  label="PAD SELECT"
                  ariaLabel="Select pad"
                  size={64}
                  value={sel % PADS_PER_BANK}
                  min={0}
                  max={15}
                  step={1}
                  format={() => padLabel}
                  onChange={(v) => setSel(index(Math.round(v)))}
                />
              </div>
              <div className="mpc-btn-grid">
                <MpcButton
                  label="−"
                  sub="UNDO"
                  ariaLabel="Previous pad (SHIFT: undo pad edit)"
                  title="Previous pad · SHIFT: undo the last pad edit"
                  onClick={withShift(
                    () => selectStep(-1),
                    () => stepHistory("undo"),
                  )}
                />
                <MpcButton
                  label="+"
                  sub="REDO"
                  ariaLabel="Next pad (SHIFT: redo pad edit)"
                  title="Next pad · SHIFT: redo"
                  onClick={withShift(
                    () => selectStep(1),
                    () => stepHistory("redo"),
                  )}
                />
                <MpcButton
                  label="SAMPLE RECORD"
                  sub="HOLD MODE"
                  tone="red"
                  lit={micOn || armRec}
                  pressed={micOn}
                  title="Record into the selected pad, press again to stop · SHIFT: hold any pad to record into it"
                  onClick={withShift(
                    () => (micOn ? void stopMic() : void startMic(sel)),
                    () => {
                      endHold();
                      setArmRec((v) => !v);
                    },
                  )}
                />
                <MpcButton
                  label="SEQ RECORD"
                  tone="red"
                  lit={liveRec}
                  pressed={liveRec}
                  title="Record the pads you tap into the pattern while it plays"
                  onClick={() => {
                    if (!liveRec && !seqOn) {
                      stepRef.current = 0;
                      setStep(0);
                      setSeqOn(true);
                    }
                    setLiveRec((v) => !v);
                  }}
                />
                <MpcButton
                  label="STOP"
                  ariaLabel="Stop pattern and all pad sounds"
                  tone="red"
                  title="Stop the pattern and every ringing pad"
                  onClick={() => {
                    setSeqOn(false);
                    setLiveRec(false);
                    getEngine().stopSamples();
                    setLoopLatch(null, false);
                  }}
                >
                  <Square className="mx-auto size-4" />
                </MpcButton>
                <MpcButton
                  label="PLAY"
                  ariaLabel={seqOn ? "Pattern playing" : "Play pattern"}
                  tone="green"
                  lit={seqOn}
                  pressed={seqOn}
                  title="Play the 16-step pattern"
                  onClick={() => {
                    if (seqOn) return;
                    stepRef.current = 0;
                    setStep(0);
                    setSeqOn(true);
                  }}
                >
                  <Play className="mx-auto size-4" />
                </MpcButton>
              </div>
            </div>
          </div>
          <div className="mpc-palm" aria-hidden="true" />
        </div>

        <input
          ref={fileRef}
          type="file"
          aria-label="Load sample or music onto selected pad"
          accept={PAD_FILE_ACCEPT}
          className="hidden"
          onChange={(e) => {
            void loadInto(targetRef.current, e.target.files?.[0]);
            e.target.value = "";
          }}
        />

        <div className="mpc-editor space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="mpc-mode-tabs" role="tablist" aria-label="Pad Sampler page">
              {MODES.map((m) => (
                <Button
                  key={m.id}
                  type="button"
                  role="tab"
                  size="sm"
                  aria-selected={mode === m.id}
                  variant={mode === m.id ? "default" : "secondary"}
                  onClick={() => setMode(m.id)}
                >
                  {m.label}
                </Button>
              ))}
            </div>
            <span className="label-xs ml-auto">
              <Grid2x2 className="mr-1 inline size-3.5 text-primary" />
              {filled} pads loaded
            </span>
            <BypassButton
              name="Pad Sampler"
              bypassed={padTrack?.deviceBypassed ?? false}
              onToggle={() => {
                const id = ensureTrack();
                const current = tracks.find((t) => t.id === id);
                updateTrack(id, { deviceBypassed: !current?.deviceBypassed });
              }}
            />
          </div>

          {mode === "pads" && (
            <>
              <MultiPitchModeSwitch
                settings={multi}
                onChange={(next) => {
                  // Turning it on plays the selected pad's sound (or the first loaded one).
                  const loaded = pads[next.source]
                    ? next.source
                    : pads[sel]
                      ? sel
                      : Number(Object.keys(pads)[0] ?? 0);
                  setMulti({
                    ...next,
                    source: multi.mode === "off" ? (pads[sel] ? sel : loaded) : loaded,
                  });
                }}
              />
              <NoteRepeatBar settings={repeat} onChange={setRepeat} />
              <MidiPadLearnBar
                pads={padMidi}
                label="pads"
                names={(i) => `pad ${i + 1} (current bank)`}
              />
              <Button
                size="sm"
                variant={showKeyboard ? "secondary" : "ghost"}
                className="h-9 gap-1.5"
                aria-pressed={showKeyboard}
                onClick={() => setShowKeyboard((value) => !value)}
              >
                <Piano className="size-3.5" /> {showKeyboard ? "Hide keyboard" : "Show keyboard"}
              </Button>
            </>
          )}

          {mode === "sample" && (
            <>
              <SampleSourcePicker disabled={micOn} />
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant={armRec ? "destructive" : "secondary"}
                  className="h-9 gap-1.5"
                  aria-pressed={armRec}
                  onClick={() => {
                    endHold();
                    setArmRec((v) => !v);
                  }}
                >
                  <Mic className="size-3.5" /> {armRec ? "Exit hold-to-record" : "Hold to record"}
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  className="h-9 gap-1.5"
                  onClick={() => void loadStarters()}
                >
                  <Sparkles className="size-3.5" /> Starter samples
                </Button>
                <SoundLibraryPicker
                  ariaLabel="Sound library: load a sound onto the selected pad"
                  onPick={async (sound) => {
                    ensureTrack();
                    const loaded = await getEngine().loadSampleFile(
                      await renderLibrarySound(sound.id),
                      sound.name,
                    );
                    setPadBank({ ...getPadBank(), [sel]: makePad(loaded) });
                    toast.success(`${sound.name} is on the selected pad`, {
                      description: "Pick another pad, then choose the next sound.",
                    });
                  }}
                />
                <SavePadsDialog pads={pads} selected={sel} />
              </div>
              {!selPad ? (
                <div className="grid grid-cols-2 gap-2 rounded-md border border-border bg-surface-2/40 p-3 sm:flex sm:items-center">
                  <div className="col-span-2 min-w-0 sm:mr-auto">
                    <div className="font-display text-sm font-semibold">
                      Pad {BANKS[bank]}
                      {(sel % PADS_PER_BANK) + 1} is empty
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Record straight into it or choose an audio file.
                    </p>
                  </div>
                  <Button
                    variant={micOn ? "destructive" : "default"}
                    className="min-h-11 gap-2"
                    onClick={() => (micOn ? void stopMic() : void startMic(sel))}
                  >
                    <Mic className="size-4" /> {micOn ? "Stop recording" : "Record to pad"}
                  </Button>
                  <Button
                    variant="outline"
                    className="min-h-11 gap-2"
                    onClick={() => {
                      targetRef.current = sel;
                      fileRef.current?.click();
                    }}
                  >
                    <Upload className="size-4" /> Choose audio
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[11px]">{selPad.name}</span>
                  <span className="label-xs">
                    {selPad.duration.toFixed(2)}s · plays{" "}
                    {(selPad.duration * (selPad.end - selPad.start)).toFixed(2)}s
                  </span>
                  <div className="ml-auto flex flex-wrap gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-7 gap-1.5"
                      onClick={() => trigger(sel)}
                    >
                      <Play className="size-3.5" /> Play
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1.5"
                      onClick={() => stopPad(sel)}
                    >
                      <Square className="size-3.5" /> Stop
                    </Button>
                    <Button
                      size="sm"
                      variant={micOn ? "destructive" : "ghost"}
                      className="h-7 gap-1.5"
                      onClick={() => (micOn ? void stopMic() : void startMic(sel))}
                    >
                      <Mic className="size-3.5" />{" "}
                      {micOn
                        ? "Stop sampling"
                        : `Sample ${SOURCE_LABEL[recSource()].toLowerCase()}`}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1.5"
                      onClick={() => {
                        targetRef.current = sel;
                        fileRef.current?.click();
                      }}
                    >
                      <Upload className="size-3.5" /> Replace
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1.5"
                      onClick={() => {
                        const free = Array.from({ length: PADS_PER_BANK }, (_, i) => index(i)).find(
                          (i) => !pads[i],
                        );
                        if (free === undefined) {
                          toast("Bank is full", {
                            description: "Switch to another bank to copy this pad.",
                          });
                          return;
                        }
                        setPads((p) => ({
                          ...p,
                          [free]: { ...(p[sel] as Pad), steps: emptySteps() },
                        }));
                        setSel(free);
                      }}
                    >
                      <Copy className="size-3.5" /> Copy pad
                    </Button>
                    <SampleExportButtons
                      className="h-7 gap-1.5"
                      name={selPad.name}
                      getCapture={() =>
                        captureFromUrl(selPad.url, selPad.start, selPad.end, selPad.reverse)
                      }
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 gap-1.5 text-destructive"
                      onClick={() => clearPad(sel)}
                    >
                      <Trash2 className="size-3.5" /> Clear pad
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}

          {mode === "seq" && (
            <section
              aria-label="Pad pattern"
              className="pad-pattern-section space-y-2 rounded-md border-2 border-primary bg-surface-2 p-3"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-bold text-primary">
                  PATTERN · PAD {(sel % PADS_PER_BANK) + 1}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {transport.bpm} BPM · 16 steps
                </span>
                <Knob
                  label="SWING"
                  ariaLabel="Pattern swing"
                  layout="inline"
                  size={30}
                  value={swing}
                  min={50}
                  max={75}
                  step={1}
                  defaultValue={50}
                  format={(v) => `${Math.round(v)}%`}
                  onChange={setSwing}
                />
                {selPad && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="ml-auto h-7 font-mono text-[10px] tracking-widest"
                    onClick={() => patch(sel, { steps: emptySteps() })}
                  >
                    Clear pattern
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-8 gap-1 sm:grid-cols-16">
                {Array.from({ length: STEPS }, (_, s) => {
                  const on = (selPad?.steps[s] ?? 0) > 0;
                  return (
                    <Button
                      variant="outline"
                      key={s}
                      type="button"
                      aria-label={`Step ${s + 1}`}
                      disabled={!selPad}
                      onClick={() => {
                        if (!selPad) return;
                        const steps = selPad.steps.slice();
                        steps[s] = on ? 0 : 1;
                        patch(sel, { steps });
                      }}
                      className={`h-8 rounded-sm border transition-colors ${
                        on
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-primary/50 bg-surface-1 text-foreground hover:bg-primary/20"
                      } ${seqOn && step === s ? "ring-2 ring-accent" : ""} ${s % 4 === 0 ? "opacity-100" : "opacity-85"}`}
                    >
                      {s + 1}
                    </Button>
                  );
                })}
              </div>
            </section>
          )}

          {mode === "chop" &&
            (selPad ? (
              <>
                <PadWave
                  key={`${sel}:${selPad.url}`}
                  pad={selPad}
                  color={BANK_COLORS[bank] as string}
                  manual={manualCuts}
                  onChange={(n) => patch(sel, n)}
                />
                <PadSampleTools
                  key={sel}
                  id={sel}
                  pad={selPad}
                  manual={manualCuts}
                  songBpm={transport.bpm}
                  onManual={() => setManualCuts((value) => !value)}
                  onPatch={(next) => patch(sel, next)}
                  onPreview={(start, end) => {
                    stopPad(sel);
                    trigger(sel, 1, undefined, 60, { start, end });
                  }}
                  onStop={() => stopPad(sel)}
                  onStopTarget={stopPad}
                  onDestination={(id) => {
                    setBank(Math.floor(id / PADS_PER_BANK));
                    setSel(id);
                  }}
                />
              </>
            ) : (
              <p className="rounded-md border border-border bg-surface-2/40 p-3 text-sm text-muted-foreground">
                Pad {padLabel} is empty. Load or record a sound on it, then chop it here.
              </p>
            ))}

          {mode === "filter" &&
            (selPad ? (
              <section
                className="space-y-3 rounded-md border border-border bg-surface-2/40 p-3"
                aria-label={`${padLabel} filter controls`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <div className="mr-auto min-w-0">
                    <h3 className="font-display text-sm font-bold">FILTER · {padLabel}</h3>
                    <p className="text-xs text-muted-foreground">
                      Choose Off, Low pass, High pass, Band pass or Notch. Cutoff and Resonance also
                      move a pad that is already sounding.
                    </p>
                  </div>
                  <Button size="sm" variant="secondary" className="min-h-10 gap-1.5" onClick={() => trigger(sel)}>
                    <Play className="size-4" /> Play
                  </Button>
                  <Button size="sm" variant="ghost" className="min-h-10 gap-1.5" onClick={() => stopPad(sel)}>
                    <Square className="size-4" /> Stop
                  </Button>
                </div>
                <PadSoundEditor
                  key={`filter-${sel}`}
                  name={`Pad ${padLabel}`}
                  sound={selPad}
                  sections={["filter"]}
                  knobSize={isMobile ? 56 : 48}
                  midiTarget={(field) => ({ id: `sampler-pad:${sel}`, param: `pad:${field}` })}
                  onChange={(next) => patch(sel, next)}
                />
              </section>
            ) : (
              <p className="rounded-md border border-border bg-surface-2/40 p-3 text-sm text-muted-foreground">
                Pad {padLabel} is empty. Load or record a sound on it to use its filter.
              </p>
            ))}

          {mode === "padfx" &&
            (selPad ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="label-xs">
                    PAD EDIT · {BANKS[Math.floor(sel / PADS_PER_BANK)]}
                    {(sel % PADS_PER_BANK) + 1}
                  </span>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-8 px-2 text-[10px]"
                    title="Set LEVEL so the loudest point of this pad's trimmed part reaches −1 dB (up to 200%)"
                    onClick={() => {
                      const peak = getEngine().samplePeak(selPad.url, selPad.start, selPad.end);
                      if (!(peak > 0)) {
                        toast("Nothing to normalize", {
                          description:
                            "This pad's trimmed part is silent or not loaded yet — play it once first.",
                        });
                        return;
                      }
                      const gain = Math.min(2, 0.89 / peak);
                      patch(sel, { gain: Math.round(gain * 100) / 100 });
                      toast.success("Pad normalized to −1 dB", {
                        description:
                          gain >= 2
                            ? "Level set to the 200% maximum — the sample is very quiet."
                            : `Level ${Math.round(gain * 100)}%`,
                      });
                    }}
                  >
                    NORMALIZE
                  </Button>
                  {selPad.mute && (
                    <span className="rounded-sm bg-destructive/20 px-1.5 py-0.5 font-mono text-[10px] text-destructive">
                      MUTED
                    </span>
                  )}
                </div>
                <PadSoundEditor
                  key={`edit-${sel}`}
                  name={`Pad ${BANKS[Math.floor(sel / PADS_PER_BANK)]}${(sel % PADS_PER_BANK) + 1}`}
                  sound={selPad}
                  midiTarget={(field) => ({ id: `sampler-pad:${sel}`, param: `pad:${field}` })}
                  onChange={(next) => {
                    // Changing how a pad plays (mute group, poly, playback) stops what it is ringing.
                    if ("choke" in next || "poly" in next || "mute" in next || "loop" in next)
                      stopPad(sel);
                    patch(sel, next);
                  }}
                />
              </>
            ) : (
              <p className="rounded-md border border-border bg-surface-2/40 p-3 text-sm text-muted-foreground">
                Pad {padLabel} is empty. Load or record a sound on it to shape its sound.
              </p>
            ))}
        </div>

        {showKeyboard && (
          <div className="min-w-0 border-t border-border pt-3" aria-label="Sample pads keyboard">
            <Keyboard
              skinKey="pads-keyboard"
              disabled={multiOn ? !pads[multi.source] : !selPad}
              onPlay={(midi, velocity) =>
                multiRef.current.mode !== "off"
                  ? playPitches(`mpkey${midi}`, notePitches(midi - 60, multiRef.current), velocity)
                  : trigger(
                      sel,
                      velocity,
                      undefined,
                      midi,
                      undefined,
                      `padkey${midi}`,
                      // a looping sound goes round for as long as the key is held
                      padsRef.current[sel]?.loop ? GATE_HOLD_SECONDS : undefined,
                    )
              }
              onRelease={releaseKey}
            />
          </div>
        )}

        <SkinControls skinKey="sampler" image padColor colorLabel="Around pads" />
        <p className="text-xs text-muted-foreground">
          Pads play through their own mixer channel, so you can fade them, send them to reverb and
          add effects like any other channel. Cloud Save keeps loaded and recorded pad sounds with
          your project.
        </p>
      </div>
    </div>
  );
}
