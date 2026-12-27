import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useStudioLatest, useStudioSelect } from "@/lib/synclab/store";
import { getEngine } from "@/lib/synclab/audio-engine";
import { clipRate, type AudioClip, type Track } from "@/lib/synclab/types";
import { visibleClipPeaks } from "@/lib/synclab/clip-peaks";
import { stepSeconds } from "@/lib/synclab/timebase";
import { uid } from "@/lib/synclab/presets";
import {
  COMP_MAX_SECONDS,
  COMP_MAX_TAKES,
  compClipPatch,
  compClipSignature,
  compSource,
  compShift,
  splitCompSection,
  type CompSection,
} from "@/lib/synclab/vocal-comp";
import { compInBackground } from "@/lib/synclab/vocal-comp-run";
import { WaveformView } from "./WaveformView";
import { EffectScroll } from "./EffectScroll";

interface Take {
  id: string;
  label: string;
  clip: AudioClip;
  buffer?: AudioBuffer;
  error?: string;
}
interface Preview {
  url: string;
  peaks: number[];
  signature: string;
  bpm: number;
  applied: boolean;
}
const small = "min-h-10 px-3 text-xs font-bold";

/** An explicit draft over existing alternate takes. Only Apply writes the rendered clip. */
export function ClipComping({ track, clip }: { track: Track; clip: AudioClip }) {
  const latest = useStudioLatest();
  const bpm = useStudioSelect((api) => api.transport.bpm);
  const seconds = (clip.length ?? clip.duration - (clip.offset ?? 0)) / clipRate(clip);
  const [takes, setTakes] = useState<Take[]>(() => [
    { id: "current", label: "Current take", clip },
    ...(clip.alts ?? [])
      .slice(0, COMP_MAX_TAKES - 1)
      .map((c, i) => ({ id: `take-${i}`, label: `Take ${i + 1}`, clip: c })),
  ]);
  const [sections, setSections] = useState<CompSection[]>([
    { start: 0, end: seconds, takeId: "current" },
  ]);
  const [selected, setSelected] = useState(0);
  const [split, setSplit] = useState((seconds / 2).toFixed(3));
  const [joinMs, setJoinMs] = useState(10);
  const [busy, setBusy] = useState(false);
  const [busyMessage, setBusyMessage] = useState("Building comp…");
  const [progress, setProgress] = useState(0);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [playing, setPlaying] = useState(false);
  const imports = useRef<AudioClip[]>([]);
  const result = useRef<Preview | null>(null);
  const player = useRef<HTMLAudioElement | null>(null);
  const job = useRef<AbortController | null>(null);
  const alive = useRef(true);
  const fileInput = useRef<HTMLInputElement>(null);
  const stopPreview = () => {
    player.current?.pause();
    player.current = null;
    setPlaying(false);
  };
  const clearPreview = () => {
    stopPreview();
    if (result.current && !result.current.applied) URL.revokeObjectURL(result.current.url);
    result.current = null;
    setPreview(null);
  };
  useEffect(() => {
    alive.current = true;
    const importedFiles = imports.current;
    let off = false;
    void (async () => {
      for (const take of takes) {
        try {
          const buffer = take.clip.url ? await getEngine().ensureBuffer(take.clip.url) : null;
          if (off) return;
          setTakes((ts) =>
            ts.map((t) =>
              t.id === take.id
                ? { ...t, ...(buffer ? { buffer } : { error: "Audio unavailable" }) }
                : t,
            ),
          );
        } catch {
          if (!off)
            setTakes((ts) =>
              ts.map((t) => (t.id === take.id ? { ...t, error: "Audio unavailable" } : t)),
            );
        }
      }
    })();
    return () => {
      off = true;
      alive.current = false;
      job.current?.abort();
      player.current?.pause();
      if (result.current && !result.current.applied) URL.revokeObjectURL(result.current.url);
      if (!result.current?.applied)
        for (const c of importedFiles) if (c.url) URL.revokeObjectURL(c.url);
    };
    // The parent keys this draft by clip audio/settings; imported takes load in their own event.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cover = (take: Take, section: CompSection) => {
    if (!take.buffer) return false;
    const shift = compShift(clip, take.clip, stepSeconds(bpm));
    const length =
      Math.min(
        take.clip.length ?? take.clip.duration - (take.clip.offset ?? 0),
        take.buffer.duration - (take.clip.offset ?? 0),
      ) / clipRate(take.clip);
    const tolerance = 2 / take.buffer.sampleRate / clipRate(take.clip);
    return section.start + shift >= -tolerance && section.end + shift <= length + tolerance;
  };
  const active = sections[selected] ?? sections[0]!;
  const build = async () => {
    if (busy) return;
    const api = latest();
    if (api.transport.recording) {
      toast("Finish recording before building a comp.");
      return;
    }
    const chosen = takes.filter((t) => sections.some((s) => s.takeId === t.id));
    if (
      chosen.some((t) => !t.buffer) ||
      sections.some((s) => !takes.some((t) => t.id === s.takeId && cover(t, s)))
    ) {
      toast("Choose a ready take that covers every section.");
      return;
    }
    const bytes = chosen.reduce(
      (sum, t) =>
        sum +
        Math.min(t.buffer!.numberOfChannels, 2) *
          Math.min(
            t.buffer!.length,
            Math.ceil((t.clip.length ?? t.clip.duration) * t.buffer!.sampleRate),
          ) *
          4,
      0,
    );
    if (bytes > 128 * 1024 * 1024) {
      toast("These takes are too large together", {
        description: "Comp a shorter region or use fewer takes (128 MB audio limit).",
      });
      return;
    }
    clearPreview();
    setBusyMessage("Building comp…");
    setBusy(true);
    setProgress(0);
    const controller = new AbortController();
    job.current = controller;
    try {
      const sources = chosen.map((t) =>
        compSource(t.id, t.clip, t.buffer!, clip, stepSeconds(api.transport.bpm)),
      );
      const sr =
        takes.find((t) => t.id === "current")?.buffer?.sampleRate ?? chosen[0]!.buffer!.sampleRate;
      const rendered = await compInBackground(
        sources,
        sections,
        sr,
        seconds,
        joinMs / 1000,
        controller.signal,
        (p) => {
          if (alive.current) setProgress(Math.round(p * 100));
        },
      );
      if (!alive.current || controller.signal.aborted) return;
      const ready: Preview = {
        url: URL.createObjectURL(rendered.blob),
        peaks: rendered.peaks,
        signature: compClipSignature(clip),
        bpm: api.transport.bpm,
        applied: false,
      };
      result.current = ready;
      setPreview(ready);
    } catch (error) {
      if (alive.current && !controller.signal.aborted)
        toast.error(error instanceof Error ? error.message : "Comp could not be built.");
    } finally {
      if (alive.current) {
        setBusy(false);
        job.current = null;
      }
    }
  };
  const importTakes = async (files: FileList | null) => {
    if (!files?.length || busy) return;
    clearPreview();
    setBusyMessage("Reading takes…");
    setBusy(true);
    try {
      for (const file of Array.from(files).slice(0, COMP_MAX_TAKES - takes.length)) {
        if (file.size > 64 * 1024 * 1024) {
          toast(`${file.name}: choose a file under 64 MB.`);
          continue;
        }
        const url = URL.createObjectURL(file);
        let kept = false;
        try {
          const buffer = await getEngine().ensureBuffer(url);
          if (!alive.current) {
            URL.revokeObjectURL(url);
            return;
          }
          if (!buffer || buffer.duration > COMP_MAX_SECONDS)
            throw new Error("Choose an audio take ten minutes or less.");
          const id = uid();
          const c: AudioClip = {
            id,
            name: file.name,
            duration: buffer.duration,
            length: buffer.duration,
            start: clip.start ?? 0,
            offset: 0,
            peaks: takePeaks(buffer),
            url,
          };
          imports.current.push(c);
          kept = true;
          setTakes((ts) => [...ts, { id, label: file.name, clip: c, buffer }]);
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Could not read that take.");
        } finally {
          if (!kept) URL.revokeObjectURL(url);
        }
      }
    } finally {
      if (alive.current) setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  };
  return (
    <section aria-label="Vocal comping" className="grid gap-3 text-sm text-foreground">
      <p className="text-muted-foreground">
        Split the clip into sections, select a section, then choose its best take below. Imports
        must begin at the same song position as this clip; shorter takes can cover shorter sections.
        This is a draft until Apply. Originals remain under Takes.
      </p>
      {seconds > COMP_MAX_SECONDS ? (
        <p className="text-destructive">Trim to ten minutes or less before comping.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-xs font-bold">
              Split at (seconds)
              <Input
                type="number"
                min={0.02}
                max={seconds - 0.02}
                step={0.001}
                value={split}
                aria-label="Split comp at seconds"
                className="h-10 w-32"
                disabled={busy}
                onChange={(e) => setSplit(e.target.value)}
              />
            </label>
            <Button
              className={small}
              variant="secondary"
              disabled={busy || sections.length >= 64}
              onClick={() => {
                const next = splitCompSection(sections, Number(split));
                if (next === sections) {
                  toast("Split inside a section, leaving at least 20 ms on each side.");
                  return;
                }
                clearPreview();
                setSections(next);
                setSelected(next.findIndex((s) => s.start === Number(split)));
              }}
            >
              Split section
            </Button>
            <label className="grid gap-1 text-xs font-bold">
              Join fade
              <select
                aria-label="Comp join fade"
                value={joinMs}
                disabled={busy}
                className="h-10 rounded-md border border-border bg-background px-2"
                onChange={(e) => {
                  clearPreview();
                  setJoinMs(Number(e.target.value));
                }}
              >
                {[2, 5, 10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n} ms
                  </option>
                ))}
              </select>
            </label>
            <Button
              className={small}
              variant="outline"
              disabled={busy || takes.length >= COMP_MAX_TAKES}
              onClick={() => fileInput.current?.click()}
            >
              Load aligned takes
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="audio/*,.wav,.aiff,.aif,.mp3,.m4a,.flac"
              multiple
              className="hidden"
              aria-label="Load aligned vocal takes"
              onChange={(e) => {
                void importTakes(e.target.files);
              }}
            />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Comp sections">
            {sections.map((s, i) => (
              <Button
                key={s.start}
                variant={selected === i ? "default" : "outline"}
                aria-pressed={selected === i}
                aria-label={`Select comp section ${i + 1}`}
                disabled={busy}
                className={small}
                onClick={() => setSelected(i)}
              >
                Section {i + 1} · {s.start.toFixed(2)}–{s.end.toFixed(2)} s
              </Button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span>
              Section {selected + 1}: {takes.find((t) => t.id === active.takeId)?.label}
            </span>
            {selected < sections.length - 1 && (
              <Button
                variant="ghost"
                className={small}
                disabled={busy}
                onClick={() => {
                  clearPreview();
                  setSections(
                    sections.flatMap((s, i) =>
                      i === selected
                        ? [{ ...s, end: sections[i + 1]!.end }]
                        : i === selected + 1
                          ? []
                          : [s],
                    ),
                  );
                }}
              >
                Merge with next section
              </Button>
            )}
          </div>
          <div className="flex max-h-[360px] min-h-32 flex-col overflow-hidden rounded-md border border-border">
            <EffectScroll touch label="Scroll vocal takes">
              <div className="grid gap-2 p-2" role="group" aria-label="Vocal take lanes">
                {takes.map((t) => (
                  <div
                    key={t.id}
                    className="grid gap-2 rounded-md border border-border bg-surface p-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 break-words font-bold">{t.label}</span>
                      <Button
                        className={small}
                        variant={active.takeId === t.id ? "default" : "outline"}
                        aria-pressed={active.takeId === t.id}
                        aria-label={`Use ${t.label} for section ${selected + 1}`}
                        disabled={busy || !cover(t, active)}
                        onClick={() => {
                          clearPreview();
                          setSections((ss) =>
                            ss.map((s, i) => (i === selected ? { ...s, takeId: t.id } : s)),
                          );
                        }}
                      >
                        Use for section {selected + 1}
                      </Button>
                    </div>
                    <div className="h-10">
                      <WaveformView
                        peaks={visibleClipPeaks(t.clip)}
                        label={`${t.label} waveform`}
                      />
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {t.error ??
                        (!t.buffer
                          ? "Reading take…"
                          : `${t.buffer.duration.toFixed(2)} s · ${cover(t, active) ? "Covers this section" : "Does not cover this section"}`)}
                    </p>
                  </div>
                ))}
              </div>
            </EffectScroll>
          </div>
          {preview && (
            <div
              className="grid gap-2 rounded-md border border-primary/50 p-2"
              aria-label="Comp preview"
            >
              <div className="h-16">
                <WaveformView peaks={preview.peaks} label="Compiled vocal waveform" />
              </div>
              <p className="text-xs">
                Ready · {seconds.toFixed(2)} s · {sections.length} section(s) · dry preview, without
                channel effects.
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              className={small}
              disabled={busy || !takes.some((t) => t.buffer)}
              onClick={() => {
                void build();
              }}
            >
              Build comp preview
            </Button>
            {busy && (
              <Button
                className={small}
                variant="outline"
                onClick={() => job.current?.abort()}
                disabled={!job.current}
              >
                Cancel build
              </Button>
            )}
            {preview && (
              <>
                <Button
                  className={small}
                  variant="secondary"
                  onClick={() => {
                    if (playing) {
                      stopPreview();
                      return;
                    }
                    const audio = new Audio(preview.url);
                    player.current?.pause();
                    player.current = audio;
                    audio.onended = () => {
                      if (alive.current) setPlaying(false);
                    };
                    void audio
                      .play()
                      .then(() => {
                        if (alive.current) setPlaying(true);
                      })
                      .catch(() => toast.error("Tap Play preview again to allow audio."));
                  }}
                >
                  {playing ? "Stop comp preview" : "Play comp preview"}
                </Button>
                <Button
                  className={small}
                  disabled={busy}
                  onClick={async () => {
                    const api = latest();
                    const current = api.tracks
                      .find((t) => t.id === track.id)
                      ?.clips?.find((c) => c.id === clip.id);
                    if (
                      api.transport.recording ||
                      api.transport.bpm !== preview.bpm ||
                      !current ||
                      compClipSignature(current) !== preview.signature
                    ) {
                      toast("Clip changed — build the comp again after recording.");
                      return;
                    }
                    setBusyMessage("Loading comp…");
                    setBusy(true);
                    try {
                      const buffer = await getEngine().ensureBuffer(preview.url);
                      if (!alive.current) return;
                      if (!buffer) throw new Error("The comp could not be loaded. Build it again.");
                      const now = latest();
                      const still = now.tracks
                        .find((t) => t.id === track.id)
                        ?.clips?.find((c) => c.id === clip.id);
                      if (
                        now.transport.recording ||
                        now.transport.bpm !== preview.bpm ||
                        !still ||
                        compClipSignature(still) !== preview.signature
                      ) {
                        toast("Clip changed — build again.");
                        return;
                      }
                      stopPreview();
                      preview.applied = true;
                      now.updateClip(
                        track.id,
                        clip.id,
                        compClipPatch(still, preview.url, seconds, preview.peaks, imports.current),
                      );
                      toast.success("Vocal comp applied", {
                        description:
                          "Same timeline position. Originals are under Takes; Undo restores the previous clip. Save manually to keep it.",
                      });
                    } catch (error) {
                      if (alive.current)
                        toast.error(
                          error instanceof Error ? error.message : "The comp could not be applied.",
                        );
                    } finally {
                      if (alive.current) setBusy(false);
                    }
                  }}
                >
                  Apply vocal comp
                </Button>
              </>
            )}
          </div>
          {busy && (
            <p role="status">
              {busyMessage} {job.current ? `${progress}%` : ""}
            </p>
          )}
          <p className="text-xs text-muted-foreground">
            Up to 16 takes and 64 sections; ten-minute clip / 128 MB selected audio limit. No
            automatic phrase alignment or pitch correction. Joins keep the clip length unchanged;
            overloaded comp audio is peak-reduced to avoid WAV clipping. Close without Apply to
            discard this draft.
          </p>
        </>
      )}
    </section>
  );
}

/** Real sampled peaks for a newly loaded take; bounded work while the song plays. */
function takePeaks(buffer: AudioBuffer): number[] {
  const input = buffer.getChannelData(0);
  return Array.from({ length: 256 }, (_, bin) => {
    let peak = 0;
    for (let j = 0; j < 64; j++) {
      const index = Math.min(input.length - 1, Math.floor(((bin + j / 64) / 256) * input.length));
      peak = Math.max(peak, Math.abs(input[index] ?? 0));
    }
    return peak;
  });
}
