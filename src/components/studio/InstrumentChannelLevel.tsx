import { faderGain } from "@/lib/synclab/fader-taper";
import { useT } from "@/lib/i18n/language";
import { useStudioFields } from "@/lib/synclab/store";
import type { Track } from "@/lib/synclab/types";
import { LevelBar } from "./LevelBar";
import { Scope } from "./Scope";
import { LiveFader, LiveFaderDb } from "./mixer/shared";

/**
 * The channel's real output controls, available without opening the mixer.
 * The fader uses the same dB taper and live store as the mixer; the meter and
 * scope read the engine's existing channel analysers on the shared 20 fps clock.
 */
export function InstrumentChannelLevel({ track }: { track: Track }) {
  const { updateTrack } = useStudioFields(["updateTrack"]);
  const t = useT();
  const volumeLabel = t("Channel volume");
  return (
    <section
      className="instrument-channel-level"
      aria-label={`${track.name} — ${volumeLabel}`}
      data-testid="instrument-channel-level"
      data-track-id={track.id}
    >
      <div className="instrument-channel-fader-row">
        <span className="label-xs shrink-0">{volumeLabel}</span>
        <LiveFader
          liveId={track.id}
          volume={track.volume}
          aria-label={`${track.name} — ${volumeLabel}`}
          orientation="horizontal"
          className="instrument-channel-fader h-10 min-w-0 flex-1"
          min={0}
          max={1}
          step={0.001}
          onDoubleClick={() => updateTrack(track.id, { volume: 0.8 })}
          onValueChange={([v = 0]) => updateTrack(track.id, { volume: faderGain(v) })}
        />
        <span className="instrument-channel-db" aria-label={`${track.name} volume in decibels`}>
          <LiveFaderDb liveId={track.id} volume={track.volume} /> <small>dB</small>
        </span>
      </div>
      <div className="instrument-channel-signal-row">
        <LevelBar id={track.id} label={t("Level")} className="instrument-channel-meter" />
        <div className="instrument-channel-scope">
          <Scope scopeId={`ch:${track.id}`} height={64} compact color={track.color} />
        </div>
      </div>
    </section>
  );
}
