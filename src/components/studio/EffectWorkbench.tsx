import { useState } from "react";
import type { PluginInstance, PluginParam } from "@/lib/synclab/types";
import { withDefaultParams } from "@/lib/synclab/plugins";
import { Knob } from "./Knob";
import { EffectDisplay, effectHasGraph, effectDisplayMode } from "./EffectDisplay";
import { Scope } from "./Scope";
import { XYPad } from "./XYPad";
import { FxLiveMeter } from "./FxMeters";
import { isStudioKind, studioChoice, studioChoices, studioStep } from "@/lib/synclab/studio-fx";
import { Button } from "@/components/ui/button";
import { PRO_SECTIONS, isProKind } from "@/lib/synclab/pro-fx";
import { gearKnobSize, gearSpec } from "@/lib/synclab/effect-gear";
import {
  displayPosition,
  effectBrand,
  effectCategory,
  effectForm,
} from "@/lib/synclab/effect-catalog";

export function effectFamily(plugin: PluginInstance) {
  if (plugin.kind === "delay")
    return plugin.name.toLowerCase().includes("echo") ? "sequence" : "buffer";
  if (
    ["modulator", "modfx", "unison", "ensemble", "imager", "wah", "univibe", "rotary"].includes(
      plugin.kind,
    )
  )
    return "motion";
  if (plugin.kind === "analogdelay" || plugin.kind === "analogecho") return "buffer";
  if (plugin.kind === "openair") return "space";
  if (["channelstrip", "deesser", "expander", "multiband"].includes(plugin.kind)) return "dynamics";
  if (["stereochorus", "stereoflanger", "stereophaser", "autofilter"].includes(plugin.kind))
    return "motion";
  if (["vumeter", "tuner", "tonegen", "splitter"].includes(plugin.kind)) return "meter";
  if (plugin.kind === "springverb") return "space";
  if (plugin.kind === "pedalcomp") return "dynamics";
  if (["trigate", "sidechain", "replicator", "filterstep"].includes(plugin.kind)) return "sequence";
  if (["studiocomp", "truepeak"].includes(plugin.kind)) return "dynamics";
  if (plugin.kind === "tapedelay") return "buffer";
  if (plugin.kind === "maximizer") return "dynamics";
  if (["reverb", "resonator"].includes(plugin.kind)) return "space";
  if (["stepfilter", "bitcrusher", "scalechord"].includes(plugin.kind)) return "sequence";
  if (["compressor", "limiter", "gate", "transient"].includes(plugin.kind)) return "dynamics";
  if (["chorus", "flanger", "phaser", "tremolo", "autopan", "width"].includes(plugin.kind))
    return "motion";
  return "tone";
}

const INPUT_IDS = ["input", "lowcut", "tone", "predelay", "threshold", "ceiling", "bits", "root"];
const OUTPUT_IDS = ["mix", "output", "makeup", "gain", "pan", "width"];
const CORE_TITLE: Record<string, string> = {
  meter: "CONTROLS",
  space: "REFLECTIONS",
  buffer: "ECHO",
  dynamics: "ENVELOPE",
  sequence: "CLOCK & SHAPE",
  motion: "MODULATION",
  tone: "COLOR",
};

/**
 * Rack, half-rack, desktop and module units: the front panel of one piece of gear. Its size,
 * faceplate, knob style and whether it carries a screen come from effect-gear.ts; the controls
 * are the plugin's own parameters, grouped into printed sections.
 */
function GearPanel({
  plugin,
  onParam,
  midiId,
  midiPrefix,
}: {
  plugin: PluginInstance;
  onParam: (id: string, value: number) => void;
  midiId: string;
  midiPrefix: string;
}) {
  const [motion, setMotion] = useState(false);
  const spec = gearSpec(plugin);
  const family = effectFamily(plugin);
  const params = withDefaultParams(plugin);
  const isStep = (p: PluginParam) => /^s\d+$/.test(p.id);
  const steps = params.filter(isStep);
  const byId = new Map(params.map((p) => [p.id, p]));
  const sections: [string, PluginParam[], boolean][] = isProKind(plugin.kind)
    ? PRO_SECTIONS[plugin.kind].map(
        ([title, ids]) =>
          [title, ids.flatMap((id) => byId.get(id) ?? []), false] as [
            string,
            PluginParam[],
            boolean,
          ],
      )
    : (
        [
          [
            family === "dynamics" ? "DETECTOR" : "INPUT",
            params.filter((p) => INPUT_IDS.includes(p.id)),
            false,
          ],
          [
            CORE_TITLE[family] ?? "COLOR",
            params.filter(
              (p) => !INPUT_IDS.includes(p.id) && !OUTPUT_IDS.includes(p.id) && !isStep(p),
            ),
            true,
          ],
          ["OUTPUT", params.filter((p) => OUTPUT_IDS.includes(p.id)), false],
        ] as [string, PluginParam[], boolean][]
      ).filter(([, list]) => list.length > 0);
  // A unit whose screen has no drawn response shows its live signal instead of an empty window.
  const { graph, scope } = effectDisplayMode(plugin.kind, spec.screen);
  // Printed meters remain useful on dynamics; unrelated simple devices need no screen.
  const meter = [
    "studiocomp",
    "channelstrip",
    "multiband",
    "deesser",
    "expander",
    "truepeak",
    "vumeter",
    "tuner",
    "vocaltune",
  ].includes(plugin.kind);
  const layout = ["bitcrusher", "transient", "retro", "tapecassette", "filter"].includes(
    plugin.kind,
  )
    ? "left"
    : ["modulator", "unison", "imager", "pitchvoice", "resonator"].includes(plugin.kind)
      ? "right"
      : ["sixfx", "trigate", "modfx"].includes(plugin.kind)
        ? "bottom"
        : "top";
  const displayHeight = ["eq", "preq", "channelstrip", "multiband", "mbsat"].includes(plugin.kind)
    ? 108
    : ["delay", "analogecho", "reverb", "openair"].includes(plugin.kind)
      ? 64
      : 84;
  return (
    <div
      className="gear-panel"
      data-gear-kind={plugin.kind}
      data-gear-screen={spec.screen}
      data-screen-layout={layout}
      data-has-display={graph || scope || meter}
    >
      <div className="gear-screens" aria-label={`${plugin.name} signal display`}>
        {meter && <FxLiveMeter plugin={plugin} />}
        {graph && <EffectDisplay plugin={plugin} height={displayHeight} onParam={onParam} />}
        {scope && (
          <Scope
            scopeId={plugin.bypass ? `bypassed:${plugin.id}` : plugin.id}
            height={graph ? 38 : plugin.kind === "sixfx" ? 32 : displayHeight}
            effectKind={plugin.kind}
          />
        )}
      </div>
      <div className="gear-sections">
        {sections.map(([title, items, lead], i) => (
          <div
            key={`${title}${i}`}
            className="gear-section"
            data-lead={lead || undefined}
            role="group"
            aria-label={title}
          >
            <h4>
              <span>{title}</span>
            </h4>
            <div className="gear-knobs">
              {items.map((p) => {
                // A long list of choices is picked from a menu; turning a knob through 30 names is slow.
                const choices = studioChoices(plugin.kind, p.id);
                return choices && choices.length > 8 ? (
                  <label key={p.id} className="gear-choice">
                    <span>{p.name}</span>
                    <select
                      aria-label={p.name}
                      value={Math.round(p.value)}
                      onChange={(e) => onParam(p.id, Number(e.target.value))}
                    >
                      {choices.map((name, i) => (
                        <option key={name} value={i}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <Knob
                    key={p.id}
                    label={p.name}
                    value={p.value}
                    min={p.min}
                    max={p.max}
                    step={studioStep(plugin.kind, p.id) ?? (p.max - p.min) / 200}
                    unit={p.unit ? ` ${p.unit}` : ""}
                    format={
                      studioChoice(plugin.kind, p.id, p.value) !== undefined
                        ? (v: number) => studioChoice(plugin.kind, p.id, v) ?? ""
                        : undefined
                    }
                    shape={
                      family === "dynamics" && ["attack", "release"].includes(p.id)
                        ? "fader"
                        : "dial"
                    }
                    size={
                      family === "dynamics" && ["attack", "release"].includes(p.id)
                        ? 32
                        : plugin.kind === "sixfx"
                          ? 48
                          : Math.max(48, gearKnobSize(spec.chassis, lead))
                    }
                    onChange={(v) => onParam(p.id, v)}
                    midiTarget={{ id: midiId, param: `${midiPrefix}:${plugin.id}:${p.id}` }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
      {steps.length > 0 && (
        <div className="gear-section gear-steps" role="group" aria-label="STEP LEVELS">
          <h4>
            <span>STEP LEVELS</span>
          </h4>
          <div className="fx-step-faders">
            {steps.map((p, i) => (
              <label key={p.id}>
                <input
                  type="range"
                  aria-label={p.name}
                  min={p.min}
                  max={p.max}
                  step={0.01}
                  value={p.value}
                  onChange={(e) => onParam(p.id, Number(e.target.value))}
                />
                <span>{i + 1}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      <div className="gear-footer">
        <span className="gear-badge">
          <b>SYNCLAB</b> {effectBrand(plugin).toUpperCase()}
        </span>
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={motion}
          onClick={() => setMotion((v) => !v)}
        >
          X / Y
        </Button>
      </div>
      {motion && (
        <div className="gear-motion">
          <XYPad plugin={plugin} onParam={onParam} />
        </div>
      )}
    </div>
  );
}

/** Pedals and amps keep their own enclosures; every other effect is a gear panel. */
export function EffectWorkbench(props: {
  plugin: PluginInstance;
  onParam: (id: string, value: number) => void;
  midiId: string;
  midiPrefix?: string;
  onBypass?: () => void;
}) {
  if (effectForm(props.plugin.kind)) return <EnclosureWorkbench {...props} />;
  return (
    <GearPanel
      plugin={props.plugin}
      onParam={props.onParam}
      midiId={props.midiId}
      midiPrefix={props.midiPrefix ?? "plugin"}
    />
  );
}

/** Stompbox and combo-amp layout: same parameters and signal taps, in their enclosure sections. */
function EnclosureWorkbench({
  plugin,
  onParam,
  midiId,
  midiPrefix = "plugin",
  onBypass,
}: {
  plugin: PluginInstance;
  onParam: (id: string, value: number) => void;
  midiId: string;
  midiPrefix?: string;
  /** Pedals show a stomp footswitch wired to the same bypass as the BYPASS button. */
  onBypass?: () => void;
}) {
  const [motion, setMotion] = useState(false);
  const family = effectFamily(plugin);
  const params = withDefaultParams(plugin);
  const isStep = (p: PluginParam) => /^s\d+$/.test(p.id);
  // On amps "Gain" is the preamp drive, so it sits with the tone controls, not the output.
  const outputIds =
    effectForm(plugin.kind) === "amp"
      ? ["mix", "output", "makeup", "pan", "width"]
      : ["mix", "output", "makeup", "gain", "pan", "width"];
  const inputIds = ["input", "lowcut", "tone", "predelay", "threshold", "ceiling", "bits", "root"];
  const input = params.filter((p) => inputIds.includes(p.id));
  const output = params.filter((p) => outputIds.includes(p.id));
  const core = params.filter(
    (p) => !inputIds.includes(p.id) && !outputIds.includes(p.id) && !isStep(p),
  );
  const steps = params.filter(isStep);
  const heading =
    family === "meter"
      ? "CONTROLS"
      : family === "space"
        ? "REFLECTIONS"
        : family === "buffer"
          ? "ECHO ENGINE"
          : family === "dynamics"
            ? "ENVELOPE"
            : family === "sequence"
              ? "CLOCK & SHAPE"
              : family === "motion"
                ? "MODULATION"
                : "COLOR ENGINE";
  const controls = (items: PluginParam[], title: string, section: string) =>
    items.length > 0 && (
      <div className={`fx-section fx-section-${section}`}>
        <h4>{title}</h4>
        <div className="fx-section-knobs">
          {items.map((p) => (
            <Knob
              key={p.id}
              label={p.name}
              value={p.value}
              min={p.min}
              max={p.max}
              step={studioStep(plugin.kind, p.id) ?? (p.max - p.min) / 200}
              unit={p.unit ? ` ${p.unit}` : ""}
              format={
                studioChoice(plugin.kind, p.id, p.value) !== undefined
                  ? (v: number) => studioChoice(plugin.kind, p.id, v) ?? ""
                  : undefined
              }
              size={section === "core" ? 52 : 44}
              onChange={(v) => onParam(p.id, v)}
              midiTarget={{ id: midiId, param: `${midiPrefix}:${plugin.id}:${p.id}` }}
            />
          ))}
        </div>
      </div>
    );
  return (
    <div
      className="fx-workbench"
      data-display-pos={displayPosition(plugin)}
      data-fx-family={family}
      data-display-kind={plugin.kind}
      data-studio-fx={isStudioKind(plugin.kind) ? plugin.kind : undefined}
      data-window-variant={plugin.name.toLowerCase().includes("echo") ? "tape" : undefined}
    >
      {effectForm(plugin.kind) !== "pedal" && effectHasGraph(plugin.kind) && (
        <div className="fx-section fx-section-display">
          <h4>
            {family === "meter"
              ? "LIVE READING"
              : family === "buffer"
                ? "DELAY BUFFER"
                : family === "space"
                  ? "SPACE RESPONSE"
                  : family === "sequence"
                    ? "PATTERN RESPONSE"
                    : "SIGNAL RESPONSE"}
          </h4>
          <FxLiveMeter plugin={plugin} />
          <EffectDisplay plugin={plugin} height={76} onParam={onParam} />
        </div>
      )}
      <div className="fx-controls-bank">
        {controls(input, family === "dynamics" ? "DETECTOR" : "INPUT FILTER", "input")}
        {controls(core, heading, "core")}
        {controls(output, "OUTPUT & BLEND", "output")}
      </div>
      {steps.length > 0 && (
        <div className="fx-section fx-section-steps">
          <h4>STEP LEVELS</h4>
          <div className="fx-step-faders">
            {steps.map((p, i) => (
              <label key={p.id}>
                <input
                  type="range"
                  aria-label={p.name}
                  min={p.min}
                  max={p.max}
                  step={0.01}
                  value={p.value}
                  onChange={(e) => onParam(p.id, Number(e.target.value))}
                />
                <span>{i + 1}</span>
              </label>
            ))}
          </div>
        </div>
      )}
      {effectForm(plugin.kind) === "pedal" && onBypass && (
        <div className="fx-pedal-switch">
          <span className="fx-pedal-led" data-on={!plugin.bypass} aria-hidden="true" />
          <button
            type="button"
            className="fx-footswitch"
            aria-pressed={!plugin.bypass}
            aria-label={
              plugin.bypass ? `Stomp to turn ${plugin.name} on` : `Stomp to turn ${plugin.name} off`
            }
            title="Footswitch: turns the pedal on or off"
            onClick={onBypass}
          />
          <span className="fx-pedal-state">{plugin.bypass ? "OFF" : "ON"}</span>
        </div>
      )}
      <div className="fx-workbench-footer">
        <span>
          SYNCLAB · {effectBrand(plugin).toUpperCase()} ·{" "}
          {effectCategory(plugin.kind).toUpperCase()}
        </span>
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={motion}
          onClick={() => setMotion((v) => !v)}
        >
          X / Y
        </Button>
      </div>
      {motion && (
        <div className="fx-section fx-section-motion">
          <XYPad plugin={plugin} onParam={onParam} />
        </div>
      )}
    </div>
  );
}
