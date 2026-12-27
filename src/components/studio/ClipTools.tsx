import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { announceAiUse } from "@/components/studio/AiUsesLeft";
import { useStudio } from "@/lib/synclab/store";
import { usePlan } from "@/lib/synclab/plan";
import { getEngine } from "@/lib/synclab/audio-engine";
import { decodeAudioFile } from "@/lib/synclab/aiff-decode";
import { downloadBlob } from "@/lib/synclab/bounce";
import { canvasPoint, canvasRect } from "@/lib/synclab/canvas-point";
import { pcmWavBytes } from "@/lib/synclab/pcm-capture";
import { uid } from "@/lib/synclab/presets";
import { capturePeaks } from "@/lib/synclab/reverse-recording";
import { safeFileName } from "@/lib/synclab/sample-export";
import { sampleOnsets } from "@/lib/synclab/sample-finder";
import { TEST_MODE } from "@/lib/synclab/test-mode";
import { positionLabel, stepSeconds, stepsPerBar } from "@/lib/synclab/timebase";
import { clipRate } from "@/lib/synclab/types";
import type { AudioClip, Track } from "@/lib/synclab/types";
import {
  SILENCE_DEFAULTS,
  chordLabel,
  chordNotes,
  detectChords,
  detectNotes,
  lyricTime,
  midiName,
  quantizeMarkers,
  renderPitch,
  renderWarp,
  soundRegions,
  speechWav,
  stripSilenceClips,
  tidyMarkers,
  warpSegments,
  type ChordKind,
  type SungNote,
  type WarpMarker,
} from "@/lib/synclab/clip-tools";
import { transcribeLyricsFn } from "@/utils/lyrics.functions";
import { ClipComping } from "./ClipComping";
import { compClipSignature } from "@/lib/synclab/vocal-comp";

type Tab = "comp" | "warp" | "silence" | "chords" | "lyrics" | "pitch" | "melodyne";
const TABS: { id: Tab; label: string }[] = [
  { id: "comp", label: "VOCAL COMP" },
  { id: "warp", label: "WARP" },
  { id: "silence", label: "STRIP SILENCE" },
  { id: "chords", label: "CHORDS" },
  { id: "lyrics", label: "LYRICS" },
  { id: "pitch", label: "NOTE PITCH" },
  { id: "melodyne", label: "MELODYNE" },
];
interface Loaded {
  chs: Float32Array[];
  mono: Float32Array;
  sr: number;
  peaks: number[];
}
const pause = () => new Promise<void>((r) => setTimeout(r, 0));
const LYRIC_LIMIT_SECONDS = 600;

/**
 * Warp, strip silence, chords, lyrics, note pitch and the Melodyne round trip for one
 * audio clip. Tools that make new audio keep the earlier audio as a take of the clip.
 */
export function ClipTools({
  track,
  clip,
  onClose,
}: {
  track: Track;
  clip: AudioClip;
  onClose: () => void;
}) {
  const { updateClip, updateTrack, addTrack, transport } = useStudio();
  const { requirePremium } = usePlan();
  const transcribe = useServerFn(transcribeLyricsFn);
  const [tab, setTab] = useState<Tab | null>(null);
  const [audio, setAudio] = useState<Loaded | null>(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState("");

  const offset = clip.offset ?? 0;
  const length = clip.length ?? clip.duration - offset;
  const rate = clipRate(clip);
  const clipStart = clip.start ?? 0;
  const stepSec = stepSeconds(transport.bpm);
  const beatClip = stepSec * 4 * rate;
  const songStep = (t: number) => clipStart + t / rate / stepSec;

  const open = tab !== null;
  const compOpen = tab === "comp";
  useEffect(() => {
    let off = false;
    setAudio(null);
    setLoadError("");
    if (!open || compOpen) return;
    if (!clip.url) {
      setLoadError("This clip has no audio file attached.");
      return;
    }
    void getEngine()
      .ensureBuffer(clip.url)
      .then((buf) => {
        if (off) return;
        if (!buf) {
          setLoadError("The clip's audio could not be read.");
          return;
        }
        const sr = buf.sampleRate;
        const a = Math.max(0, Math.round(offset * sr));
        const b = Math.min(buf.length, Math.round((offset + length) * sr));
        const chs = Array.from({ length: Math.min(2, buf.numberOfChannels) }, (_, c) => {
          const d = buf.getChannelData(c).slice(a, b);
          if (clip.reverse) d.reverse();
          return d;
        });
        const mono = new Float32Array(b - a);
        for (const c of chs)
          for (let i = 0; i < mono.length; i++) mono[i]! += (c[i] ?? 0) / chs.length;
        setAudio({
          chs,
          mono,
          sr,
          peaks: capturePeaks({ left: mono, right: mono, sampleRate: sr }, 400),
        });
      });
    return () => {
      off = true;
    };
  }, [open, compOpen, clip.url, offset, length, clip.reverse]);

  /** Puts new audio in the clip at the same place and keeps the earlier audio as a take. */
  const replaceAudio = async (chs: Float32Array[], sr: number, was: string) => {
    const left = chs[0]!;
    const right = chs[1] ?? left;
    const url = URL.createObjectURL(
      new Blob([pcmWavBytes([left, right], sr, 24) as BlobPart], { type: "audio/wav" }),
    );
    const decoded = await getEngine().ensureBuffer(url);
    if (!decoded) {
      URL.revokeObjectURL(url);
      throw new Error("The new audio could not be loaded.");
    }
    const duration = left.length / sr;
    const earlier: AudioClip = { ...clip, alts: undefined, name: `${clip.name} (${was})` };
    updateClip(track.id, clip.id, {
      url,
      cloudPath: undefined,
      duration,
      offset: 0,
      length: duration,
      reverse: false,
      peaks: capturePeaks({ left, right, sampleRate: sr }),
      peaksSpan: undefined,
      alts: [earlier, ...(clip.alts ?? [])].slice(0, 8),
    });
  };
  const run = async (label: string, work: () => Promise<void>) => {
    if (busy) return;
    setBusy(label);
    try {
      await pause();
      await work();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That didn't work. Try again.");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="rounded-[3px] border border-primary/50 bg-surface-2 px-2 py-2">
      <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="Audio tools">
        <span className="mr-1 font-mono text-[11px] font-bold tracking-wider text-primary">
          AUDIO TOOLS
        </span>
        {TABS.map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant="ghost"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab((cur) => (cur === t.id ? null : t.id))}
            className={`h-8 px-2.5 font-mono text-[11px] tracking-wider ${tab === t.id ? "bg-primary/15 text-primary shadow-[inset_0_0_0_1px_var(--primary)]" : "text-foreground"}`}
          >
            {t.label}
          </Button>
        ))}
      </div>
      {tab && (
        <div className="mt-2 grid gap-2 text-xs" role="tabpanel">
          {tab === "comp" ? (
            <ClipComping key={compClipSignature(clip)} track={track} clip={clip} />
          ) : loadError ? (
            <p className="text-destructive">{loadError}</p>
          ) : !audio && tab !== "melodyne" ? (
            <p className="text-muted-foreground">Reading the clip…</p>
          ) : (
            <>
              {tab === "warp" && audio && (
                <WarpTool
                  key={clip.url}
                  audio={audio}
                  length={length}
                  gridClip={(transport.quantize ?? 4) * stepSec * rate}
                  beatClip={beatClip}
                  barClip={beatClip * (transport.beatsPerBar ?? 4)}
                  phaseSteps={clipStart}
                  stepClip={stepSec * rate}
                  busy={busy}
                  onApply={(markers, endDst) =>
                    void run("Warping…", async () => {
                      const out = await renderWarp(
                        audio.chs,
                        audio.sr,
                        warpSegments(markers, length, endDst),
                        pause,
                      );
                      await replaceAudio(out, audio.sr, "before warp");
                      toast.success("Clip warped", {
                        description:
                          "Timing changed, pitch kept. The earlier audio is under Takes in the track menu.",
                      });
                    })
                  }
                />
              )}
              {tab === "silence" && audio && (
                <SilenceTool
                  audio={audio}
                  length={length}
                  reversed={Boolean(clip.reverse)}
                  onApply={(regions) => {
                    const pieces = stripSilenceClips(
                      clip,
                      regions.map((r) => ({ start: r.start + offset, end: r.end + offset })),
                      stepSec,
                      uid,
                    );
                    if (!pieces.length) return;
                    updateTrack(track.id, {
                      clips: (track.clips ?? []).flatMap((c) => (c.id === clip.id ? pieces : [c])),
                      activeClipId: pieces[0]!.id,
                    });
                    toast.success(`Silence removed — ${pieces.length} clips`, {
                      description:
                        "Each piece has a short fade and stays in time. Undo brings the clip back.",
                    });
                    onClose();
                  }}
                />
              )}
              {tab === "chords" && audio && (
                <ChordTool
                  clip={clip}
                  busy={busy}
                  place={(t) => positionLabel(Math.floor(songStep(t)))}
                  onRead={() =>
                    void run("Reading chords…", async () => {
                      const phase = ((clipStart % 4) * stepSec * rate) % beatClip;
                      const chords = detectChords(audio.mono, audio.sr, 0, length, beatClip, phase);
                      updateClip(track.id, clip.id, { chords });
                      if (!chords.length)
                        toast("No clear chords found", {
                          description:
                            "Chord reading needs notes that ring together, like keys, pads or guitar.",
                        });
                    })
                  }
                  onClear={() => updateClip(track.id, clip.id, { chords: undefined })}
                  onTrack={() => {
                    const notes = chordNotes(
                      (clip.chords ?? []).map((c) => ({ ...c, kind: c.kind as ChordKind })),
                      stepSec,
                      rate,
                      uid,
                    ).map((n) => ({ ...n, step: n.step + Math.round(clipStart) }));
                    if (!notes.length) return;
                    const bar = stepsPerBar();
                    const last = Math.max(...notes.map((n) => n.step + n.length));
                    const id = addTrack("instrument", `${clip.name} CHORDS`, undefined, {
                      keepPanel: true,
                    });
                    updateTrack(id, { steps: Math.max(bar, Math.ceil(last / bar) * bar), notes });
                    toast.success("Chord track added", {
                      description: "The chords are now notes you can edit in the piano roll.",
                    });
                  }}
                />
              )}
              {tab === "lyrics" && audio && (
                <LyricTool
                  clip={clip}
                  busy={busy}
                  place={(t) => positionLabel(Math.floor(songStep(t)))}
                  onChange={(lyrics) => updateClip(track.id, clip.id, { lyrics })}
                  onWrite={() => {
                    if (TEST_MODE) {
                      toast("Lyric transcription is switched off in test mode.");
                      return;
                    }
                    if (length > LYRIC_LIMIT_SECONDS) {
                      toast("This clip is too long", {
                        description: "Trim it to ten minutes or less, then try again.",
                      });
                      return;
                    }
                    if (!requirePremium("Lyric transcription")) return;
                    void run("Writing down the lyrics…", async () => {
                      const form = new FormData();
                      form.append(
                        "file",
                        new Blob([speechWav(audio.mono, audio.sr) as BlobPart], {
                          type: "audio/wav",
                        }),
                        "clip.wav",
                      );
                      let res: Awaited<ReturnType<typeof transcribe>>;
                      try {
                        res = await transcribe({ data: form });
                      } catch (e) {
                        const msg = e instanceof Error ? e.message : "";
                        throw new Error(
                          /unauthor|401|sign in|jwt|session/i.test(msg)
                            ? "Sign in to write down lyrics, then try again."
                            : msg || "The lyrics couldn't be written down. Try again in a moment.",
                        );
                      }
                      announceAiUse();
                      if (!res.ok) throw new Error(res.error);
                      updateClip(track.id, clip.id, { lyrics: res.lines });
                      if (res.lines.length) toast.success("Lyrics written down");
                      else toast("No words were heard in this clip.");
                    });
                  }}
                />
              )}
              {tab === "pitch" && audio && (
                <PitchTool
                  key={clip.url}
                  audio={audio}
                  length={length}
                  busy={busy}
                  onApply={(edits) =>
                    void run("Tuning…", async () => {
                      const out = await renderPitch(audio.chs, audio.sr, edits, pause);
                      await replaceAudio(out, audio.sr, "before tuning");
                      toast.success("Notes re-pitched", {
                        description: "The earlier audio is under Takes in the track menu.",
                      });
                    })
                  }
                />
              )}
              {tab === "melodyne" && (
                <MelodyneTool
                  busy={busy}
                  ready={Boolean(audio)}
                  onSend={() => {
                    if (!audio) return;
                    downloadBlob(
                      new Blob(
                        [
                          pcmWavBytes(
                            [audio.chs[0]!, audio.chs[1] ?? audio.chs[0]!],
                            audio.sr,
                            24,
                          ) as BlobPart,
                        ],
                        { type: "audio/wav" },
                      ),
                      safeFileName(`${clip.name} for Melodyne`),
                    );
                    toast.success("Clip saved as a WAV file", {
                      description:
                        "Open it in Melodyne, save the tuned file, then bring it back here.",
                    });
                  }}
                  onReturn={(file) =>
                    void run("Bringing the file back…", async () => {
                      const buf = await decodeAudioFile(
                        getEngine().init(),
                        await file.arrayBuffer(),
                      );
                      const chs = Array.from(
                        { length: Math.min(2, buf.numberOfChannels) },
                        (_, c) => buf.getChannelData(c).slice(),
                      );
                      await replaceAudio(chs, buf.sampleRate, "before Melodyne");
                      toast.success("Tuned file is back in the clip", {
                        description:
                          "Same place on the timeline. The earlier audio is under Takes.",
                      });
                    })
                  }
                />
              )}
            </>
          )}
          {busy && (
            <p role="status" className="font-mono text-[11px] text-primary">
              {busy}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/* ───────────── shared picture of the clip ───────────── */

function Strip({
  peaks,
  height = 84,
  stripRef,
  onPointerDown,
  label,
  children,
}: {
  peaks: number[];
  height?: number;
  stripRef?: React.RefObject<HTMLDivElement | null>;
  onPointerDown?: (e: ReactPointerEvent<HTMLDivElement>) => void;
  label: string;
  children?: ReactNode;
}) {
  const path = useMemo(() => {
    const top = Math.max(0.0001, ...peaks);
    const n = peaks.length;
    let d = "";
    peaks.forEach((p, i) => {
      const x = ((i + 0.5) / n) * 100;
      const h = (p / top) * 46;
      d += `M${x.toFixed(2)} ${(50 - h).toFixed(2)}V${(50 + h).toFixed(2)}`;
    });
    return d;
  }, [peaks]);
  return (
    <div
      ref={stripRef}
      role="group"
      aria-label={label}
      onPointerDown={onPointerDown}
      className="relative w-full touch-none overflow-hidden rounded-[3px] border border-border bg-background/70"
      style={{ height }}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full text-foreground/60"
        aria-hidden
      >
        <path d={path} stroke="currentColor" strokeWidth={0.22} fill="none" />
      </svg>
      {children}
    </div>
  );
}

const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-2">{children}</div>
);
const Note = ({ children }: { children: ReactNode }) => (
  <p className="text-[11px] leading-relaxed text-muted-foreground">{children}</p>
);
const toolButton = "h-8 font-mono text-[11px] tracking-wider";

/* ───────────── warp ───────────── */

function WarpTool({
  audio,
  length,
  gridClip,
  beatClip,
  barClip,
  stepClip,
  phaseSteps,
  busy,
  onApply,
}: {
  audio: Loaded;
  length: number;
  gridClip: number;
  beatClip: number;
  barClip: number;
  stepClip: number;
  phaseSteps: number;
  busy: string;
  onApply: (markers: WarpMarker[], endDst: number) => void;
}) {
  const [markers, setMarkers] = useState<WarpMarker[]>([]);
  const [endDst, setEndDst] = useState(length);
  const [strength, setStrength] = useState(100);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<number | null>(null);
  const total = Math.max(length, endDst);
  const pct = (t: number) => `${(t / total) * 100}%`;
  const hits = useMemo(
    () => sampleOnsets(audio.chs, audio.sr, 0, 1).map((o) => o.at * length),
    [audio, length],
  );
  const gridPhase = (((phaseSteps * stepClip) % gridClip) + gridClip) % gridClip;
  const beatPhase = (((phaseSteps * stepClip) % beatClip) + beatClip) % beatClip;
  const beats = useMemo(() => {
    const out: number[] = [];
    for (
      let t = beatPhase > 1e-6 ? beatClip - beatPhase : 0;
      t < total && out.length < 400;
      t += beatClip
    )
      out.push(t);
    return out;
  }, [beatClip, beatPhase, total]);
  const timeAt = (e: { clientX: number; clientY: number }) => {
    const el = stripRef.current;
    if (!el) return 0;
    const r = canvasRect(el);
    const p = canvasPoint(e.clientX, e.clientY);
    return Math.max(0, Math.min(total, ((p.x - r.left) / Math.max(1, r.right - r.left)) * total));
  };
  /** Where in the audio a heard time comes from, through the current markers. */
  const srcAt = (dst: number) => {
    for (const s of warpSegments(markers, length, endDst))
      if (dst >= s.dst0 && dst <= s.dst1)
        return s.src0 + ((dst - s.dst0) / (s.dst1 - s.dst0)) * (s.src1 - s.src0);
    return Math.min(length, dst);
  };
  const moveMarker = (i: number, dst: number) =>
    setMarkers((ms) => {
      const lo = (ms[i - 1]?.dst ?? 0) + 0.02;
      const hi = (ms[i + 1]?.dst ?? endDst) - 0.02;
      return ms.map((m, j) => (j === i ? { ...m, dst: Math.max(lo, Math.min(hi, dst)) } : m));
    });
  const moved =
    markers.some((m) => Math.abs(m.dst - m.src) > 0.002) || Math.abs(endDst - length) > 0.002;
  const bars = Math.max(1, Math.round(length / barClip));

  return (
    <>
      <Strip
        peaks={audio.peaks}
        stripRef={stripRef}
        label="Warp markers on the clip"
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("[data-warp-marker]")) return;
          const dst = timeAt(e);
          const src = srcAt(dst);
          setMarkers((ms) => tidyMarkers([...ms, { src, dst }], length, endDst));
        }}
      >
        {beats.map((t) => (
          <span
            key={t}
            aria-hidden
            className="pointer-events-none absolute inset-y-0 w-px bg-primary/35"
            style={{ left: pct(t) }}
          />
        ))}
        {markers.map((m, i) => (
          <button
            key={`${m.src}`}
            type="button"
            data-warp-marker
            aria-label={`Warp marker ${i + 1}`}
            aria-valuetext={`${m.dst.toFixed(2)} s, moved ${((m.dst - m.src) * 1000).toFixed(0)} ms`}
            title="Drag to move this moment in time. Double-click to remove."
            className="absolute inset-y-0 w-5 -translate-x-1/2 cursor-ew-resize touch-none focus-visible:outline-2 focus-visible:outline-primary"
            style={{ left: pct(m.dst) }}
            onPointerDown={(e) => {
              e.stopPropagation();
              drag.current = i;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (drag.current === i) moveMarker(i, timeAt(e));
            }}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
            onDoubleClick={() => setMarkers((ms) => ms.filter((_, j) => j !== i))}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                e.preventDefault();
                e.stopPropagation();
                moveMarker(i, m.dst + (e.key === "ArrowRight" ? 0.01 : -0.01));
              } else if (e.key === "Delete" || e.key === "Backspace") {
                e.preventDefault();
                e.stopPropagation();
                setMarkers((ms) => ms.filter((_, j) => j !== i));
              }
            }}
          >
            <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-amber-400" />
            <span className="absolute left-1/2 top-0 size-3 -translate-x-1/2 rounded-b-sm bg-amber-400" />
          </button>
        ))}
        {endDst < length && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-0 bg-background/70"
            style={{ left: pct(endDst) }}
          />
        )}
      </Strip>
      <Row>
        <Button
          size="sm"
          variant="secondary"
          className={toolButton}
          title="Put a marker on every hit found in the clip"
          onClick={() => {
            setMarkers(
              tidyMarkers(
                hits.map((t) => ({ src: t, dst: t })),
                length,
                endDst,
              ),
            );
            if (!hits.length) toast("No clear hits found in this clip.");
          }}
        >
          FIND HITS
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className={toolButton}
          title="Move every hit to the nearest grid line of the song"
          onClick={() => {
            const ms = tidyMarkers(
              quantizeMarkers(hits, gridClip, gridPhase, strength / 100),
              length,
              endDst,
            );
            setMarkers(ms);
            if (!ms.length) toast("No clear hits found in this clip.");
          }}
        >
          HITS TO GRID
        </Button>
        <label className="flex items-center gap-2 font-mono text-[11px]">
          STRENGTH
          <Slider
            aria-label="Hits to grid strength"
            value={[strength]}
            min={10}
            max={100}
            step={5}
            onValueChange={([v = 100]) => setStrength(v)}
            className="w-28"
          />
          <span className="w-9 text-primary">{strength}%</span>
        </label>
        <Button
          size="sm"
          variant="secondary"
          className={toolButton}
          title="Stretch the whole clip to whole bars at the song tempo, keeping its pitch"
          onClick={() => setEndDst(bars * barClip)}
        >
          FIT TO {bars} BAR{bars === 1 ? "" : "S"}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className={toolButton}
          onClick={() => {
            setMarkers([]);
            setEndDst(length);
          }}
        >
          CLEAR
        </Button>
        <Button
          size="sm"
          className={`${toolButton} ml-auto`}
          disabled={!moved || Boolean(busy)}
          onClick={() => onApply(markers, endDst)}
        >
          APPLY WARP
        </Button>
      </Row>
      <Note>
        Click the wave to add a marker, then drag it: the audio before and after stretches to follow
        while the pitch stays the same. Blue lines are the song's beats. {markers.length} marker
        {markers.length === 1 ? "" : "s"} · clip {length.toFixed(2)} s → {endDst.toFixed(2)} s.
      </Note>
    </>
  );
}

/* ───────────── strip silence ───────────── */

function SilenceTool({
  audio,
  length,
  reversed,
  onApply,
}: {
  audio: Loaded;
  length: number;
  reversed: boolean;
  onApply: (regions: { start: number; end: number }[]) => void;
}) {
  const [opts, setOpts] = useState(SILENCE_DEFAULTS);
  const regions = useMemo(
    () => soundRegions(audio.mono, audio.sr, 0, length, opts),
    [audio, length, opts],
  );
  const kept = regions.reduce((s, r) => s + r.end - r.start, 0);
  const controls: {
    key: keyof typeof opts;
    label: string;
    min: number;
    max: number;
    step: number;
    show: string;
  }[] = [
    {
      key: "thresholdDb",
      label: "QUIETER THAN",
      min: -70,
      max: -10,
      step: 1,
      show: `${opts.thresholdDb} dB`,
    },
    {
      key: "minSilence",
      label: "GAPS LONGER THAN",
      min: 0.05,
      max: 2,
      step: 0.05,
      show: `${opts.minSilence.toFixed(2)} s`,
    },
    {
      key: "pad",
      label: "KEEP AROUND SOUND",
      min: 0,
      max: 0.3,
      step: 0.005,
      show: `${Math.round(opts.pad * 1000)} ms`,
    },
  ];
  return (
    <>
      <Strip peaks={audio.peaks} label="Sound that will be kept">
        {regions.map((r) => (
          <span
            key={r.start}
            aria-hidden
            className="pointer-events-none absolute inset-y-0 border-x border-primary bg-primary/20"
            style={{
              left: `${(r.start / length) * 100}%`,
              width: `${((r.end - r.start) / length) * 100}%`,
            }}
          />
        ))}
      </Strip>
      <div className="grid gap-2 sm:grid-cols-3">
        {controls.map((c) => (
          <label key={c.key} className="grid gap-1 font-mono text-[11px]">
            <span className="flex justify-between">
              {c.label} <span className="text-primary">{c.show}</span>
            </span>
            <Slider
              aria-label={c.label}
              value={[opts[c.key]]}
              min={c.min}
              max={c.max}
              step={c.step}
              onValueChange={([v = c.min]) => setOpts((o) => ({ ...o, [c.key]: v }))}
            />
          </label>
        ))}
      </div>
      <Row>
        <span className="font-mono text-[11px]">
          {regions.length} piece{regions.length === 1 ? "" : "s"} · keeps {kept.toFixed(2)} s of{" "}
          {length.toFixed(2)} s
        </span>
        <Button
          size="sm"
          className={`${toolButton} ml-auto`}
          disabled={reversed || !regions.length || kept > length - 0.02}
          onClick={() => onApply(regions)}
        >
          STRIP SILENCE
        </Button>
      </Row>
      <Note>
        {reversed
          ? "Switch REVERSE off first — strip silence works on clips that play forwards."
          : "Highlighted parts stay; the gaps between them are removed. Every piece gets a short fade in and out so the cuts don't click, and nothing is deleted from your recording."}
      </Note>
    </>
  );
}

/* ───────────── chords ───────────── */

function ChordTool({
  clip,
  busy,
  place,
  onRead,
  onClear,
  onTrack,
}: {
  clip: AudioClip;
  busy: string;
  place: (t: number) => string;
  onRead: () => void;
  onClear: () => void;
  onTrack: () => void;
}) {
  const chords = clip.chords ?? [];
  return (
    <>
      <Row>
        <Button
          size="sm"
          variant="secondary"
          className={toolButton}
          disabled={Boolean(busy)}
          onClick={onRead}
        >
          {chords.length ? "READ CHORDS AGAIN" : "READ CHORDS"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className={toolButton}
          disabled={!chords.length}
          onClick={onTrack}
        >
          ADD AS CHORD TRACK
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className={toolButton}
          disabled={!chords.length}
          onClick={onClear}
        >
          CLEAR
        </Button>
      </Row>
      {chords.length > 0 && (
        <ul
          className="flex max-h-32 flex-wrap gap-1 overflow-y-auto"
          aria-label="Chords in this clip"
        >
          {chords.map((c) => (
            <li
              key={c.t}
              className="rounded-[3px] border border-border bg-background/70 px-2 py-1 font-mono text-[11px]"
            >
              <span className="text-muted-foreground">{place(c.t)}</span>{" "}
              <span className="text-sm font-bold text-primary">
                {chordLabel({ root: c.root, kind: c.kind as ChordKind })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Note>
        Reads the chords one beat at a time, on your computer — no AI use. It listens for major,
        minor, 7th, sus and diminished chords and is a best reading, most reliable on keys, pads and
        guitar; check it by ear. Read again after trimming or moving the clip.
      </Note>
    </>
  );
}

/* ───────────── lyrics ───────────── */

function LyricTool({
  clip,
  busy,
  place,
  onWrite,
  onChange,
}: {
  clip: AudioClip;
  busy: string;
  place: (t: number) => string;
  onWrite: () => void;
  onChange: (lyrics: AudioClip["lyrics"]) => void;
}) {
  const lines = clip.lyrics ?? [];
  return (
    <>
      <Row>
        <Button
          size="sm"
          variant="secondary"
          className={toolButton}
          disabled={Boolean(busy)}
          onClick={onWrite}
        >
          {lines.length ? "WRITE DOWN AGAIN" : "WRITE DOWN LYRICS"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className={toolButton}
          disabled={!lines.length}
          onClick={() =>
            void navigator.clipboard
              .writeText(lines.map((l) => l.text).join("\n"))
              .then(() => toast.success("Lyrics copied"))
              .catch(() => toast.error("Couldn't copy. Select the lines and copy them by hand."))
          }
        >
          COPY LYRICS
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className={toolButton}
          disabled={!lines.length}
          onClick={() => onChange(undefined)}
        >
          CLEAR
        </Button>
      </Row>
      {lines.length > 0 && (
        <ul className="grid max-h-44 gap-1 overflow-y-auto" aria-label="Lyrics in this clip">
          {lines.map((l, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="w-20 shrink-0 font-mono text-[11px] text-muted-foreground">
                {l.t == null ? "—" : `${place(l.t)} · ${lyricTime(l.t)}`}
              </span>
              <Input
                value={l.text}
                aria-label={`Lyric line ${i + 1}`}
                className="h-8 text-xs"
                onChange={(e) =>
                  onChange(lines.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))
                }
              />
            </li>
          ))}
        </ul>
      )}
      <Note>
        Sends this clip's audio to the AI lyric writer and brings back each line with its bar and
        time. Uses 1 AI use. Works best on a vocal on its own; you can correct any line by typing.
      </Note>
    </>
  );
}

/* ───────────── note pitch ───────────── */

function PitchTool({
  audio,
  length,
  busy,
  onApply,
}: {
  audio: Loaded;
  length: number;
  busy: string;
  onApply: (edits: { start: number; end: number; semitones: number }[]) => void;
}) {
  const [notes, setNotes] = useState<SungNote[] | null>(null);
  const [shift, setShift] = useState<number[]>([]);
  const [picked, setPicked] = useState(0);
  const [snap, setSnap] = useState(true);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<{ i: number; y: number; from: number } | null>(null);
  const find = () => {
    const found = detectNotes(audio.mono, audio.sr, 0, length);
    setNotes(found);
    setShift(found.map(() => 0));
    setPicked(0);
    if (!found.length)
      toast("No single notes found", {
        description:
          "This works on one voice at a time — a vocal, a bass or a lead — not on chords or drums.",
      });
  };
  const lo =
    Math.floor(
      Math.min(
        ...(notes?.map((n, i) => n.midi + (shift[i] ?? 0)) ?? [60]),
        ...(notes?.map((n) => n.midi) ?? [60]),
      ),
    ) - 2;
  const hi =
    Math.ceil(
      Math.max(
        ...(notes?.map((n, i) => n.midi + (shift[i] ?? 0)) ?? [60]),
        ...(notes?.map((n) => n.midi) ?? [60]),
      ),
    ) + 2;
  const span = Math.max(4, hi - lo);
  const H = 150;
  const yOf = (m: number) => ((hi - m) / span) * H;
  const setTo = (i: number, target: number) =>
    setShift((s) =>
      s.map((v, j) =>
        j === i ? Math.max(-12, Math.min(12, target - (notes?.[i]?.midi ?? 0))) : v,
      ),
    );
  const edited = shift.some((v) => Math.abs(v) > 0.005);
  const cur = notes?.[picked];
  return (
    <>
      <Row>
        <Button size="sm" variant="secondary" className={toolButton} onClick={find}>
          {notes ? "FIND NOTES AGAIN" : "FIND NOTES"}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className={toolButton}
          disabled={!notes?.length}
          title="Move every note to the nearest true note"
          onClick={() => notes && setShift(notes.map((n) => Math.round(n.midi) - n.midi))}
        >
          CORRECT ALL
        </Button>
        <Button
          size="sm"
          variant="ghost"
          aria-pressed={snap}
          className={`${toolButton} ${snap ? "bg-primary/15 text-primary" : ""}`}
          onClick={() => setSnap((v) => !v)}
        >
          SNAP TO NOTES
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className={toolButton}
          disabled={!edited}
          onClick={() => setShift((s) => s.map(() => 0))}
        >
          RESET
        </Button>
        <Button
          size="sm"
          className={`${toolButton} ml-auto`}
          disabled={!edited || Boolean(busy)}
          onClick={() =>
            notes &&
            onApply(notes.map((n, i) => ({ start: n.start, end: n.end, semitones: shift[i] ?? 0 })))
          }
        >
          APPLY PITCH
        </Button>
      </Row>
      {notes && notes.length > 0 && (
        <div
          ref={boxRef}
          role="group"
          aria-label="Notes in this clip"
          className="relative w-full touch-none overflow-hidden rounded-[3px] border border-border bg-background/70"
          style={{ height: H }}
        >
          {Array.from({ length: span + 1 }, (_, k) => lo + k).map((m) => (
            <span
              key={m}
              aria-hidden
              className={`pointer-events-none absolute inset-x-0 border-t ${m % 12 === 0 ? "border-primary/40" : "border-border/50"}`}
              style={{ top: yOf(m) }}
            >
              {m % 12 === 0 && (
                <span className="absolute left-1 -top-2 font-mono text-[10px] text-primary">
                  {midiName(m)}
                </span>
              )}
            </span>
          ))}
          {notes.map((n, i) => {
            const now = n.midi + (shift[i] ?? 0);
            return (
              <button
                key={n.start}
                type="button"
                aria-label={`Note ${i + 1}`}
                aria-valuetext={`${midiName(now)}, moved ${(shift[i] ?? 0).toFixed(2)} semitones`}
                aria-pressed={picked === i}
                title="Drag up or down to change this note's pitch"
                className={`absolute min-w-3 cursor-ns-resize touch-none rounded-full border ${picked === i ? "border-foreground bg-primary" : "border-primary/60 bg-primary/55"}`}
                style={{
                  left: `${(n.start / length) * 100}%`,
                  width: `${((n.end - n.start) / length) * 100}%`,
                  top: yOf(now) - 7,
                  height: 14,
                }}
                onPointerDown={(e) => {
                  setPicked(i);
                  const p = canvasPoint(e.clientX, e.clientY);
                  drag.current = { i, y: p.y, from: now };
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  const d = drag.current;
                  if (!d || d.i !== i) return;
                  const p = canvasPoint(e.clientX, e.clientY);
                  const raw = d.from + ((d.y - p.y) / H) * span;
                  setTo(i, snap ? Math.round(raw) : Math.round(raw * 10) / 10);
                }}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                  e.preventDefault();
                  e.stopPropagation();
                  const dir = e.key === "ArrowUp" ? 1 : -1;
                  setTo(i, e.shiftKey ? now + dir * 0.1 : Math.round(now) + dir);
                }}
              />
            );
          })}
        </div>
      )}
      {cur && (
        <p className="font-mono text-[11px]">
          Note {picked + 1}: sung {midiName(cur.midi)} {centsText(cur.midi)} → plays{" "}
          <span className="text-primary">
            {midiName(cur.midi + (shift[picked] ?? 0))} {centsText(cur.midi + (shift[picked] ?? 0))}
          </span>
        </p>
      )}
      <Note>
        SYNCLAB's own note editor: it finds each sung or played note and lets you move it up or down
        (arrow keys move a semitone, Shift + arrow 10 cents). For one voice at a time — vocals, bass
        or a lead. Large moves change the character of a voice; a semitone or two sounds most
        natural.
      </Note>
    </>
  );
}
const centsText = (m: number) => {
  const c = Math.round((m - Math.round(m)) * 100);
  return c === 0 ? "" : `${c > 0 ? "+" : ""}${c} cents`;
};

/* ───────────── Melodyne ───────────── */

function MelodyneTool({
  busy,
  ready,
  onSend,
  onReturn,
}: {
  busy: string;
  ready: boolean;
  onSend: () => void;
  onReturn: (file: File) => void;
}) {
  const input = useRef<HTMLInputElement | null>(null);
  return (
    <>
      <Row>
        <Button
          size="sm"
          variant="secondary"
          className={toolButton}
          disabled={!ready}
          onClick={onSend}
        >
          1 · SAVE CLIP FOR MELODYNE
        </Button>
        <Button
          size="sm"
          variant="secondary"
          className={toolButton}
          disabled={Boolean(busy)}
          onClick={() => input.current?.click()}
        >
          2 · BRING BACK TUNED FILE
        </Button>
        <input
          ref={input}
          type="file"
          accept="audio/*,.wav,.aif,.aiff,.flac,.mp3"
          className="hidden"
          aria-label="Tuned audio file from Melodyne"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) onReturn(file);
          }}
        />
      </Row>
      <Note>
        Melodyne itself and ARA plug-ins can't run inside a web browser, so SYNCLAB can't open
        Melodyne in this window — that isn't faked here. Instead: save this clip as a 24-bit WAV,
        tune it in Melodyne on your computer (standalone, or in any program you own it for), export
        it at the same length, and bring it back. It lands in the same place on the timeline and the
        earlier audio stays under Takes. For quick fixes without leaving SYNCLAB, use NOTE PITCH.
      </Note>
    </>
  );
}
