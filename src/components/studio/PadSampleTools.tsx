import { useEffect, useRef, useState } from "react";
import { Play, Scissors, Square, ArrowRight, Waves, Music2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { WaveformView } from "./WaveformView";
import { getEngine } from "@/lib/synclab/audio-engine";
import { encodeWav } from "@/lib/synclab/bounce";
import { detectSampleChops } from "@/lib/synclab/sample-chops";
import { detectBpm } from "@/lib/synclab/dj";
import {
  beatCuts,
  detectSampleKey,
  findBestSamples,
  heardBpm,
  keyShiftPercent,
  randomSamples,
  sampleKeyName,
  sampleOnsets,
  tempoMatchPercent,
  trimmedMono,
} from "@/lib/synclab/sample-finder";
import {
  cropPadPeaks,
  distributePadChops,
  firstPadChopTargets,
  padChopRanges,
} from "@/lib/synclab/pad-chops";
import { getPadBank, setPadBank, type SavedPad } from "@/lib/synclab/pad-session";
import { toast } from "sonner";

export function PadSampleTools({
  id,
  pad,
  manual,
  songBpm,
  onManual,
  onPatch,
  onPreview,
  onStop,
  onStopTarget,
  onDestination,
}: {
  id: number;
  pad: SavedPad;
  manual: boolean;
  /** the song's tempo, for Match song tempo */
  songBpm: number;
  onManual: () => void;
  onPatch: (patch: Partial<SavedPad>) => void;
  onPreview: (start: number, end: number) => void;
  onStop: () => void;
  onStopTarget: (id: number) => void;
  onDestination: (id: number) => void;
}) {
  const [selected, setSelected] = useState<number[]>([]);
  const [destination, setDestination] = useState(-1);
  const [percent, setPercent] = useState(100);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [shift, setShift] = useState(0);
  const workerRef = useRef<Worker | null>(null);
  useEffect(() => () => workerRef.current?.terminate(), []);
  const ranges = padChopRanges(pad);
  const chosen = selected.filter((i) => Boolean(ranges[i]));
  const duration = pad.duration * (pad.end - pad.start);
  const keyText =
    pad.keyRoot === undefined
      ? "Key not read"
      : `Key ${sampleKeyName(pad.keyRoot, !!pad.keyMinor, pad.pitch)}`;
  const tempoText = pad.sampleBpm
    ? `${heardBpm(pad.sampleBpm, pad.pitch).toFixed(1)} BPM`
    : "tempo not read";
  /** Semitone shifts that keep the pad's tune inside its ±24 range. */
  const shifts = Array.from({ length: 25 }, (_, i) => i - 12).filter(
    (n) => Math.abs(pad.pitch + n) <= 24,
  );
  const patchCuts = (slices: number[]) => {
    setSelected([]);
    onPatch({ slices });
  };

  const autoChop = async () => {
    setBusy(true);
    try {
      const buffer = await getEngine().ensureBuffer(pad.url);
      if (!buffer) throw new Error("Sample audio is unavailable");
      const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
        buffer.getChannelData(i),
      );
      patchCuts(detectSampleChops(channels, buffer.sampleRate, pad.start, pad.end, 0.6));
    } catch (error) {
      toast.error("Could not chop sample", { description: String(error) });
    } finally {
      setBusy(false);
    }
  };

  const pcm = async () => {
    const buffer = await getEngine().ensureBuffer(pad.url);
    if (!buffer) throw new Error("Sample audio is unavailable");
    return {
      buffer,
      channels: Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i)),
    };
  };

  /** Find samples: the hardest hits, a random set, or one cut per beat. */
  const find = async (how: "best" | "random" | "beats") => {
    setBusy(true);
    try {
      const { buffer, channels } = await pcm();
      let cuts: number[];
      if (how === "beats") {
        const tempo = detectBpm(
          trimmedMono(channels, buffer.sampleRate, pad.start, pad.end),
          buffer.sampleRate,
        );
        if (!tempo.confidence) {
          toast("No steady beat found", {
            description: "The sound needs about 4 seconds of rhythm. Try Find samples instead.",
          });
          return;
        }
        cuts = beatCuts(
          buffer.duration,
          pad.start,
          pad.end,
          tempo.bpm,
          pad.start * buffer.duration + tempo.firstBeat,
        );
      } else {
        const onsets = sampleOnsets(channels, buffer.sampleRate, pad.start, pad.end);
        cuts =
          how === "best"
            ? findBestSamples(onsets, pad.start, pad.end, 15)
            : randomSamples(onsets, pad.start, pad.end, 15);
      }
      if (!cuts.length) {
        toast("No clear hits found", { description: "Use 4, 8, 12 or 16 for equal chops." });
        return;
      }
      // the sound before the first cut is a chop too, so 16 pads hold at most 15 later cuts
      patchCuts((cuts[0] ?? 0) > pad.start ? cuts.slice(0, 15) : cuts);
    } catch (error) {
      toast.error("Could not find samples", { description: String(error) });
    } finally {
      setBusy(false);
    }
  };

  /** Reads the sample's key and tempo from its audio and keeps them on the pad. */
  const readKeyTempo = async () => {
    setBusy(true);
    try {
      const { buffer, channels } = await pcm();
      const mono = trimmedMono(channels, buffer.sampleRate, pad.start, pad.end);
      const tempo = detectBpm(mono, buffer.sampleRate);
      const key = detectSampleKey(mono, buffer.sampleRate);
      const next: Partial<SavedPad> = {};
      if (tempo.confidence) next.sampleBpm = Math.round(tempo.bpm * 10) / 10;
      if (key) {
        next.keyRoot = key.root;
        next.keyMinor = key.minor;
      }
      onPatch(next);
      if (!tempo.confidence && !key)
        toast("Nothing to read", { description: "This sound has no clear notes or beat." });
      else if (!tempo.confidence)
        toast("Key found, no tempo", {
          description: "A tempo needs about 4 seconds of steady rhythm.",
        });
      else if (!key) toast("Tempo found, no key", { description: "No clear notes in this sound." });
      return next.sampleBpm;
    } catch (error) {
      toast.error("Could not read the sample", { description: String(error) });
      return undefined;
    } finally {
      setBusy(false);
    }
  };

  const matchTempo = async () => {
    const bpm = pad.sampleBpm ?? (await readKeyTempo());
    if (!bpm) return;
    const length = tempoMatchPercent(heardBpm(bpm, pad.pitch), songBpm);
    if (Math.abs(length - 100) < 0.5) {
      toast("Already in time with the song");
      return;
    }
    await stretch(
      length,
      { syncToBpm: false, sampleBpm: (bpm * 100) / length },
      `In time with the song at ${songBpm} BPM — pitch kept`,
    );
  };

  const send = (replace = false) => {
    try {
      const bank = getPadBank();
      const targets =
        destination === -1
          ? firstPadChopTargets(bank, id, chosen.length)
          : chosen.map((_, i) => destination + i);
      if (!replace && targets.some((target) => bank[target])) {
        setConfirm(true);
        return;
      }
      const next = distributePadChops(bank, id, chosen, targets, replace);
      targets.forEach(onStopTarget);
      setPadBank(next);
      setConfirm(false);
      const first = targets[0];
      if (first !== undefined) onDestination(first);
      toast.success(`${chosen.length} chops added to pads`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not add chops");
    }
  };

  const stretch = async (
    percent: number,
    extra: Partial<SavedPad> = {},
    done = "Time stretch applied — pitch kept",
  ) => {
    setBusy(true);
    try {
      const buffer = await getEngine().ensureBuffer(pad.url);
      if (!buffer) throw new Error("Sample audio is unavailable");
      const a = Math.floor(pad.start * buffer.length),
        b = Math.floor(pad.end * buffer.length);
      const left = buffer.getChannelData(0).slice(a, b);
      const right = buffer.getChannelData(Math.min(1, buffer.numberOfChannels - 1)).slice(a, b);
      const worker = new Worker(
        new URL("../../lib/synclab/pad-stretch.worker.ts", import.meta.url),
        { type: "module" },
      );
      workerRef.current = worker;
      const audio = await new Promise<{ left: Float32Array; right: Float32Array }>(
        (resolve, reject) => {
          worker.onmessage = (e) =>
            e.data.error ? reject(new Error(e.data.error)) : resolve(e.data);
          worker.onerror = () => reject(new Error("Audio processing failed"));
          worker.postMessage({ left, right, speed: 100 / percent }, [left.buffer, right.buffer]);
        },
      );
      worker.terminate();
      workerRef.current = null;
      const loaded = await getEngine().loadSampleFile(
        encodeWav({ ...audio, sampleRate: buffer.sampleRate }),
        `${pad.name.slice(0, 12)} ST`,
      );
      // Use current bank so an async render cannot replace a newly loaded sample.
      const bank = getPadBank(),
        current = bank[id];
      if (
        !current ||
        current.url !== pad.url ||
        current.start !== pad.start ||
        current.end !== pad.end
      )
        throw new Error("Pad changed while stretching; try again");
      onStop();
      bank[id] = {
        ...current,
        ...loaded,
        // the tempo follows the new length
        sampleBpm: current.sampleBpm ? (current.sampleBpm * 100) / percent : undefined,
        ...extra,
        cloudPath: undefined,
        start: 0,
        end: 1,
        slices: (pad.slices ?? [])
          .filter((v) => v >= pad.start && v < pad.end)
          .map((v) => (v - pad.start) / (pad.end - pad.start)),
      };
      setPadBank(bank);
      setPercent(100);
      toast.success(done);
    } catch (error) {
      toast.error("Could not stretch sample", {
        description: error instanceof Error ? error.message : undefined,
      });
    } finally {
      workerRef.current?.terminate();
      workerRef.current = null;
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3 border-y border-border py-3" aria-label="Pad chop and stretch tools">
      <div className="flex flex-wrap items-center gap-2">
        <Scissors className="size-4 text-primary" />
        <span className="label-xs">Chop sample</span>
        <Button
          size="sm"
          variant={manual ? "default" : "outline"}
          aria-pressed={manual}
          onClick={onManual}
        >
          Manual cuts
        </Button>
        {[4, 8, 12, 16].map((n) => (
          <Button
            key={n}
            size="sm"
            variant="secondary"
            disabled={busy}
            aria-label={`Make ${n} pad chops`}
            onClick={() =>
              patchCuts(
                Array.from({ length: n }, (_, i) => pad.start + ((pad.end - pad.start) * i) / n),
              )
            }
          >
            {n}
          </Button>
        ))}
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void autoChop()}>
          Auto-chop attacks
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          title="Puts cuts on the 16 hardest hits in the sound"
          onClick={() => void find("best")}
        >
          Find samples
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          title="A different random set of cuts every press"
          onClick={() => void find("random")}
        >
          Random
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          title="One cut per beat of the sample's own tempo"
          onClick={() => void find("beats")}
        >
          Chop on beats
        </Button>
        <Button size="sm" variant="ghost" onClick={() => patchCuts([])}>
          Clear cuts
        </Button>
      </div>
      {Boolean(pad.slices?.length) && (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {ranges.map((range, i) => (
              <div key={i} className="min-w-0 space-y-1 rounded border border-border p-1.5">
                <div className="flex items-center gap-2">
                  <Checkbox
                    aria-label={`Select pad chop ${i + 1}`}
                    checked={chosen.includes(i)}
                    onCheckedChange={(checked) =>
                      setSelected((list) => (checked ? [...list, i] : list.filter((v) => v !== i)))
                    }
                  />
                  <span className="font-mono text-[10px]">Chop {i + 1}</span>
                </div>
                <Button
                  variant="ghost"
                  className="signal-screen relative h-12 w-full p-0"
                  aria-label={`Preview pad chop ${i + 1}`}
                  onClick={() => onPreview(range.start, range.end)}
                >
                  <WaveformView
                    peaks={cropPadPeaks({ ...pad, ...range })}
                    className="!h-full !w-full"
                    color="var(--display-wave)"
                    grid={false}
                    label={`Chop ${i + 1} waveform`}
                  />
                  <Play className="absolute size-3 text-foreground" />
                </Button>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setSelected(chosen.length === ranges.length ? [] : ranges.map((_, i) => i))
              }
            >
              {chosen.length === ranges.length ? "Deselect all" : "Select all chops"}
            </Button>
            <Button size="sm" variant="ghost" aria-label="Stop chop preview" onClick={onStop}>
              <Square className="size-4" />
            </Button>
            <span className="label-xs">Starting pad</span>
            <Select
              value={String(destination)}
              onValueChange={(value) => setDestination(Number(value))}
            >
              <SelectTrigger className="w-28" aria-label="Chop destination pad">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="-1">Auto · A first</SelectItem>
                {Array.from({ length: 64 }, (_, i) => (
                  <SelectItem key={i} value={String(i)}>
                    {"ABCD"[Math.floor(i / 16)]}
                    {(i % 16) + 1}
                    {getPadBank()[i] ? " · loaded" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button size="sm" disabled={!chosen.length || busy} onClick={() => send()}>
              <ArrowRight className="size-4" />
              Add selected chops ({chosen.length})
            </Button>
          </div>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3">
        <Waves className="size-4 text-primary" />
        <span className="label-xs">Time stretch · keep pitch</span>
        <div className="w-48 space-y-1">
          <span className="font-mono text-xs">
            {percent}% · {duration.toFixed(2)}s → {((duration * percent) / 100).toFixed(2)}s
          </span>
          <Slider
            aria-label="Pad time stretch length"
            min={25}
            max={400}
            step={1}
            value={[percent]}
            disabled={busy}
            onValueChange={([value]) => setPercent(value ?? 100)}
          />
        </div>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => setPercent(50)}>
          ½ length
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => setPercent(200)}>
          2× length
        </Button>
        <Button size="sm" disabled={busy || percent === 100} onClick={() => void stretch(percent)}>
          {busy ? "Processing…" : "Apply pad stretch"}
        </Button>
      </div>
      <div
        className="flex flex-wrap items-center gap-3 border-t border-border pt-3"
        aria-label="Key and tempo"
      >
        <Music2 className="size-4 text-primary" />
        <span className="label-xs">Key & tempo</span>
        <span className="signal-screen rounded px-2 py-1 font-mono text-xs" aria-live="polite">
          {keyText} · {tempoText}
        </span>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void readKeyTempo()}>
          Read key & tempo
        </Button>
        <Button
          size="sm"
          disabled={busy}
          title="Stretches the sample to the song's tempo without changing its pitch"
          onClick={() => void matchTempo()}
        >
          Match song tempo ({songBpm} BPM)
        </Button>
        <span className="label-xs">Key shift · keep speed</span>
        <Select value={String(shift)} onValueChange={(value) => setShift(Number(value))}>
          <SelectTrigger className="w-40" aria-label="Key shift in semitones">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {shifts.map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n > 0 ? `+${n}` : n}
                {pad.keyRoot === undefined
                  ? ""
                  : ` · ${sampleKeyName(pad.keyRoot, !!pad.keyMinor, pad.pitch + n)}`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          disabled={busy || shift === 0}
          onClick={() =>
            void stretch(
              keyShiftPercent(shift),
              { pitch: pad.pitch + shift },
              `Key moved ${shift > 0 ? "up" : "down"} ${Math.abs(shift)} — speed kept`,
            ).then(() => setShift(0))
          }
        >
          Apply key shift
        </Button>
      </div>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Replace pad sounds?</AlertDialogTitle>
            <AlertDialogDescription>
              Selected chops will replace loaded destination pads, including the source pad if it is
              a destination. The original audio file is unchanged; each chop uses its own start and
              end points.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => send(true)}>Replace sounds</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
