import { faderGain } from "@/lib/synclab/fader-taper";
import { phoneTrackColor, usePhoneColors } from "@/lib/synclab/phone-colors";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { MoreHorizontal, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { useStudio, useStudioFields, useTrackFolders } from "@/lib/synclab/store";
import { visibleStackTracks } from "@/lib/synclab/track-stacks";
import { TrackIcon } from "@/components/studio/TrackStyle";
import { BUILT_IN_PLUGINS } from "@/lib/synclab/plugins";
import type { AuxId, Track, TrackBusId, VcaId } from "@/lib/synclab/types";
import { cn } from "@/lib/utils";
import { clearClip } from "@/lib/synclab/clip-monitor";
import { TimelineHScrollbar } from "../timeline/HScrollbar";
import { VcaAssign } from "./BusStrips";
import { InsertRack } from "./InsertRack";
import { EffectScroll } from "../EffectScroll";
import { ChannelPresets } from "./ChannelPresets";
import { PhoneChannelControls, type PhoneChannelTarget } from "./PhoneChannelControls";
import { toast } from "sonner";
import { BUS_COLOR, FADER_CAP, Meter, toDb, LiveFader, LiveFaderDb } from "./shared";

/** Phone mixer: add effects to the selected channel from one menu. */
export function PhoneFxMenu() {
  const { tracks, selectedId, addPlugin, removePlugin, togglePluginBypass, setPluginParam } =
    useStudio();
  const track = tracks.find((t) => t.id === selectedId);
  if (!track) {
    return (
      <button
        type="button"
        disabled
        title="Select a channel first"
        className="flex h-9 items-center gap-1.5 rounded-sm border border-border bg-surface px-3 font-mono text-[10px] uppercase tracking-wider text-foreground disabled:opacity-40"
      >
        <Settings2 className="size-4" /> Add effects
      </button>
    );
  }
  return (
    <PhoneFxWindow
      title={`${track.name} — effects`}
      trigger={
        <button
          type="button"
          title={`Add effects to ${track.name}`}
          className="flex h-9 items-center gap-1.5 rounded-sm border border-border bg-surface px-3 font-mono text-[10px] uppercase tracking-wider text-foreground hover:text-primary"
        >
          <Settings2 className="size-4" /> Add effects
        </button>
      }
    >
      <InsertRack
        title={`${track.name} — inserts`}
        midiId={track.id}
        list={track.plugins ?? []}
        onAdd={(def) => addPlugin(track.id, def)}
        onRemove={(id) => removePlugin(track.id, id)}
        onBypass={(id) => togglePluginBypass(track.id, id)}
        onParam={(id, p, v) => setPluginParam(track.id, id, p, v)}
      />
    </PhoneFxWindow>
  );
}

/** Phone mixer: one-tap 3-band EQ on the selected channel. */
export function PhoneEqButton() {
  const { tracks, selectedId, addPlugin, installedPlugins } = useStudio();
  const track = tracks.find((t) => t.id === selectedId);
  const eq = track?.plugins?.find((p) => p.kind === "eq");
  const addEq = () => {
    if (!track) return;
    const def =
      installedPlugins.find((d) => d.kind === "eq") ??
      BUILT_IN_PLUGINS.find((d) => d.kind === "eq");
    if (def) addPlugin(track.id, def);
  };
  return (
    <button
      type="button"
      onClick={addEq}
      disabled={!track || !!eq}
      title={
        !track
          ? "Select a channel first"
          : eq
            ? `${track.name} already has a Channel EQ`
            : `Add a 3-band EQ to ${track.name}`
      }
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-sm border px-3 font-mono text-[10px] uppercase tracking-wider disabled:opacity-40",
        eq
          ? "border-primary/60 bg-primary/15 text-primary"
          : "border-border bg-surface text-foreground hover:text-primary",
      )}
    >
      {eq ? "EQ on" : "+ EQ"}
    </button>
  );
}

/**
 * Sideways-phone mixer with finger-sized controls: every channel shows its name, a tall fader with meter,
 * M / S, effects and a "More" window that opens that channel's complete desk strip (gain, EQ, inserts,
 * sends, routing) at full size, so nothing from the desk is lost.
 */
export type TouchStripSize = "narrow" | "normal" | "wide";
const VCA_COLOR = "oklch(0.82 0.14 70)";
const AUX_COLOR = "oklch(0.78 0.13 225)";

export type TrackFilter = "all" | "drum" | "synth" | "audio";
const FILTER_KIND: Record<Track["kind"], TrackFilter> = {
  drum: "drum",
  instrument: "synth",
  midi: "synth",
  sampler: "synth",
  audio: "audio",
  "ai-vocal": "audio",
};

export function PhoneTouchStrips({
  routing,
  size = "normal",
  filter = "all",
}: {
  routing?: { buses: TrackBusId[]; vcas: VcaId[]; aux: AuxId[] };
  size?: TouchStripSize;
  filter?: TrackFilter;
}) {
  const {
    tracks,
    selectedId,
    busStateOf,
    busName,
    customBuses,
    setBus,
    buses,
    vcas,
    setVca,
    auxReturns,
    setAuxReturn,
    updateTrack,
    select,
  } = useStudioFields([
    "tracks",
    "selectedId",
    "busStateOf",
    "busName",
    "customBuses",
    "setBus",
    "buses",
    "vcas",
    "setVca",
    "auxReturns",
    "setAuxReturn",
    "updateTrack",
    "select",
  ]);
  const folders = useTrackFolders();
  const scrollRef = useRef<HTMLDivElement>(null);
  const palette = usePhoneColors().tracks;
  const shown = visibleStackTracks(tracks, folders)
    .map((track) => ({ track, index: tracks.indexOf(track) }))
    .filter(({ track }) => filter === "all" || (track.drumOutput ? "drum" : FILTER_KIND[track.kind]) === filter);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={scrollRef}
        id="phone-mixer-channels"
        data-strip-size={size}
        className="phone-touch-strips flex min-h-0 flex-1 overflow-x-auto overflow-y-hidden"
        role="region"
        aria-label="Mixer channels"
      >
        {shown.map(({ track: t, index: i }) => (
          <TouchStrip
            key={t.id}
            name={t.name}
            shown={`${i + 1}. ${t.name}`}
            color={phoneTrackColor(t.color, i, palette)}
            icon={<TrackIcon track={t} className="size-4 shrink-0" />}
            selected={t.id === selectedId}
            onSelect={() => select(t.id)}
            volume={t.volume}
            onVolume={(volume) => updateTrack(t.id, { volume })}
            resetVolume={0.8}
            meterId={t.id}
            meterMuted={!!t.muted}
            target={{ kind: "track", track: t, index: i }}
          >
            <StripButton
              on={!!t.muted}
              tone="mute"
              label={`Mute ${t.name}`}
              onClick={() => updateTrack(t.id, { muted: !t.muted })}
            >
              M
            </StripButton>
            <StripButton
              on={!!t.solo}
              tone="solo"
              label={`Solo ${t.name}`}
              onClick={() => updateTrack(t.id, { solo: !t.solo })}
            >
              S
            </StripButton>
            <StripButton
              on={!!t.armed}
              tone="arm"
              label={`Arm ${t.name} for recording`}
              onClick={() => updateTrack(t.id, { armed: !t.armed })}
            >
              ●
            </StripButton>
          </TouchStrip>
        ))}
        {shown.length === 0 && (
          <p className="flex flex-1 items-center justify-center px-4 text-center text-sm text-muted-foreground">
            No channels of this kind yet. Tap All to see every channel.
          </p>
        )}
        {routing?.buses.map((id) => {
          const state = busStateOf(id);
          const title = busName(id);
          return (
            <TouchStrip
              key={`bus-${id}`}
              tag="BUS"
              name={`${title} bus`}
              shown={title}
              color={customBuses.find((b) => b.id === id)?.color ?? BUS_COLOR[id] ?? AUX_COLOR}
              volume={state.volume}
              onVolume={(volume) => setBus(id, { volume })}
              meterId={`bus:${id}`}
              meterMuted={!!state.muted}
              target={{ kind: "bus", id }}
              foot={`${tracks.filter((t) => t.bus === id).length} in`}
            >
              <StripButton
                on={!!state.muted}
                tone="mute"
                label={`Mute ${title} bus`}
                onClick={() => setBus(id, { muted: !state.muted })}
              >
                M
              </StripButton>
              <PhoneRouteFxMenu target={`bus:${id}`} name={`${title} bus`} />
            </TouchStrip>
          );
        })}
        {routing?.vcas.map((id) => {
          const state = vcas[id];
          const members = tracks.filter((t) => t.vca === id).length;
          return (
            <TouchStrip
              key={`vca-${id}`}
              tag="VCA"
              name={`VCA ${id}`}
              shown={id}
              color={VCA_COLOR}
              volume={state.volume}
              onVolume={(volume) => setVca(id, { volume })}
              meterId={`vca:${id}`}
              meterMuted={!!state.muted}
              target={{ kind: "vca", id }}
              foot={`${members} ch`}
            >
              <StripButton
                on={!!state.muted}
                tone="mute"
                label={`Mute VCA ${id}`}
                onClick={() => setVca(id, { muted: !state.muted })}
              >
                M
              </StripButton>
              <VcaAssign id={id} memberCount={members} short className="pz-strip-button" />
            </TouchStrip>
          );
        })}
        {routing?.aux.map((id) => {
          const state = auxReturns[id];
          return (
            <TouchStrip
              key={`aux-${id}`}
              tag="AUX"
              name={`${id} return`}
              shown={id}
              color={AUX_COLOR}
              volume={state.volume}
              onVolume={(volume) => setAuxReturn(id, { volume })}
              meterId={`aux:${id}`}
              meterMuted={!!state.muted}
              target={{ kind: "aux", id }}
            >
              <StripButton
                on={!!state.muted}
                tone="mute"
                label={`Mute ${id} return`}
                onClick={() => setAuxReturn(id, { muted: !state.muted })}
              >
                M
              </StripButton>
              <PhoneRouteFxMenu target={`send:${id}`} name={`${id} return`} />
            </TouchStrip>
          );
        })}
        <TouchStrip
          master
          name="MASTER"
          shown="MASTER"
          color="var(--mixer-output-accent)"
          volume={buses.master.volume}
          onVolume={(volume) => setBus("master", { volume })}
          meterId="master"
          target={{ kind: "master" }}
          foot="OUT"
        >
          <StripButton label="Reset master clip light" onClick={() => clearClip("master")}>
            CLIP
          </StripButton>
        </TouchStrip>
      </div>
      <TimelineHScrollbar
        scrollRef={scrollRef}
        label="Scroll the mixer channels left and right"
        controls="phone-mixer-channels"
        className="mixer-hscroll-row"
      />
    </div>
  );
}

const INK = "#0b0d0e";

function StripButton({
  on,
  tone,
  label,
  onClick,
  children,
}: {
  on?: boolean;
  tone?: "mute" | "solo" | "arm";
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className="pz-strip-button"
      data-tone={tone}
      aria-label={label}
      aria-pressed={on}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/**
 * One tall touch strip for a channel, bus, VCA, aux return or the master: name plate (tap for the
 * detail sheet, press and hold for the full name), dB readout above the fader, a level meter beside a
 * tall fader, and its buttons. A real meter, not a scope.
 */
function TouchStrip({
  name,
  shown,
  tag,
  color,
  icon,
  selected = false,
  onSelect,
  volume,
  onVolume,
  resetVolume = 1,
  meterId,
  meterMuted,
  target,
  master = false,
  foot,
  children,
}: {
  name: string;
  shown: string;
  tag?: string;
  color: string;
  icon?: ReactNode;
  selected?: boolean;
  onSelect?: () => void;
  volume: number;
  onVolume: (volume: number) => void;
  resetVolume?: number;
  meterId: string;
  meterMuted?: boolean;
  target: PhoneChannelTarget;
  master?: boolean;
  foot?: string;
  children: ReactNode;
}) {
  const db = volume === 0 ? "-∞" : toDb(volume).toFixed(1);
  const lastTap = useRef(0);
  return (
    <section
      aria-label={`${name} mixer channel`}
      data-selected={selected || undefined}
      style={{ "--mixer-channel-color": color } as CSSProperties}
      className={cn(
        "touch-mix-channel pz-strip",
        tag && "touch-mix-route",
        master && "touch-mix-master sticky right-0 z-10",
      )}
    >
      <PhoneChannelControls
        target={target}
        label={name}
        startOn="effects"
        trigger={
          <button
            type="button"
            className="pz-strip-more"
            title={`${name} effects`}
            aria-label={`${name}: effects`}
            onClick={onSelect}
          >
            <MoreHorizontal aria-hidden="true" />
          </button>
        }
      />
      <PhoneChannelControls
        target={target}
        label={name}
        trigger={
          <button
            type="button"
            className="pz-strip-name"
            style={{ background: color, color: INK }}
            title={name}
            aria-label={`${name}: open channel details`}
            onClick={onSelect}
            onContextMenu={(event) => {
              event.preventDefault();
              toast(name);
            }}
          >
            {tag ? <small>{tag}</small> : icon}
            <span>{shown}</span>
          </button>
        }
      />
      <output className="pz-strip-db" aria-label={`${name} level`}>
        <LiveFaderDb liveId={meterId} volume={volume} /> <small>dB</small>
      </output>
      <div className="pz-strip-body">
        <div className="pz-strip-buttons">
          {children}
          {foot && <span className="pz-strip-foot">{foot}</span>}
        </div>
        <div
          className="pz-strip-fader"
          style={{ "--pz-db": `"${db} dB"` } as CSSProperties}
          onPointerDown={() => {
            // Double-tap the fader to return it to its starting level.
            const now = Date.now();
            if (now - lastTap.current < 320) onVolume(resetVolume);
            lastTap.current = now;
          }}
        >
          <span className="touch-mix-meter flex h-full shrink-0">
            <Meter id={meterId} muted={!!meterMuted} tall />
          </span>
          <LiveFader
            liveId={meterId}
            volume={volume}
            aria-label={`${name} volume`}
            aria-valuetext={volume === 0 ? "Silent" : `${db} decibels`}
            orientation="vertical"
            className={cn("touch-mix-fader h-full shrink-0", FADER_CAP)}
            min={0}
            max={1}
            step={0.001}
            onValueChange={([v = 0]) => onVolume(faderGain(v))}
          />
        </div>
      </div>
    </section>
  );
}

/** Phone effects window: a centred window sized to the sideways screen, so the whole list fits and scrolls. */
function PhoneFxWindow({
  trigger,
  title,
  headerExtra,
  children,
}: {
  trigger: ReactNode;
  title: string;
  headerExtra?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent
        closeLabel="Close"
        className="app-menu phone-strip-dialog phone-fx-dialog flex max-h-[88dvh] w-[min(96vw,640px)] max-w-[96vw] flex-col gap-2 overflow-hidden p-3"
      >
        <DialogHeader className="space-y-0">
          <div className="flex min-h-12 items-center gap-2 pr-24">
            <DialogTitle className="min-w-0 flex-1 truncate font-mono text-sm uppercase tracking-wider">
              {title}
            </DialogTitle>
            {headerExtra}
          </div>
          <DialogDescription className="sr-only">
            Add, open, bypass or remove effects for {title}
          </DialogDescription>
        </DialogHeader>
        <EffectScroll>{children}</EffectScroll>
      </DialogContent>
    </Dialog>
  );
}

/** Phone mixer channel header: effects & EQ window for one track (no desktop strip). */
function PhoneChannelFxMenu({ track }: { track: Track }) {
  const { addPlugin, removePlugin, togglePluginBypass, setPluginParam, installedPlugins } =
    useStudio();
  const eq = track.plugins?.find((p) => p.kind === "eq");
  const count = track.plugins?.length ?? 0;
  return (
    <PhoneFxWindow
      title={`${track.name} — effects & EQ`}
      trigger={
        <button
          type="button"
          aria-label={`Effects and EQ for ${track.name}`}
          title={`Effects and EQ for ${track.name}`}
          className={cn(
            "flex size-12 flex-col items-center justify-center gap-0.5 rounded-sm font-mono text-[9px] uppercase tracking-wider",
            count > 0 ? "text-primary" : "text-foreground",
          )}
        >
          <Settings2 className="size-5" />
          <span>{count > 0 ? `FX ${count}` : "FX"}</span>
        </button>
      }
      headerExtra={
        <button
          type="button"
          disabled={!!eq}
          title={eq ? `${track.name} already has a Channel EQ` : `Add a 3-band EQ to ${track.name}`}
          onClick={() => {
            const def =
              installedPlugins.find((d) => d.kind === "eq") ??
              BUILT_IN_PLUGINS.find((d) => d.kind === "eq");
            if (def) addPlugin(track.id, def);
          }}
          className={`h-11 shrink-0 rounded-md border px-3 font-mono text-xs font-bold uppercase tracking-wider disabled:opacity-70 ${
            eq
              ? "border-primary/60 text-primary"
              : "border-border text-foreground hover:text-primary"
          }`}
        >
          {eq ? "EQ on" : "+ EQ"}
        </button>
      }
    >
      <ChannelPresets track={track} />
      <InsertRack
        title={`${track.name} — inserts`}
        midiId={track.id}
        list={track.plugins ?? []}
        onAdd={(def) => addPlugin(track.id, def)}
        onRemove={(id) => removePlugin(track.id, id)}
        onBypass={(id) => togglePluginBypass(track.id, id)}
        onParam={(id, p, v) => setPluginParam(track.id, id, p, v)}
      />
    </PhoneFxWindow>
  );
}

/** Bus and effect-return strips: the same full-size effects window. */
function PhoneRouteFxMenu({ target, name }: { target: string; name: string }) {
  const { fxChains, addFxPlugin, removeFxPlugin, toggleFxBypass, setFxParam } = useStudio();
  const list = fxChains[target] ?? [];
  return (
    <PhoneFxWindow
      title={`${name} — effects`}
      trigger={
        <button
          type="button"
          aria-label={`Effects for ${name}`}
          title={`Effects for ${name}`}
          className="pz-strip-button"
          aria-pressed={list.length > 0}
        >
          <span>{list.length > 0 ? `FX ${list.length}` : "FX"}</span>
        </button>
      }
    >
      <InsertRack
        title={`${name} effects`}
        midiId={target}
        midiPrefix="fx"
        list={list}
        onAdd={(def) => addFxPlugin(target, def)}
        onRemove={(id) => removeFxPlugin(target, id)}
        onBypass={(id) => toggleFxBypass(target, id)}
        onParam={(id, p, v) => setFxParam(target, id, p, v)}
      />
    </PhoneFxWindow>
  );
}
