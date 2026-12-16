import { SkinControls, skinBackground, useImageDrop } from "@/components/studio/SkinControls";
import { useSkin } from "@/lib/synclab/skins";
import { getPlayStep, usePlayStep } from "@/lib/synclab/playhead";
import { VuFace } from "./VuFace";
import { ReelInputChannels } from "./ReelInputChannels";
import {
  AutoLevelButton,
  TapeScrub,
  useLiveTape,
  useSteadyTape,
  useTapeValue,
} from "./TapeControls";
import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  Circle,
  ArrowUpFromLine,
  Download,
  Headphones,
  Library,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getReelRecorder } from "@/lib/synclab/reel-recorder";
import {
  reelAngles,
  recordingReelSeconds,
  reelTapeProgress,
  reelTapeRadius,
} from "@/lib/synclab/reel-audio";
import { songSteps, stepSeconds } from "@/lib/synclab/timebase";
import { useStudio } from "@/lib/synclab/store";
import { encodeWav, downloadBlob } from "@/lib/synclab/bounce";
import { encodeInBackground, type EncodeFormat } from "@/lib/synclab/audio-encode";
import { getEngine } from "@/lib/synclab/audio-engine";
import { uid } from "@/lib/synclab/presets";
import { Knob } from "./Knob";
import { REEL_DESIGNS, reelDesign, setReelDesign, useReelDesign } from "@/lib/synclab/reel-designs";
import { getTapeMedia, useTapeMedia } from "@/lib/synclab/tape-media";
import { TAPE_AUDIO_ACCEPT, type TapeFileTarget } from "@/lib/synclab/tape-media-model";
import { loadTapeFile } from "./TapeFileLoader";
import { reelSizeLabel, reelType, shownName } from "@/lib/synclab/tape-media-model";
import { ReelShelf } from "./ReelShelf";
import { SaveToAccountButton } from "./ShelfControls";
import "./reel-machines.css";

const clock = (s: number) =>
  `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}.${Math.floor((s % 1) * 10)}`;
function Reel({
  moving,
  right,
  fill = 0.5,
  angle = 0,
  finish,
  size,
  oxide,
  brand,
}: {
  moving: boolean;
  right?: boolean;
  fill?: number;
  angle?: number;
  finish: string;
  size: number;
  oxide: string;
  brand?: string | undefined;
}) {
  const radius = reelTapeRadius(fill);
  const id = right ? "r" : "l";
  return (
    <div
      className="tape-reel"
      data-moving={moving}
      data-finish={finish}
      data-size={size}
      data-oxide={oxide}
      data-brand={brand?.toLowerCase()}
      aria-label={`${right ? "Take-up" : "Supply"} reel ${moving ? "moving" : "stopped"}`}
    >
      <svg
        viewBox="0 0 240 240"
        role="img"
        aria-label="Tape reel"
        style={{ transform: `rotate(${angle}deg)` }}
      >
        <defs>
          <radialGradient id={`reel-metal-${id}`} cx="40%" cy="35%" r="75%">
            <stop offset="0" className="reel-stop-hi" />
            <stop offset="0.55" className="reel-stop-mid" />
            <stop offset="1" className="reel-stop-lo" />
          </radialGradient>
          <radialGradient id={`reel-tape-${id}`} cx="50%" cy="50%" r="50%">
            <stop offset="0.3" className="tape-stop-in" />
            <stop offset="1" className="tape-stop-out" />
          </radialGradient>
        </defs>
        <circle cx="120" cy="124" r="115" className="reel-shadow" />
        <circle cx="120" cy="123" r="112" className="reel-depth" />
        <circle cx="120" cy="120" r={radius} fill={`url(#reel-tape-${id})`} className="reel-tape" />
        {Array.from({ length: Math.max(0, Math.floor((radius - 40) / 5)) }, (_, i) => (
          <circle key={i} cx="120" cy="120" r={40 + i * 5} className="reel-wind" />
        ))}
        <g className="reel-flange">
          <path
            fill={`url(#reel-metal-${id})`}
            fillRule="evenodd"
            className="reel-rim"
            d={`M120 6a114 114 0 1 0 0.01 0Z ${[0, 120, 240]
              .map((a) => {
                const r1 = 44,
                  r2 = 100,
                  s = 0.62;
                const p = (rr: number, ang: number) =>
                  `${120 + rr * Math.sin(ang)} ${120 - rr * Math.cos(ang)}`;
                const t = (a * Math.PI) / 180;
                return `M${p(r1, t - s * 0.9)} L${p(r2, t - s)} A${r2} ${r2} 0 0 1 ${p(r2, t + s)} L${p(r1, t + s * 0.9)} A${r1} ${r1} 0 0 0 ${p(r1, t - s * 0.9)}Z`;
              })
              .join(" ")}`}
          />
          {[0, 120, 240].map((a) => (
            <circle
              key={a}
              cx={120 + 72 * Math.sin(((a + 60) * Math.PI) / 180)}
              cy={120 - 72 * Math.cos(((a + 60) * Math.PI) / 180)}
              r="3"
              className="reel-rivet"
            />
          ))}
          <circle cx="120" cy="120" r="110" className="reel-edge" />
          <circle cx="120" cy="120" r="102" className="reel-edge thin" />
          <text x="120" y="31" textAnchor="middle" className="reel-engraving">
            {brand?.toUpperCase() ?? "SYNCLAB"}
          </text>
          <text x="120" y="214" textAnchor="middle" className="reel-engraving">
            PRECISION • MASTER TAPE
          </text>
        </g>
        <circle cx="120" cy="120" r="37" fill={`url(#reel-metal-${id})`} className="reel-hub" />
        <circle cx="120" cy="120" r="29" className="reel-lock" />
        <circle cx="120" cy="120" r="22" className="reel-adapter" />
        <circle cx="120" cy="120" r="14" className="reel-center" />
        {[0, 120, 240].map((a) => (
          <rect
            key={a}
            x="117"
            y="98"
            width="6"
            height="10"
            rx="1"
            transform={`rotate(${a} 120 120)`}
            className="reel-key"
          />
        ))}
        <path d="M40 60 A95 95 0 0 1 120 25" className="reel-glint" />
      </svg>
    </div>
  );
}
/** An empty spindle (no reel threaded). */
function Spindle({ right }: { right?: boolean }) {
  return (
    <div
      className="tape-reel tape-spindle"
      aria-label={`${right ? "Take-up" : "Supply"} spindle, empty`}
    >
      <svg viewBox="0 0 240 240" aria-hidden="true">
        <circle cx="120" cy="120" r="112" className="spindle-ring" />
        <circle cx="120" cy="120" r="30" className="spindle-hub" />
        {[0, 120, 240].map((a) => (
          <rect
            key={a}
            x="116"
            y="84"
            width="8"
            height="14"
            rx="2"
            transform={`rotate(${a} 120 120)`}
            className="spindle-key"
          />
        ))}
        <circle cx="120" cy="120" r="9" className="spindle-center" />
      </svg>
    </div>
  );
}
function scrollToReelShelf() {
  const shelf = document.getElementById("reel-shelf");
  if (shelf) {
    shelf.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}
export function TapeMeter({
  level,
  channel,
  clipped,
  reset,
}: {
  level: number;
  channel: string;
  clipped: boolean;
  reset: () => void;
}) {
  const db = level > 0 ? 20 * Math.log10(level) : -60;
  // 0 dBFS (digital full scale) lands at the +3 end of the red band.
  return (
    <div
      className="tape-meter vuf-wrap"
      role="meter"
      aria-label={`${channel} tape level`}
      aria-valuemin={-60}
      aria-valuemax={0}
      aria-valuenow={Math.max(-60, Math.round(db))}
    >
      <VuFace vuDb={db <= -60 ? -60 : db + 3} sub={channel} ariaLabel={`${channel} VU meter`} />
      <div className="flex items-center justify-between gap-2 px-2 py-1 font-mono text-[10px] text-muted-foreground">
        <span>{level > 0 ? `${db.toFixed(1)} dBFS` : "−∞ dBFS"}</span>
        <Button
          variant="ghost"
          className={`h-6 px-1 text-[10px] ${clipped ? "text-destructive" : ""}`}
          onClick={reset}
          aria-label={`Reset ${channel} tape clipping`}
        >
          {clipped ? "● CLIP" : "PEAK"}
        </Button>
      </div>
    </div>
  );
}
/** Tape counter or length to a tenth of a second, redrawn only when that tenth changes. */
function ReelClock({ of }: { of: "position" | "duration" }) {
  return <>{clock(useTapeValue((s) => Math.floor(s[of] * 10)) / 10 + 0.001)}</>;
}

/** Both VU meters, following the live levels on their own. */
function LiveTapeMeters() {
  const recorder = getReelRecorder();
  const state = useLiveTape();
  return (
    <div className="tape-meter-pair grid grid-cols-2 gap-3">
      <TapeMeter
        channel="L"
        level={state.levelL}
        clipped={state.clipped}
        reset={recorder.resetClip}
      />
      <TapeMeter
        channel="R"
        level={state.levelR}
        clipped={state.clipped}
        reset={recorder.resetClip}
      />
    </div>
  );
}

/** The simple look's two level bars. */
function SimpleLevels() {
  const state = useLiveTape();
  return (
    <div className="flex-1 space-y-1" aria-label="Input level">
      {[state.levelL, state.levelR].map((l, i) => (
        <div key={i} className="h-2 overflow-hidden rounded bg-muted">
          <div
            className={`h-full ${state.clipped ? "bg-destructive" : "bg-primary"}`}
            style={{ width: `${Math.min(100, Math.max(0, l * 100))}%` }}
          />
        </div>
      ))}
    </div>
  );
}

/** The two reels: they wind and turn with the tape position on their own. */
function ReelPair({
  type,
  songSeconds,
}: {
  type: ReturnType<typeof reelType>;
  songSeconds: number;
}) {
  const position = useTapeValue((s) => s.position);
  const duration = useTapeValue((s) => s.duration);
  const mode = useTapeValue((s) => s.mode);
  const source = useTapeValue((s) => s.source);
  const recording = mode === "recording";
  const rewinding = mode === "rewinding";
  const active = rewinding || recording || mode === "playing";
  // While recording, the reels hold the song's length (song master) or a 30-minute reel (mic/line).
  const reelSeconds = recording
    ? recordingReelSeconds(source, songSeconds, position, type.minutes * 60)
    : duration;
  /** Tape progress 0..1: supply reel starts full and empties as the song/tape plays or records. */
  const progress = reelTapeProgress({
    tapePosition: position,
    tapeDuration: duration,
    timelinePosition: position,
    timelineDuration: reelSeconds,
    master: false,
    recording,
    tapeMoving: rewinding || mode === "playing" || mode === "paused",
  });
  const angles = reelAngles(progress, reelSeconds || 1);
  const look = { finish: type.finish, size: type.size, oxide: type.oxide, brand: type.brand };
  // Both spindles and the threaded tape share a 600 × 350 coordinate plane.
  // The free tape is tangent to each changing pack, not attached to the flange.
  const tangent = (fill: number, right: boolean) => {
    const radius = reelTapeRadius(fill) * 1.15;
    const dx = 63,
      dy = 158;
    const angle = Math.atan2(dy, dx) - Math.acos(radius / Math.hypot(dx, dy));
    return `${right ? 456 - radius * Math.cos(angle) : 144 + radius * Math.cos(angle)} ${138 + radius * Math.sin(angle)}`;
  };
  const path = `M${tangent(1 - progress, false)} L207 296 Q207 308 195 308 H405 Q393 308 393 296 L${tangent(progress, true)}`;
  return (
    <>
      <svg
        className="threaded-tape"
        viewBox="0 0 600 350"
        role="img"
        aria-label="Tape threaded from supply reel through the heads to take-up reel"
      >
        <path d={path} className="thread-shadow" />
        <path d={path} className="thread-oxide" />
        <path d={path} className="thread-edge" />
        {[195, 405].map((x) => (
          <g key={x}>
            <circle cx={x} cy="296" r="12" className="thread-roller" />
            <circle cx={x} cy="296" r="5" className="thread-pin" />
          </g>
        ))}
        <rect x="270" y="286" width="60" height="22" rx="3" className="thread-roller" />
        <path d="M285 290V308 M300 290V308 M315 290V308" className="thread-heads" />
      </svg>
      <Reel moving={active} fill={1 - progress} angle={angles.supply} {...look} />
      <Reel moving={active} right fill={progress} angle={angles.takeUp} {...look} />
    </>
  );
}

export function ReelRecorder() {
  const skin = useSkin("reel");
  const skinDrop = useImageDrop("reel");
  const skinned = !!(skin.image || skin.color);
  const recorder = getReelRecorder();
  // Counter, meters, reels and the position slider redraw in their own small pieces.
  const state = useSteadyTape();
  const atStart = useTapeValue((s) => s.position <= 0);
  const { transport } = useStudio();
  const media = useTapeMedia();
  const reel = media.reels.find((r) => r.id === media.reelDeck.reelId) ?? null;
  const rtype = reel ? reelType(reel.typeId) : null;
  const reelMotion = media.reelDeck.motion;
  const look = media.reelLook;
  const setLook = getTapeMedia().setReelLook;
  const designId = useReelDesign();
  const design = reelDesign(designId);
  // The deck is always an independent tape machine; "Song master" is only an audio source.
  const songSource = state.source === "song";
  const rewinding = state.mode === "rewinding";
  // The tape runs on its own clock: only its own transport moves the reels, never the song transport.
  const active = rewinding || state.mode === "recording" || state.mode === "playing";
  const locked = state.busy || reelMotion !== "idle";
  const recording = state.mode === "recording";
  const songSeconds = songSteps(transport.bars) * stepSeconds(transport.bpm);
  return (
    <>
      <section
        className={`reel-recorder mx-auto w-full max-w-[900px]${skinned ? " studio-wallpaper" : ""}`}
        data-deck-look={look}
        data-reel-design={design.id}
        aria-label="Reel-to-reel recorder"
        data-skin-panel="reel"
        style={skinBackground(skin)}
        {...skinDrop}
      >
        <SkinControls skinKey="reel" image />
        <header className="tape-brand flex flex-wrap items-center justify-between gap-2 px-4 py-3">
          <div>
            <h2 className="font-display text-lg font-semibold">
              SYNCLAB <span className="text-primary">R2R</span>
            </h2>
            <p className="font-mono text-[10px] text-muted-foreground">{design.model}</p>
          </div>
          <span
            role="status"
            className={`font-mono text-xs ${recording ? "text-destructive" : "text-primary"}`}
          >
            {reelMotion === "loading"
              ? "THREADING"
              : reelMotion === "unloading"
                ? "UNTHREADING"
                : !reel
                  ? "NO REEL"
                  : state.busy
                    ? "PREPARING"
                    : recording
                      ? "RECORDING"
                      : state.full
                        ? "END OF TAPE"
                        : state.mode.toUpperCase()}
          </span>
          <div className="flex gap-1" role="group" aria-label="Recorder look">
            <Button
              size="sm"
              variant={look === "reel" ? "default" : "outline"}
              aria-pressed={look === "reel"}
              onClick={() => setLook("reel")}
            >
              Reel-to-reel
            </Button>
            <Button
              size="sm"
              variant={look === "simple" ? "default" : "outline"}
              aria-pressed={look === "simple"}
              onClick={() => setLook("simple")}
            >
              QuickTime style
            </Button>
          </div>
          {look === "reel" && (
            <label className="reel-design-picker flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
              Machine
              <select
                value={design.id}
                onChange={(e) => setReelDesign(e.target.value)}
                aria-label="Reel-to-reel design"
                title={design.blurb}
                className="h-8 rounded border border-input bg-background px-2 font-sans text-xs normal-case tracking-normal text-foreground"
              >
                {REEL_DESIGNS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </header>
        {look === "simple" ? (
          <div className="flex flex-col items-center gap-4 border-t border-border bg-card px-4 py-6">
            <output
              aria-label="Recording time"
              className="font-mono text-4xl tabular-nums text-foreground"
            >
              <ReelClock of="position" />
            </output>
            <div className="flex w-full max-w-md items-center gap-4">
              <button
                type="button"
                disabled={locked || (!reel && !recording)}
                aria-label={recording ? "Stop recording" : "Start recording"}
                onClick={() => void (recording ? recorder.stop() : recorder.record())}
                className="grid size-16 shrink-0 place-items-center rounded-full border-4 border-muted-foreground/40 bg-background transition-transform active:scale-95 disabled:opacity-50"
              >
                {recording ? (
                  <span className="size-6 rounded-sm bg-destructive" />
                ) : (
                  <span className="size-11 rounded-full bg-destructive" />
                )}
              </button>
              <SimpleLevels />
              <Button
                variant="outline"
                size="icon"
                className="size-11"
                disabled={locked || recording || !state.hasTape}
                aria-label={state.mode === "playing" ? "Pause" : "Play"}
                onClick={() => void recorder.play()}
              >
                {state.mode === "playing" ? <Pause /> : <Play />}
              </Button>
            </div>
            <label className="flex w-full max-w-md flex-col gap-1 text-xs text-muted-foreground">
              Record from
              <select
                value={state.source}
                disabled={locked || recording}
                onChange={(e) => void recorder.setSource(e.target.value as "input" | "song")}
                className="h-11 rounded border border-input bg-background px-2 text-foreground"
              >
                <option value="input">Microphone / interface</option>
                <option value="song">Song master</option>
              </select>
            </label>
            {!reel && (
              <p className="text-sm text-muted-foreground">
                No reel on the machine. Load one from the reel shelf below to record.
              </p>
            )}
            {!state.ready && (
              <Button className="h-11" disabled={locked} onClick={() => void recorder.enable()}>
                {state.source === "input" ? "Enable microphone" : "Enable song input"}
              </Button>
            )}
            {state.hasTape && !recording && (
              <TapeScrub
                className="w-full max-w-md accent-primary"
                disabled={locked}
                label="Recording position"
              />
            )}
            {state.error && (
              <p role="alert" className="text-sm text-destructive">
                {state.error}
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="reel-loaded-bar flex flex-wrap items-center gap-2 px-4 py-2">
              <div className="mr-auto min-w-0">
                <p className="truncate text-sm font-semibold">
                  {reel ? shownName(reel.name, rtype!.name) : "No reel on the machine"}
                </p>
                <p className="font-mono text-[10px] text-muted-foreground">
                  {rtype
                    ? `${reelSizeLabel(rtype.size)} · ${rtype.minutes} MIN · ${rtype.speed.toUpperCase()}`
                    : "PICK A REEL FROM THE SHELF BELOW"}
                </p>
              </div>
              {reel ? (
                <Button
                  variant="outline"
                  className="h-11"
                  disabled={locked || recording}
                  onClick={() => void getTapeMedia().removeReel()}
                >
                  <ArrowUpFromLine />
                  Remove reel
                </Button>
              ) : (
                <Button className="h-11" disabled={locked} onClick={scrollToReelShelf}>
                  <Library />
                  Pick a reel
                </Button>
              )}
            </div>
            <div
              className="tape-deck"
              data-moving={active && !!reel}
              data-threaded={!!reel && reelMotion !== "unloading"}
              data-rewinding={rewinding}
              style={
                {
                  "--tape-roll-time": rewinding ? "0.15s" : `${0.6 / state.speed}s`,
                } as CSSProperties
              }
            >
              <div className="tape-reels" data-motion={reelMotion}>
                {reel && rtype ? (
                  <ReelPair type={rtype} songSeconds={songSeconds} />
                ) : (
                  <>
                    <Spindle />
                    <Spindle right />
                  </>
                )}
              </div>
              <div className="tape-head-assembly" aria-hidden="true">
                <span className="tape-guide left" />
                <div className="tape-head-cover">
                  <span>SYNCLAB</span>
                  <strong>{design.head[0]}</strong>
                  <small>{design.head[1]}</small>
                </div>
                <span className="tape-guide right" />
                <span className="tape-capstan" />
              </div>
              <div className="tape-display flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-xs">
                  {state.source === "song" ? "SONG MASTER" : "MIC / LINE"}
                </span>
                <output aria-label="Tape counter" className="font-mono text-2xl text-primary">
                  <ReelClock of="position" />
                </output>
                <span aria-label="Tape length" className="font-mono text-xs text-muted-foreground">
                  <ReelClock of="duration" />
                </span>
              </div>
            </div>
            <div className="tape-console">
              <LiveTapeMeters />
              <div className="tape-buttons mt-3 grid grid-cols-5 gap-2">
                <Button
                  variant={rewinding ? "default" : "outline"}
                  className="h-14 flex-col gap-1 text-[10px]"
                  disabled={locked || recording || !state.hasTape || atStart}
                  onClick={() => void recorder.rewind()}
                  title="Rewind tape — plays the tape backward at high speed"
                  aria-label="Rewind tape"
                >
                  <SkipBack />
                  REW
                </Button>
                <Button
                  variant="outline"
                  className="h-14 flex-col gap-1 text-[10px]"
                  disabled={locked}
                  onClick={() => void recorder.stop()}
                  aria-label="Stop tape"
                >
                  <Square className="fill-current" />
                  STOP
                </Button>
                <Button
                  variant={state.mode === "playing" ? "default" : "outline"}
                  className="h-14 flex-col gap-1 text-[10px]"
                  disabled={locked || recording || !state.hasTape}
                  onClick={() => void recorder.play()}
                  aria-label={state.mode === "playing" ? "Pause tape" : "Play tape"}
                >
                  {state.mode === "playing" ? <Pause /> : <Play />}
                  {state.mode === "playing" ? "PAUSE" : "PLAY"}
                </Button>
                <Button
                  variant="outline"
                  className="h-14 flex-col gap-1 text-[10px]"
                  disabled={locked || recording || !state.hasTape}
                  onClick={() => void recorder.seek(recorder.getSnapshot().position + 10)}
                  title="Forward ten seconds"
                  aria-label="Forward tape ten seconds"
                >
                  <SkipForward />
                  FWD
                </Button>
                <Button
                  variant={recording ? "destructive" : "outline"}
                  className={`h-14 flex-col gap-1 border-destructive/50 text-[10px] ${recording ? "text-destructive-foreground" : "text-destructive"}`}
                  disabled={locked || recording || !reel}
                  onClick={() => void recorder.record()}
                  aria-label="Record tape"
                >
                  <Circle className="fill-current" />
                  REC
                </Button>
              </div>
              {songSource && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  The tape runs on its own clock. REC prints the song master to tape; start or stop
                  the song with the main transport whenever you like.
                </p>
              )}
              <TapeScrub
                className="mt-4 w-full accent-primary"
                disabled={locked || recording || !state.hasTape}
                label="Tape position"
              />
              <div className="tape-knobs mt-4 grid grid-cols-3 justify-items-center gap-y-4 sm:grid-cols-5">
                <Knob
                  label="Record gain"
                  min={-24}
                  max={24}
                  step={0.5}
                  value={state.inputGain}
                  unit=" dB"
                  onChange={(inputGain) => recorder.configure({ inputGain })}
                  size={52}
                />
                <Knob
                  label="Tone"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={state.tone}
                  unit=" dB"
                  onChange={(tone) => recorder.configure({ tone })}
                  size={52}
                />
                <Knob
                  label="Saturation"
                  value={state.drive}
                  onChange={(drive) => recorder.configure({ drive })}
                  size={52}
                />
                <Knob
                  label="Playback level"
                  min={-48}
                  max={6}
                  step={0.5}
                  value={state.outputGain}
                  unit=" dB"
                  onChange={(outputGain) => recorder.configure({ outputGain })}
                  size={52}
                />
                <Knob
                  label="Tape speed"
                  min={0.5}
                  max={2}
                  step={0.05}
                  value={state.speed}
                  unit="×"
                  onChange={(speed) => recorder.configure({ speed })}
                  size={52}
                />
              </div>
              <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-border pt-3">
                <label className="flex min-w-[160px] flex-1 basis-full flex-col gap-1 text-xs text-muted-foreground sm:basis-auto">
                  Record source
                  <select
                    value={state.source}
                    disabled={locked || recording}
                    onChange={(e) => void recorder.setSource(e.target.value as "input" | "song")}
                    className="h-11 rounded border border-input bg-background px-2 text-foreground"
                  >
                    <option value="input">Microphone / interface</option>
                    <option value="song">Song master</option>
                  </select>
                </label>
                <Button
                  variant={state.ready ? "secondary" : "default"}
                  className="h-11"
                  disabled={locked || recording}
                  onClick={() => void (state.ready ? recorder.release() : recorder.enable())}
                >
                  {state.ready
                    ? "Release input"
                    : state.source === "input"
                      ? "Enable microphone"
                      : "Enable song input"}
                </Button>
                <Button
                  variant={state.monitor ? "secondary" : "outline"}
                  className="h-11"
                  aria-pressed={state.monitor}
                  disabled={state.source !== "input"}
                  onClick={() => recorder.configure({ monitor: !state.monitor })}
                >
                  <Headphones />
                  Monitor
                </Button>
                <Button
                  variant={state.loop ? "secondary" : "outline"}
                  className="h-11"
                  aria-pressed={state.loop}
                  onClick={() => recorder.configure({ loop: !state.loop })}
                >
                  <RotateCcw />
                  Loop
                </Button>
                <AutoLevelButton state={state} locked={locked} />
              </div>
              {state.monitor && (
                <p className="mt-2 text-xs text-amber">
                  Use headphones to avoid microphone feedback.
                </p>
              )}
              <p className="mt-2 text-[11px] text-muted-foreground">
                Digital recording. Tape speed changes pitch and duration. Tone and saturation are
                printed into new recordings. REC records a fresh tape on the threaded reel and stops
                by itself at the end of the reel. Press Save reel to keep it in your account.
              </p>
              <ReelInputChannels />
              {state.error && (
                <p role="alert" className="mt-2 text-sm text-destructive">
                  {state.error}
                </p>
              )}
            </div>
          </>
        )}
        <TapeExportBar
          nameLabel={null}
          canLoad={!!reel}
          loadAs={look === "simple" ? "quicktime" : "reel"}
          keep={reel ? <SaveToAccountButton kind="reel" item={reel} disabled={recording} /> : null}
        />
      </section>
      <ReelShelf />
    </>
  );
}

/** Save / export / add-to-project bar shared by the reel and cassette machines. */
export function TapeExportBar({
  nameLabel = "Tape name",
  canLoad = true,
  loadAs,
  keep,
}: {
  /** with nothing in the machine, Load audio puts the file on a new medium of this kind */
  loadAs?: TapeFileTarget;
  nameLabel?: string | null;
  canLoad?: boolean;
  /** Save-to-account button for the reel, cassette or CD in the machine */
  keep?: ReactNode;
}) {
  const recorder = getReelRecorder();
  const state = {
    busy: useTapeValue((s) => s.busy),
    hasTape: useTapeValue((s) => s.hasTape),
    mode: useTapeValue((s) => s.mode),
    name: useTapeValue((s) => s.name),
  };
  const { addTrack, addClip } = useStudio();
  const fileInput = useRef<HTMLInputElement>(null);
  const [format, setFormat] = useState("wav24");
  const [quality, setQuality] = useState(320);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const locked = state.busy || saving;
  const recording = state.mode === "recording";
  const save = async (toProject: boolean) => {
    if (locked || recording || !state.hasTape) return;
    setSaving(true);
    try {
      const capture = await recorder.render();
      const name = state.name.trim() || "SYNCLAB tape";
      if (toProject) {
        const audio = await getEngine().loadSampleFile(encodeWav(capture), name);
        const id = addTrack("audio", name, undefined, { keepPanel: true });
        addClip(id, {
          ...audio,
          id: uid(),
          name,
          start: getPlayStep(),
          offset: 0,
          length: audio.duration,
        });
        toast.success("Tape added to project");
      } else {
        // Encoded in the background: a long mix encoded here would freeze the whole page.
        const blob = await encodeInBackground(capture, format as EncodeFormat, quality, (p) =>
          setProgress(Math.round(p * 100)),
        );
        const extension = format.startsWith("wav") ? "wav" : format;
        downloadBlob(blob, `${name.replace(/[\\/:*?"<>|]/g, "-")}.${extension}`);
        toast.success(`${extension.toUpperCase()} exported`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save tape.");
    } finally {
      setSaving(false);
      setProgress(null);
    }
  };
  return (
    <footer
      id="tape-save"
      aria-label="Save your recording"
      className="flex flex-wrap items-end gap-2 border-t border-border px-4 py-4"
    >
      <p className="basis-full text-xs font-semibold uppercase tracking-wider text-primary">
        Save your recording
      </p>
      {nameLabel ? (
        <label className="flex min-w-[120px] flex-1 flex-col gap-1 text-xs text-muted-foreground">
          {nameLabel}
          <input
            className="h-11 w-full rounded border border-input bg-background px-2 text-foreground"
            value={state.name}
            onChange={(e) => recorder.configure({ name: e.target.value })}
          />
        </label>
      ) : (
        <p className="min-w-[120px] flex-1 truncate pb-3 font-mono text-xs text-muted-foreground">
          {state.name}
        </p>
      )}
      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        Export format
        <select
          className="h-11 rounded border border-input bg-background px-2 text-foreground"
          value={format}
          onChange={(e) => setFormat(e.target.value)}
        >
          <option value="wav16">WAV · 16-bit</option>
          <option value="wav24">WAV · 24-bit</option>
          <option value="wav32">WAV · 32-bit float</option>
          <option value="mp3">MP3</option>
          <option value="flac">FLAC · 24-bit</option>
          <option value="aiff">AIFF · 24-bit</option>
        </select>
      </label>
      {format === "mp3" && (
        <label className="flex flex-col gap-1 text-xs text-muted-foreground">
          MP3 quality
          <select
            className="h-11 rounded border border-input bg-background px-2 text-foreground"
            value={quality}
            onChange={(e) => setQuality(Number(e.target.value))}
          >
            {[128, 192, 256, 320].map((k) => (
              <option key={k} value={k}>
                {k} kbps
              </option>
            ))}
          </select>
        </label>
      )}
      <Button
        variant="outline"
        className="h-11"
        disabled={locked || recording || (!canLoad && !loadAs)}
        onClick={() => fileInput.current?.click()}
      >
        <Upload />
        Load audio
      </Button>
      <input
        ref={fileInput}
        hidden
        type="file"
        accept={TAPE_AUDIO_ACCEPT}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void (canLoad || !loadAs ? recorder.load(file) : loadTapeFile(file, loadAs));
          e.target.value = "";
        }}
      />
      {keep}
      <Button
        variant="outline"
        className="h-11"
        disabled={locked || recording || !state.hasTape}
        onClick={() => void save(false)}
      >
        <Download />
        {saving && progress != null ? `Saving… ${progress}%` : saving ? "Saving…" : "Save file"}
      </Button>
      <Button
        className="h-11"
        disabled={locked || recording || !state.hasTape}
        onClick={() => void save(true)}
      >
        <Plus />
        Add to project
      </Button>
    </footer>
  );
}
