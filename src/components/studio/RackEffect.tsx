import { nativeInsertLabel } from "@/lib/synclab/native-insert";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getEngine } from "@/lib/synclab/audio-engine";
import { levelColor, peakOf } from "@/lib/synclab/level-colors";
import { useStudio } from "@/lib/synclab/store";
import type { PluginInstance } from "@/lib/synclab/types";
import { EffectDisplay } from "./EffectDisplay";
import { Knob } from "./Knob";
import { EffectWorkbench, effectFamily } from "./EffectWorkbench";
import { ProEq } from "./ProEq";
import { VocoderPanel } from "./VocoderPanel";
import { EffectPresetMenu } from "./EffectPresetMenu";
import { effectBrand, effectCategory, effectForm } from "@/lib/synclab/effect-catalog";
import { BypassButton } from "./HardwareBypass";
import { studioChoice } from "@/lib/synclab/studio-fx";
import { subscribeMeterClock } from "@/lib/synclab/meter-clock";
import {
  GEAR_NARROW,
  PEDAL_FIT_WIDTH,
  gearControlCount,
  gearFitWidth,
  gearSpec,
} from "@/lib/synclab/effect-gear";

/** One post-insert signal, not a simulated stereo or input meter. */
function RackMeter({ plugin }: { plugin: PluginInstance }) {
  const fill = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const clip = useRef<HTMLButtonElement>(null);
  const heldClip = useRef(false);
  useEffect(() => {
    heldClip.current = false;
    let smooth = 0;
    let lastScale = "";
    let lastShade = "";
    let lastText = "";
    return subscribeMeterClock(() => {
      const data = plugin.bypass ? null : getEngine().getScopeWave(plugin.id);
      const peak = peakOf(data);
      smooth = Math.max(peak, smooth * 0.82);
      const db = 20 * Math.log10(Math.max(smooth, 0.000001));
      if (peak >= 1) heldClip.current = true;
      // Scale instead of resizing and skip unchanged frames, so a rack of effects never makes
      // the browser lay the screen out again 20 times a second while the song plays.
      const scale = `scaleX(${Math.max(0, Math.min(1, (db + 60) / 60)).toFixed(3)})`;
      const shade = levelColor(smooth);
      if (fill.current && scale !== lastScale) fill.current.style.transform = lastScale = scale;
      if (fill.current && shade !== lastShade) {
        fill.current.style.backgroundColor = lastShade = shade;
      }
      const text = plugin.bypass
        ? "BYPASS"
        : data && db > -60
          ? `${db.toFixed(1)} dBFS`
          : "−∞ dBFS";
      if (readout.current && text !== lastText) readout.current.textContent = lastText = text;
      if (clip.current) clip.current.classList.toggle("text-destructive", heldClip.current);
    });
  }, [plugin.id, plugin.bypass]);
  return (
    <div className="flex min-w-0 items-center gap-2" aria-label={`${plugin.name} output meter`}>
      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">OUT</span>
      <div className="relative h-3 min-w-8 flex-1 overflow-hidden rounded-sm border border-border bg-background">
        <div
          ref={fill}
          className="h-full w-full origin-left will-change-transform"
          style={{ transform: "scaleX(0)" }}
        />
        <span className="absolute inset-y-0 left-[90%] border-l border-foreground/30" />
      </div>
      <span
        ref={readout}
        className="w-20 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground"
      >
        −∞ dBFS
      </span>
      <Button
        ref={clip}
        variant="ghost"
        className="h-9 shrink-0 px-1 text-[10px] text-muted-foreground"
        title="Reset output clipping indicator"
        aria-label={`Reset ${plugin.name} clip`}
        onClick={() => {
          heldClip.current = false;
        }}
      >
        CLIP
      </Button>
    </div>
  );
}

export function RackEffect({
  trackId,
  plugin: p,
  index,
  count,
}: {
  trackId: string;
  plugin: PluginInstance;
  index: number;
  count: number;
}) {
  const { togglePluginBypass, movePlugin, removePlugin, setPluginParam } = useStudio();
  const [expanded, setExpanded] = useState(true);
  const readoutParam =
    p.params.find((param) =>
      ["time", "cutoff", "threshold", "drive", "decay", "rate"].includes(param.id),
    ) ?? p.params[0];
  // Pedals and amps keep their enclosure skins; every other effect is its own piece of gear.
  const form = effectForm(p.kind);
  const gear = form ? undefined : gearSpec(p);
  // A device with few controls is a smaller box, not a wide panel with empty space.
  const fit = gear
    ? Math.min(gearFitWidth(gear.chassis, gearControlCount(p)), p.kind === "sixfx" ? 720 : Infinity)
    : form === "pedal"
      ? PEDAL_FIT_WIDTH
      : undefined;
  const module = (
    <section
      aria-label={`${p.name} rack module`}
      data-fx-family={gear ? undefined : effectFamily(p)}
      data-fx-kind={gear ? undefined : p.kind}
      data-gear-kind={gear ? p.kind : undefined}
      data-fx-skin={gear ? undefined : p.kind}
      data-fx-form={form}
      data-fx-variant={!gear && p.name.toLowerCase().includes("echo") ? "echo" : undefined}
      data-gear-chassis={gear?.chassis}
      data-gear-finish={gear?.finish}
      data-gear-knob={gear?.knob}
      data-bypassed={p.bypass}
      data-gear-narrow={fit && fit < GEAR_NARROW ? true : undefined}
      style={fit ? { maxWidth: fit, marginInline: "auto", width: "100%" } : undefined}
      className={`fx-face hardware-device relative border-y border-border bg-surface${gear ? " gear-unit" : ""}`}
    >
      {(["left", "right"] as const).map((side) => (
        <div key={side} className="hardware-rack-ear" data-side={side} aria-hidden="true">
          <span className="hardware-rack-slot" />
          <span className="hardware-rack-slot" />
        </div>
      ))}
      <div className="fx-rack-vents" aria-hidden="true" />
      <div className="fx-module-body">
        <header className="hardware-device-header flex flex-wrap items-center gap-1 border-b border-border px-2 py-2">
          <BypassButton
            name={p.name}
            bypassed={p.bypass}
            onToggle={() => togglePluginBypass(trackId, p.id)}
          />
          <div className="fx-nameplate min-w-0 flex-1">
            <h3 className="break-words text-sm font-semibold">
              {String(index + 1).padStart(2, "0")} · {effectBrand(p)}
            </h3>
            <span className="font-mono text-[9px] text-muted-foreground">
              SYNCLAB · {p.name} · {effectCategory(p.kind)}
            </span>
            {p.native && (
              <p role="status" className="mt-0.5 font-mono text-[9px] text-amber">
                {nativeInsertLabel(p, false)} · {p.native.format} plugin {p.native.name} is not
                loaded · sound passes through untouched, its settings stay saved
              </p>
            )}
          </div>
          {readoutParam && p.kind !== "paraeq" && (
            <div
              className="fx-parameter-window"
              aria-label={`${p.name} ${readoutParam.name} readout`}
            >
              <span>{readoutParam.name}</span>
              <strong>
                {studioChoice(p.kind, readoutParam.id, readoutParam.value) ??
                  Number(readoutParam.value.toFixed(2))}
                {studioChoice(p.kind, readoutParam.id, readoutParam.value) === undefined && (
                  <small>{readoutParam.unit}</small>
                )}
              </strong>
            </div>
          )}
          <div className="ml-auto flex shrink-0">
            <Button
              size="icon"
              variant="ghost"
              className="size-10"
              disabled={index === 0}
              title="Move effect up"
              aria-label={`Move ${p.name} up`}
              onClick={() => movePlugin(trackId, p.id, -1)}
            >
              <ChevronUp className="size-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-10"
              disabled={index === count - 1}
              title="Move effect down"
              aria-label={`Move ${p.name} down`}
              onClick={() => movePlugin(trackId, p.id, 1)}
            >
              <ChevronDown className="size-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-10"
              title="Remove effect"
              aria-label={`Remove ${p.name}`}
              onClick={() => removePlugin(trackId, p.id)}
            >
              <Trash2 className="size-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="size-10"
              title={expanded ? "Fold controls" : "Expand controls"}
              aria-label={`${expanded ? "Fold" : "Expand"} ${p.name} controls`}
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </Button>
          </div>
        </header>
        <EffectPresetMenu
          plugin={p}
          onParam={(id, value) => setPluginParam(trackId, p.id, id, value)}
        />
        <div className="fx-output-strip mx-2 py-1">
          <RackMeter plugin={p} />
        </div>
        {expanded &&
          (p.kind === "paraeq" ? (
            <div className="min-w-0 border-t border-border p-2">
              <ProEq trackId={trackId} plugin={p} />
            </div>
          ) : p.kind === "eq" ? (
            <div className="min-w-0 space-y-2 border-t border-border p-2">
              <EffectDisplay
                plugin={p}
                height={132}
                onParam={(id, value) => setPluginParam(trackId, p.id, id, value)}
              />
              <div className="flex flex-wrap justify-center gap-2">
                {p.params
                  .filter(
                    (param) => param.id !== "low" && param.id !== "mid" && param.id !== "high",
                  )
                  .map((param) => (
                    <Knob
                      key={param.id}
                      label={param.name}
                      value={param.value}
                      min={param.min}
                      max={param.max}
                      step={1}
                      unit={param.unit ? ` ${param.unit}` : ""}
                      size={48}
                      onChange={(value) => setPluginParam(trackId, p.id, param.id, value)}
                      midiTarget={{ id: trackId, param: `plugin:${p.id}:${param.id}` }}
                    />
                  ))}
              </div>
            </div>
          ) : p.kind === "vocoder" ? (
            <div className="fx-control-deck">
              <VocoderPanel trackId={trackId} plugin={p} />
            </div>
          ) : (
            <EffectWorkbench
              plugin={p}
              midiId={trackId}
              onBypass={() => togglePluginBypass(trackId, p.id)}
              onParam={(id, value) => setPluginParam(trackId, p.id, id, value)}
            />
          ))}
      </div>
    </section>
  );
  // Phone: the device shows full size and the rack scrolls (owner, Dec 21).
  return module;
}
