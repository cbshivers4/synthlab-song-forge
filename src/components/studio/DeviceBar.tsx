import { useEffect, useRef, useState } from "react";
import { isPadSamplerTrack, isVideoSamplerTrack } from "@/lib/synclab/track-editor";
import { effectBrand, groupByCategory } from "@/lib/synclab/effect-catalog";
import {
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Disc3,
  AudioLines,
  Music2,
  Piano,
  Plus,
  Power,
  X,
} from "lucide-react";
import { useStudioFields } from "@/lib/synclab/store";
import { setWorkspacePrefs } from "@/lib/synclab/workspace-prefs";
import { BUILT_IN_PLUGINS } from "@/lib/synclab/plugins";
import type { PluginInstance, Track } from "@/lib/synclab/types";
import { Knob } from "./Knob";
import { studioChoice, studioStep } from "@/lib/synclab/studio-fx";
import { Button } from "@/components/ui/button";
import { Scope } from "./Scope";
import { EffectDisplay, effectDisplayMode } from "./EffectDisplay";
import { EffectPresetMenu } from "./EffectPresetMenu";
import { HardwareBypass } from "./HardwareBypass";
import { FxLiveMeter } from "./FxMeters";
import { effectForm } from "@/lib/synclab/effect-catalog";
import { gearSpec } from "@/lib/synclab/effect-gear";
import {
  recentEffectDefs,
  rememberRecentEffect,
  useRecentEffectIds,
} from "@/lib/synclab/recent-effects";

function instrumentModule(track: Track): {
  label: string;
  icon: React.ReactNode;
  panel: "synth" | "drums" | "mixer" | "pads" | "video-sampler" | "piano";
  tone: string;
} {
  if (track.kind === "drum")
    return {
      label: "Drum Machine",
      icon: <Disc3 className="size-3.5" />,
      panel: "drums",
      tone: "drums",
    };
  if (isPadSamplerTrack(track))
    return {
      label: "Pad Sampler",
      icon: <AudioLines className="size-3.5" />,
      panel: "pads",
      tone: "sampler",
    };
  if (isVideoSamplerTrack(track))
    return {
      label: "Video Sampler",
      icon: <AudioLines className="size-3.5" />,
      panel: "video-sampler",
      tone: "sampler",
    };
  if (track.kind === "sampler")
    return {
      label: "Sample channel",
      icon: <AudioLines className="size-3.5" />,
      panel: "mixer",
      tone: "sampler",
    };
  if (track.kind === "audio" || track.kind === "ai-vocal")
    return {
      label: "Audio Track",
      icon: <AudioLines className="size-3.5" />,
      panel: "piano",
      tone: "audio",
    };
  return {
    label: "Synthesizer",
    icon: <Music2 className="size-3.5" />,
    panel: "synth",
    tone: "synth",
  };
}

/**
 * One effect in the device strip, laid out like a session-view device: slim title bar with the
 * on/off activator, the real response display on the left and flat dials on the right.
 */
function EffectModule({ track, plugin }: { track: Track; plugin: PluginInstance }) {
  const { setPluginParam, togglePluginBypass, removePlugin, setPanel } = useStudioFields([
    "setPluginParam",
    "togglePluginBypass",
    "removePlugin",
    "setPanel",
  ]);
  const shown = plugin.params.slice(0, 8);
  const on = !plugin.bypass;
  // Pedals and amps keep the plain strip look; other effects wear their own gear face and size.
  const gear = effectForm(plugin.kind) ? undefined : gearSpec(plugin);
  const screen = gear?.screen ?? "both";
  // A device whose window has no drawn response shows its live signal instead of an empty screen.
  const { graph, scope } = effectDisplayMode(plugin.kind, screen);
  const meter = plugin.kind === "studiocomp" || plugin.kind === "truepeak";
  // Two rows of dials; a device with few controls is narrow, one with many is wide.
  // A module strip stays two dials wide; a device with up to four controls gets one row of big dials.
  const oneRow = shown.length <= 4 && gear?.chassis !== "lunch";
  const cols = oneRow ? Math.max(1, shown.length) : Math.max(1, Math.ceil(shown.length / 2));
  return (
    <div
      className="live-device"
      data-device-kind={plugin.kind}
      data-gear-chassis={gear?.chassis}
      data-gear-finish={gear?.finish}
      data-gear-knob={gear?.knob}
      data-gear-screen={gear ? (meter ? "meter" : screen) : undefined}
      style={gear ? ({ "--dial-cols": cols } as React.CSSProperties) : undefined}
      data-on={on}
      aria-label={`${plugin.name} device`}
      role="group"
    >
      <div className="live-device-title">
        <button
          type="button"
          className="live-activator"
          aria-pressed={on}
          aria-label={on ? `Turn ${plugin.name} off` : `Turn ${plugin.name} on`}
          title={on ? "Device on — click to bypass" : "Device off — click to turn on"}
          onClick={() => togglePluginBypass(track.id, plugin.id)}
        >
          <Power aria-hidden="true" />
        </button>
        <button
          type="button"
          className="live-device-name"
          onClick={() => {
            rememberRecentEffect(plugin.defId);
            setPanel("plugins");
          }}
          title="Open the full effect window"
        >
          {plugin.name}
        </button>
        <div className="live-device-preset">
          <EffectPresetMenu
            plugin={plugin}
            onParam={(id, value) => setPluginParam(track.id, plugin.id, id, value)}
          />
        </div>
        <button
          type="button"
          className="live-device-remove"
          aria-label={`Remove ${plugin.name}`}
          title="Remove effect"
          onClick={() => removePlugin(track.id, plugin.id)}
        >
          <X className="size-3" />
        </button>
      </div>
      <div className="live-device-body">
        {(graph || scope || meter) && (
          <div className="live-device-display">
            {meter && <FxLiveMeter plugin={plugin} />}
            {graph && !meter && (
              <EffectDisplay
                plugin={plugin}
                height={scope ? 68 : plugin.kind === "eq" || plugin.kind === "paraeq" ? 96 : 112}
                onParam={(paramId, v) => setPluginParam(track.id, plugin.id, paramId, v)}
              />
            )}
            {scope && !meter && (
              <Scope
                scopeId={plugin.bypass ? `bypassed:${plugin.id}` : plugin.id}
                height={graph ? 32 : 132}
                compact
                effectKind={plugin.kind}
              />
            )}
          </div>
        )}
        <div className="live-device-dials">
          {shown.map((p) => (
            <Knob
              key={p.id}
              label={p.name}
              value={p.value}
              min={p.min}
              max={p.max}
              unit={p.unit ?? ""}
              step={studioStep(plugin.kind, p.id) ?? (p.max - p.min) / 200}
              format={
                studioChoice(plugin.kind, p.id, p.value) !== undefined
                  ? (v: number) => studioChoice(plugin.kind, p.id, v) ?? ""
                  : undefined
              }
              size={gear && oneRow ? 48 : 38}
              className="w-auto"
              onChange={(v) => setPluginParam(track.id, plugin.id, p.id, v)}
              midiTarget={{ id: track.id, param: `plugin:${plugin.id}:${p.id}` }}
            />
          ))}
          {shown.length === 0 && <span className="live-device-empty">No controls</span>}
        </div>
      </div>
    </div>
  );
}

export function DeviceBar() {
  const { selected, tracks, select, setPanel, addPlugin, installedPlugins } = useStudioFields([
    "selected",
    "tracks",
    "select",
    "setPanel",
    "addPlugin",
    "installedPlugins",
  ]);
  const recentIds = useRecentEffectIds();
  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.localStorage.getItem("synclab.devicebar.collapsed") === "1";
  });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerPos, setPickerPos] = useState<{ left: number; bottom: number } | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const pickerBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem("synclab.devicebar.collapsed", collapsed ? "1" : "0");
    } catch {
      /* storage unavailable */
    }
  }, [collapsed]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!pickerRef.current?.contains(e.target as Node)) setPickerOpen(false);
    };
    window.addEventListener("pointerdown", onDown);
    return () => window.removeEventListener("pointerdown", onDown);
  }, [pickerOpen]);

  const track = selected ?? tracks[0];
  if (!track) return null;
  const inst = instrumentModule(track);
  const plugins = track.plugins ?? [];
  const addable = [
    ...BUILT_IN_PLUGINS,
    ...installedPlugins.filter((d) => !BUILT_IN_PLUGINS.some((b) => b.id === d.id)),
  ];
  const recent = recentEffectDefs(
    recentIds,
    addable,
    plugins.map((plugin) => plugin.kind),
  );

  return (
    <section
      className="live-device-strip flex min-h-0 shrink flex-col border-t-2 border-border"
      aria-label="Device chain"
    >
      <div className="flex h-8 shrink-0 items-center gap-2 border-b border-border px-3">
        <Piano className="size-3.5 text-primary" />
        <span className="font-display text-[10px] font-semibold tracking-[0.2em]">DEVICES</span>
        <button
          type="button"
          className="max-w-40 truncate font-mono text-[10px] text-muted-foreground hover:text-foreground"
          onClick={() => select(track.id)}
          title="Selected track"
        >
          · {track.name}
        </button>
        <div
          className="ml-auto flex items-center gap-0.5 rounded-sm border border-border p-0.5"
          role="group"
          aria-label="Bottom panel view"
        >
          <Button
            size="sm"
            variant="secondary"
            className="h-5 px-2 font-mono text-[9px] uppercase tracking-wider"
            aria-pressed
            title="Effects and scope for the selected instrument"
            onClick={() => setCollapsed(false)}
          >
            Effects & scope
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-5 gap-1 px-2 font-mono text-[9px] uppercase tracking-wider"
            aria-pressed={false}
            title="Show the mixer under the timeline (F3)"
            onClick={() => {
              setWorkspacePrefs({ mixerDock: true });
              setPanel("mixer");
            }}
          >
            <SlidersHorizontal className="size-3" /> Mixer
          </Button>
        </div>
        <Button
          size="icon"
          variant="ghost"
          className="size-6"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Show device chain" : "Hide device chain"}
        >
          {collapsed ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
        </Button>
      </div>
      {!collapsed && (
        <div className="live-device-row flex h-[220px] min-h-[96px] shrink items-stretch overflow-auto">
          <div className="live-device live-device-instrument" data-on={!track.deviceBypassed}>
            <div className="live-device-title">
              <span className="live-device-icon">{inst.icon}</span>
              <button
                type="button"
                className="live-device-name"
                onClick={() => setPanel(inst.panel)}
                title={`Open the ${inst.label} editor`}
              >
                {inst.label}
              </button>
            </div>
            <div className="live-device-body">
              <div className="live-device-display">
                <Scope scopeId={`ch:${track.id}`} height={72} compact keysAbove />
                <HardwareBypass track={track} />
              </div>
            </div>
          </div>
          {plugins.map((p) => (
            <EffectModule key={p.id} track={track} plugin={p} />
          ))}
          <div className="relative shrink-0" ref={pickerRef}>
            <button
              type="button"
              ref={pickerBtnRef}
              className="live-device-drop"
              onClick={() => {
                const r = pickerBtnRef.current?.getBoundingClientRect();
                if (r)
                  setPickerPos({
                    left: Math.max(8, Math.min(r.left, window.innerWidth - 232)),
                    bottom: window.innerHeight - r.top + 4,
                  });
                setPickerOpen((o) => !o);
              }}
              aria-expanded={pickerOpen}
            >
              <Plus className="size-4" />
              <span>Add effect</span>
              <small>Audio effects for this track</small>
            </button>
            {pickerOpen && pickerPos && (
              <div
                className="fixed z-50 max-h-64 w-56 overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-xl"
                style={{ left: pickerPos.left, bottom: pickerPos.bottom }}
              >
                {[["Recently used", recent] as const, ...groupByCategory(addable)].map(
                  ([category, defs]) => (
                    <div key={category} role="group" aria-label={category}>
                      <div className="sticky top-0 bg-popover px-2 py-1 font-mono text-[9px] tracking-widest text-muted-foreground">
                        {category.toUpperCase()}
                      </div>
                      {defs.length === 0 && (
                        <p className="px-2 pb-2 font-mono text-[10px] text-muted-foreground">
                          Add an effect to see it here.
                        </p>
                      )}
                      {defs.map((d) => (
                        <Button
                          key={d.id}
                          variant="ghost"
                          aria-label={`Add ${d.name}`}
                          data-device-kind={d.kind}
                          className="h-auto w-full justify-start gap-2 rounded px-2 py-1.5 text-left text-xs"
                          onClick={() => {
                            rememberRecentEffect(d.id);
                            addPlugin(track.id, d);
                            setPickerOpen(false);
                          }}
                        >
                          <span className="size-2 shrink-0 rounded-full bg-[color:var(--device-accent)]" />
                          <span className="min-w-0 flex-1 truncate">{effectBrand(d)}</span>
                          <span className="shrink-0 text-[9px] text-muted-foreground">
                            {d.format === "Built-in" ? d.name : d.format}
                          </span>
                        </Button>
                      ))}
                    </div>
                  ),
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
