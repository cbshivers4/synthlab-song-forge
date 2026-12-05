import { useRef, useState } from "react";
import { Library, Loader2, Play } from "lucide-react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getEngine } from "@/lib/synclab/audio-engine";
import {
  SAMPLE_CATEGORIES,
  renderLibrarySound,
  soundsIn,
  type LibrarySound,
  type SampleCategory,
} from "@/lib/synclab/sample-library";

let previewing: AudioBufferSourceNode | null = null;
/** Plays a library sound straight to the speakers so you can hear it before loading it. */
async function preview(id: string) {
  const ctx = getEngine().init();
  void ctx.resume?.();
  const blob = await renderLibrarySound(id);
  const buffer = await ctx.decodeAudioData(await blob.arrayBuffer());
  try {
    previewing?.stop();
  } catch {
    /* already ended */
  }
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = 0.8;
  src.buffer = buffer;
  src.connect(gain).connect(ctx.destination);
  src.onended = () => {
    src.disconnect();
    gain.disconnect();
    if (previewing === src) previewing = null;
  };
  previewing = src;
  src.start();
}

/**
 * The built-in sound library, sorted by category. Tap ▶ to hear a sound, tap its name to load it
 * wherever this picker sits (sampler, pad, DJ sample pad).
 */
export function SoundLibraryPicker({
  onPick,
  label = "Sound library",
  category = "Drums",
  className,
  compact,
  ariaLabel,
}: {
  onPick: (sound: LibrarySound) => void | Promise<void>;
  label?: string;
  category?: SampleCategory;
  className?: string;
  compact?: boolean;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [cat, setCat] = useState<SampleCategory>(category);
  const [busy, setBusy] = useState<string | null>(null);
  const picking = useRef(false);
  const list = soundsIn(cat);

  const pick = async (sound: LibrarySound) => {
    if (picking.current) return;
    picking.current = true;
    setBusy(sound.id);
    try {
      await onPick(sound);
      setOpen(false);
    } catch (e) {
      toast.error("That sound couldn't be loaded", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      picking.current = false;
      setBusy(null);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          aria-label={ariaLabel ?? label}
          className={cn("h-9 gap-1.5 sm:h-7", className)}
        >
          <Library className="size-3.5 shrink-0" />
          {!compact && <span className="truncate">{label}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label="Sound library"
        className="flex max-h-[min(440px,75dvh)] w-[min(520px,calc(100vw-1rem))] flex-col overflow-hidden p-0"
      >
        <div className="flex min-h-0 flex-1">
          <nav
            aria-label="Sound categories"
            className="w-36 shrink-0 overflow-y-auto border-r border-border p-1"
          >
            {SAMPLE_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={c === cat}
                onClick={() => setCat(c)}
                className={cn(
                  "flex min-h-9 w-full items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-xs",
                  c === cat ? "bg-primary text-primary-foreground" : "hover:bg-accent",
                )}
              >
                <span className="truncate">{c}</span>
                <span className="shrink-0 font-mono text-[10px] opacity-70">
                  {soundsIn(c).length}
                </span>
              </button>
            ))}
          </nav>
          <div
            role="listbox"
            aria-label={`${cat} sounds`}
            className="min-h-0 min-w-0 flex-1 overflow-y-auto p-1"
          >
            {list.map((s) => (
              <div key={s.id} className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Hear ${s.name}`}
                  onClick={() => void preview(s.id).catch(() => undefined)}
                  className="grid size-9 shrink-0 place-items-center rounded-sm text-primary hover:bg-accent"
                >
                  <Play className="size-3.5" />
                </button>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  aria-label={`Load ${s.name}`}
                  onClick={() => void pick(s)}
                  className="flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs hover:bg-accent"
                >
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  {busy === s.id ? (
                    <Loader2 className="size-3.5 shrink-0 animate-spin" />
                  ) : (
                    <span className="shrink-0 font-mono text-[9px] uppercase text-muted-foreground">
                      {s.loop ? "loop" : `${s.seconds.toFixed(1)}s`}
                    </span>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
        <p className="border-t border-border px-3 py-1.5 text-[11px] text-muted-foreground">
          {cat === "Voices"
            ? "Voices are a synthetic singer made in the app, not recorded people."
            : cat === "Music Loops"
              ? "Loops are whole bars at 120 BPM. Tap ▶ to hear, tap a name to load."
              : "Made in the app, not recordings. Tap ▶ to hear, tap a name to load."}
        </p>
      </PopoverContent>
    </Popover>
  );
}
