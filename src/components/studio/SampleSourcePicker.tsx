import { AudioLines, Cable, Disc3, Headphones, Mic, MonitorSpeaker, Unplug } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  listAudioDevices,
  onDeviceChange,
  openInOwnTab,
  type AudioDeviceInfo,
} from "@/lib/synclab/mic";
import {
  connectLineIn,
  connectSystemAudio,
  disconnectLineIn,
  getLineInput,
  keepIfPresent,
  lineLevel,
  setLineInput,
  setLineMonitor,
  deviceSystemSupport,
  disconnectSystemAudio,
  setSampleSource,
  SOURCE_LABEL,
  useSampleSource,
  type SampleSource,
  type Support,
} from "@/lib/synclab/sample-sources";

const ICONS: Record<SampleSource, typeof Mic> = {
  mic: Mic,
  line: Disc3,
  system: MonitorSpeaker,
  studio: AudioLines,
};

/** Shared "record from" switch for the Sampler and Pad Sampler (Koala-style sample anything). */
export function SampleSourcePicker({ disabled = false }: { disabled?: boolean }) {
  const { source: chosen, connected, label, lineOn, lineLabel, lineHear } = useSampleSource();
  // Device support is read after hydration so server and browser render the same markup.
  const [support, setSupport] = useState<Support | null>(null);
  useEffect(() => setSupport(deviceSystemSupport()), []);
  const systemBlocked = support !== null && !support.ok;
  // A saved "Computer sound" choice falls back to the mic on devices that can't share it.
  const source: SampleSource = chosen === "system" && systemBlocked ? "mic" : chosen;

  const connect = async () => {
    const res = await connectSystemAudio();
    if (res.ok)
      toast.success("Computer sound connected", {
        description:
          "Anything playing there can now be recorded. Press Disconnect, or Stop sharing in the browser, when you're done.",
      });
    else
      toast.error("Computer sound not connected", {
        description: res.error,
        duration: 10000,
        ...(res.canOpenTab ? { action: { label: "Open in tab", onClick: openInOwnTab } } : {}),
      });
  };

  return (
    <div
      className="space-y-1.5 rounded-md border border-border bg-surface-2/40 p-2"
      role="group"
      aria-label="Record from"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="label-xs mr-1">RECORD FROM</span>
        {(["mic", "line", "system", "studio"] as const).map((s) => {
          const I = ICONS[s];
          const off = s === "system" && systemBlocked;
          return (
            <Button
              key={s}
              size="sm"
              variant={source === s ? "secondary" : "ghost"}
              aria-pressed={source === s}
              disabled={disabled}
              className={`h-9 gap-1.5 sm:h-7 ${off ? "opacity-60" : ""}`}
              title={off && support && !support.ok ? support.reason : undefined}
              onClick={() => {
                if (off && support && !support.ok) {
                  toast.info("Computer sound isn't available here", {
                    description: support.reason,
                    duration: 10000,
                  });
                  return;
                }
                setSampleSource(s);
              }}
            >
              <I className="size-3.5" /> {SOURCE_LABEL[s]}
            </Button>
          );
        })}
        {source === "system" &&
          !systemBlocked &&
          (connected ? (
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto h-9 gap-1.5 sm:h-7"
              onClick={disconnectSystemAudio}
            >
              <Unplug className="size-3.5" /> Disconnect
            </Button>
          ) : (
            <Button
              size="sm"
              className="ml-auto h-9 gap-1.5 sm:h-7"
              disabled={disabled}
              onClick={() => void connect()}
            >
              <MonitorSpeaker className="size-3.5" /> Connect computer sound
            </Button>
          ))}
      </div>
      {source === "line" && (
        <LineInControls disabled={disabled} on={lineOn} label={lineLabel} hear={lineHear} />
      )}
      <p className="text-[11px] leading-snug text-muted-foreground" aria-live="polite">
        {source === "line" &&
          (lineOn
            ? "Play the record or CD and watch the level, then record a pad. Keep the level out of the red."
            : "Samples a real turntable or CD player live. Plug the player into your audio interface's line input (a turntable needs a phono preamp or a mixer first), then press Connect player.")}
        {source === "mic" && "Records your microphone or audio interface."}
        {source === "studio" &&
          "Records everything SYNCLAB is playing right now — beats, synths, decks — so you can resample it. Works on phones too."}
        {source === "system" &&
          (support === null
            ? ""
            : !support.ok
              ? support.reason
              : connected
                ? `Connected: ${label}. Play something on your computer, then record.`
                : `Records sound from YouTube, Spotify or any app on this computer. ${support.tip}`)}
      </p>
    </div>
  );
}

/** Level bar that follows the player's signal without redrawing the panel (20 times a second). */
function LineMeter() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const id = window.setInterval(() => {
      const el = bar.current;
      if (!el || document.hidden) return;
      const level = lineLevel();
      // -48 dB .. 0 dB across the bar
      const db = level > 0 ? 20 * Math.log10(level) : -100;
      el.style.width = `${Math.max(0, Math.min(1, (db + 48) / 48)) * 100}%`;
      el.dataset["hot"] = db > -3 ? "true" : "false";
    }, 50);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div
      role="img"
      aria-label="Player input level"
      data-testid="line-meter"
      className="h-2.5 min-w-24 flex-1 overflow-hidden rounded-sm border border-border bg-background"
    >
      <div ref={bar} className="h-full w-0 bg-primary data-[hot=true]:bg-destructive" />
    </div>
  );
}

/** Turntable / CD player: choose the input, connect it, watch its level and listen while cueing. */
export function LineInControls({
  disabled,
  on,
  label,
  hear,
}: {
  disabled: boolean;
  on: boolean;
  label: string;
  hear: boolean;
}) {
  const [inputs, setInputs] = useState<AudioDeviceInfo[]>([]);
  const [chosen, setChosen] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    const list = (await listAudioDevices()).filter((d) => d.kind === "audioinput");
    setInputs(list);
    setChosen(
      keepIfPresent(
        getLineInput(),
        list.map((d) => d.id),
      ),
    );
  }, []);
  // Input names only appear once access is allowed, so the list is read again after connecting.
  useEffect(() => {
    void refresh();
    return onDeviceChange(() => void refresh());
  }, [refresh, on]);
  const connect = async () => {
    const res = await connectLineIn();
    if (res.ok)
      toast.success("Player connected", {
        description: `Listening to ${res.label}. Play the record or CD, then record a pad.`,
      });
    else
      toast.error("Player not connected", {
        description: res.error,
        duration: 10000,
        ...(res.canOpenTab ? { action: { label: "Open in tab", onClick: openInOwnTab } } : {}),
      });
  };
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <label className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted-foreground">
        <Cable className="size-3.5 shrink-0" />
        <span className="sr-only">Player input</span>
        <select
          aria-label="Player input"
          disabled={disabled}
          value={chosen ?? ""}
          onChange={(e) => {
            const id = e.target.value || null;
            setChosen(id);
            void setLineInput(id);
          }}
          className="h-9 max-w-[220px] rounded border border-input bg-background px-2 text-xs text-foreground sm:h-7"
        >
          <option value="">Default input</option>
          {inputs.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
      </label>
      {on ? (
        <>
          <LineMeter />
          <Button
            size="sm"
            variant={hear ? "secondary" : "ghost"}
            aria-pressed={hear}
            title="Hear the player through SYNCLAB. Leave it off if you already hear it from your mixer or speakers."
            className="h-9 gap-1.5 sm:h-7"
            onClick={() => setLineMonitor(!hear)}
          >
            <Headphones className="size-3.5" /> Listen
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-9 gap-1.5 sm:h-7"
            disabled={disabled}
            title={label}
            onClick={disconnectLineIn}
          >
            <Unplug className="size-3.5" /> Disconnect
          </Button>
        </>
      ) : (
        <Button
          size="sm"
          className="ml-auto h-9 gap-1.5 sm:h-7"
          disabled={disabled}
          onClick={() => void connect()}
        >
          <Disc3 className="size-3.5" /> Connect player
        </Button>
      )}
    </div>
  );
}
