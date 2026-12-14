import { useRef, useState } from "react";
import { CassetteTape, Disc3, DiscAlbum, MonitorPlay, Upload } from "lucide-react";
import { toast } from "sonner";
import { getTapeMedia } from "@/lib/synclab/tape-media";
import { TAPE_AUDIO_ACCEPT, type TapeFileTarget } from "@/lib/synclab/tape-media-model";

const TARGETS: { id: TapeFileTarget; label: string; icon: typeof Disc3 }[] = [
  { id: "reel", label: "Reel tape", icon: Disc3 },
  { id: "cassette", label: "Cassette", icon: CassetteTape },
  { id: "cd", label: "CD", icon: DiscAlbum },
  { id: "quicktime", label: "QuickTime player", icon: MonitorPlay },
];

/** Put a picked or dropped audio file on a new medium and report what happened. */
export async function loadTapeFile(file: File, target: TapeFileTarget) {
  const result = await getTapeMedia().loadFileAs(file, target);
  if (result.ok) toast.success(`${file.name} loaded`, { description: result.message });
  else toast.error("Not loaded", { description: result.message });
  return result.ok;
}

/**
 * Load an audio file from this phone, tablet or computer straight onto a new reel, cassette or
 * CD, or into the QuickTime-style player. Nothing has to be in the machine first.
 */
export function TapeFileLoader({
  disabled,
  current,
}: {
  disabled: boolean;
  current: TapeFileTarget;
}) {
  const input = useRef<HTMLInputElement>(null);
  const target = useRef<TapeFileTarget>(current);
  const [loading, setLoading] = useState<TapeFileTarget | null>(null);
  const [over, setOver] = useState(false);
  const off = disabled || loading !== null;
  const run = async (file: File, to: TapeFileTarget) => {
    setLoading(to);
    try {
      await loadTapeFile(file, to);
    } finally {
      setLoading(null);
    }
  };
  return (
    <section
      aria-label="Load an audio file"
      data-drop-over={over || undefined}
      className="tape-file-loader rounded-md border border-border bg-card p-3 data-[drop-over]:border-primary"
      onDragOver={(e) => {
        if (off || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (off || !file) return;
        e.preventDefault();
        void run(file, current);
      }}
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Upload className="size-4 shrink-0" />
        Load an audio file as…
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">
        MP3, WAV, AIFF, M4A, FLAC or OGG from this device. It goes on a new tape or disc long enough
        for it, ready to play.
        <span className="hidden md:inline"> You can also drop a file here.</span>
      </p>
      <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TARGETS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            disabled={off}
            aria-label={`Load audio file as ${label}`}
            onClick={() => {
              target.current = id;
              input.current?.click();
            }}
            className="flex min-h-11 items-center justify-center gap-2 rounded border border-input bg-secondary px-2 text-xs font-semibold text-secondary-foreground transition-colors hover:bg-accent hover:text-accent-foreground disabled:opacity-50"
          >
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{loading === id ? "Loading…" : label}</span>
          </button>
        ))}
      </div>
      <input
        ref={input}
        hidden
        type="file"
        data-testid="tape-file-input"
        accept={TAPE_AUDIO_ACCEPT}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) void run(file, target.current);
        }}
      />
    </section>
  );
}
