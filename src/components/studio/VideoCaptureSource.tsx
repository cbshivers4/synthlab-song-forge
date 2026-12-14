import { useCallback, useEffect, useState } from "react";
import { Camera, Disc3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { keepIfPresent } from "@/lib/synclab/sample-sources";

export type VideoCapture = {
  source: "camera" | "player";
  videoId: string | null;
  audioId: string | null;
};

const KEY = "synclab.video.capture";
const START: VideoCapture = { source: "camera", videoId: null, audioId: null };

/** Where Record video films from, remembered on this device. */
export function useVideoCapture() {
  const [capture, setCapture] = useState<VideoCapture>(START);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<VideoCapture> | null;
      if (saved)
        setCapture({
          source: saved.source === "player" ? "player" : "camera",
          videoId: typeof saved.videoId === "string" ? saved.videoId : null,
          audioId: typeof saved.audioId === "string" ? saved.audioId : null,
        });
    } catch {
      /* storage blocked */
    }
  }, []);
  const update = useCallback((patch: Partial<VideoCapture>) => {
    setCapture((c) => {
      const next = { ...c, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch {
        /* storage blocked */
      }
      return next;
    });
  }, []);
  return [capture, update] as const;
}

type Input = { id: string; label: string };

/**
 * Record-from switch for the Video Sampler: the device's camera, or a DVD player (VCR,
 * camcorder…) wired in through a USB video capture adapter, with its picture and sound inputs.
 */
export function VideoCaptureSource({
  capture,
  onChange,
  disabled,
  refreshKey,
}: {
  capture: VideoCapture;
  onChange: (patch: Partial<VideoCapture>) => void;
  disabled: boolean;
  /** changes after a recording, when the browser starts naming the inputs */
  refreshKey: unknown;
}) {
  const [inputs, setInputs] = useState<{ video: Input[]; audio: Input[] }>({
    video: [],
    audio: [],
  });
  const refresh = useCallback(async () => {
    const md = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!md?.enumerateDevices) return;
    try {
      const all = (await md.enumerateDevices()).filter((d) => d.deviceId);
      const of = (kind: MediaDeviceKind, word: string) =>
        all
          .filter((d) => d.kind === kind)
          .map((d, i) => ({ id: d.deviceId, label: d.label || `${word} ${i + 1}` }));
      setInputs({ video: of("videoinput", "Video input"), audio: of("audioinput", "Sound input") });
    } catch {
      /* listing blocked */
    }
  }, []);
  useEffect(() => {
    void refresh();
    const md = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!md?.addEventListener) return;
    const again = () => void refresh();
    md.addEventListener("devicechange", again);
    return () => md.removeEventListener("devicechange", again);
  }, [refresh, refreshKey]);
  const player = capture.source === "player";
  const select = (label: string, key: "videoId" | "audioId", list: Input[], fallback: string) => (
    <select
      aria-label={label}
      disabled={disabled}
      value={
        keepIfPresent(
          capture[key],
          list.map((d) => d.id),
        ) ?? ""
      }
      onChange={(e) => onChange({ [key]: e.target.value || null })}
      className="h-9 min-w-0 max-w-[220px] flex-1 rounded border border-input bg-background px-2 text-xs text-foreground"
    >
      <option value="">{fallback}</option>
      {list.map((d) => (
        <option key={d.id} value={d.id}>
          {d.label}
        </option>
      ))}
    </select>
  );
  return (
    <div
      role="group"
      aria-label="Record video from"
      className="space-y-1.5 rounded-md border border-border bg-surface-2/40 p-2"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="label-xs mr-1">RECORD VIDEO FROM</span>
        <Button
          size="sm"
          variant={player ? "ghost" : "secondary"}
          aria-pressed={!player}
          disabled={disabled}
          className="h-9 gap-1.5"
          onClick={() => onChange({ source: "camera" })}
        >
          <Camera className="size-3.5" /> Camera
        </Button>
        <Button
          size="sm"
          variant={player ? "secondary" : "ghost"}
          aria-pressed={player}
          disabled={disabled}
          className="h-9 gap-1.5"
          onClick={() => onChange({ source: "player" })}
        >
          <Disc3 className="size-3.5" /> DVD player
        </Button>
        {player && (
          <>
            {select("DVD picture input", "videoId", inputs.video, "Default video input")}
            {select("DVD sound input", "audioId", inputs.audio, "Default sound input")}
          </>
        )}
      </div>
      <p className="text-[11px] leading-snug text-muted-foreground">
        {player
          ? "Samples a DVD player live. Connect it through a USB video capture adapter (HDMI or the yellow/red/white plugs), pick its picture and sound inputs, press Record from DVD player, play the disc, then press Stop recording. You hear and see it while it records. Copy-protected discs can arrive as a black picture over HDMI."
          : "Films with this device's camera and microphone."}
      </p>
    </div>
  );
}
