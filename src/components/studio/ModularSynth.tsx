import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  ChevronLeft,
  ChevronRight,
  PackageOpen,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Knob, isEnvelopeParam } from "./Knob";
import { Button } from "@/components/ui/button";
import { canvasPoint, canvasRect } from "@/lib/synclab/canvas-point";
import { useStudio } from "@/lib/synclab/store";
import {
  CABLE_COLORS,
  MODULE_DEFS,
  cableId,
  freshId,
  newModule,
  normalizeModular,
  type CableColor,
  type ModGroup,
  type ModModule,
  type ModuleType,
  type ModularPatch,
  type PortRef,
} from "@/lib/synclab/modular";
import type { SynthPatch, Track } from "@/lib/synclab/types";
import { MODULAR_SCOPE_TYPES } from "@/lib/synclab/modular-scopes";
import { ModularScope } from "./ModularScope";
import { ModuleMaker } from "./ModuleMaker";
import {
  MY_MODULES_SCOPE,
  innerCableIds,
  insertSavedModule,
  moveRackItem,
  packGroup,
  parseSavedModule,
  rackGroups,
  rackItems,
  removeGroup,
  toSavedModule,
  unpackGroup,
  type SavedModule,
} from "@/lib/synclab/modular-groups";
import { savedWhere, useMyPresets, withMyPreset, writeMyPresets } from "@/lib/synclab/my-presets";

const SHORT: Record<string, string> = {
  sine: "SIN",
  triangle: "TRI",
  sawtooth: "SAW",
  square: "SQR",
  lowpass: "LP",
  highpass: "HP",
  bandpass: "BP",
  white: "WHT",
  pink: "PNK",
};
const pkey = (p: PortRef) => `${p.module}|${p.port}`;
const DEVICE_SERIES: Partial<Record<ModuleType, string>> = {
  sub: "S-01 • ANALOG LOW END",
  formant: "VF-03 • RESONANT VOICE",
  phaser: "PA-04 • FOUR STAGES",
  compressor: "D-05 • DYNAMICS PROCESSOR",
  stereo: "SM-02 • PAN MODULATOR",
  attenuverter: "CV-02 • BIPOLAR UTILITY",
  seq: "SQ-08 • 8-STEP PITCH + GATE",
  chaos: "CH-01 • LOGISTIC CHAOS",
  follower: "EF-01 • ENVELOPE FOLLOWER",
  macro: "MC-01 • ONE KNOB, MANY CABLES",
  comb: "CR-02 • TUNED COMB RESONATOR",
  lpg: "LG-01 • LEVEL + TONE GATE",
  complex: "CX-01 • FM PAIR + WAVEFOLDER",
  wavetable: "WT-10 • MORPHING TABLES",
  swarm: "SW-07 • SEVEN-VOICE SWARM",
  pluck: "PS-01 • STRING MODEL",
  ladder: "LF-24 • 24 dB LADDER",
  function: "FG-02 • RISE / FALL",
  euclid: "EU-16 • EUCLIDEAN RHYTHM",
  quant: "QZ-10 • SCALE QUANTIZER",
  crush: "BC-12 • BIT REDUCER",
  resbank: "RB-05 • FIVE RESONATORS",
  xfade: "XF-02 • A/B SCANNER",
  tape: "TE-01 • WORN TAPE LOOP",
};

/** Empty Eurorack-style case: add devices, then tap an output jack and an input jack to run a coloured cable. */
/** `fit`: computer layout — devices to add sit in a menu and the cable list beside the case, so nothing scrolls. */
export function ModularSynth({ track, fit = false }: { track: Track; fit?: boolean }) {
  const { updatePatch, previewNote } = useStudio();
  const patch = track.patch as SynthPatch;
  const m: ModularPatch = normalizeModular(patch.modular);
  const [pending, setPending] = useState<PortRef | null>(null);
  const [color, setColor] = useState<CableColor>("red");
  const boxRef = useRef<HTMLDivElement>(null);
  const cableRef = useRef<SVGSVGElement>(null);
  const [lines, setLines] = useState<
    {
      id: string;
      d: string;
      color: CableColor;
      a: { x: number; y: number };
      b: { x: number; y: number };
    }[]
  >([]);

  const [maker, setMaker] = useState<{ editing: ModGroup | null } | null>(null);
  /** Two-tap delete in My modules (the desktop app has no confirm box). */
  const [armed, setArmed] = useState<string | null>(null);
  const myModules = useMyPresets<SavedModule>(MY_MODULES_SCOPE);
  const groups = rackGroups(m);
  const items = rackItems(m);
  const hidden = innerCableIds(m);
  const cables = m.cables.filter((c) => !hidden.has(c.id));

  const save = (next: ModularPatch) => updatePatch(track.id, { modular: next });
  const label = (p: PortRef) => {
    const mod = m.modules.find((x) => x.id === p.module);
    if (!mod) return p.port;
    const g = groups.find((x) => x.members.includes(p.module));
    if (g) {
      const face = g.jacks.find((j) => j.module === p.module && j.port === p.port);
      return `${g.name} ${face?.label ?? p.port}`;
    }
    const def = MODULE_DEFS[mod.type];
    const idx = m.modules.filter((x) => x.type === mod.type).indexOf(mod) + 1;
    const port = [...def.inputs, ...def.outputs].find((x) => x.id === p.port)?.label ?? p.port;
    return `${def.label} ${idx} ${port}`;
  };

  const addModule = (type: ModuleType) => save({ ...m, modules: [...m.modules, newModule(type)] });
  const removeModule = (id: string) =>
    save({
      ...m,
      modules: m.modules.filter((x) => x.id !== id),
      cables: m.cables.filter((c) => c.from.module !== id && c.to.module !== id),
    });
  const moveItem = (index: number, dir: -1 | 1) => save(moveRackItem(m, index, dir));
  const keepModule = (g: ModGroup) => {
    const data = toSavedModule(m, g.id);
    if (!data) return;
    void writeMyPresets(
      MY_MODULES_SCOPE,
      withMyPreset(myModules, g.name, data, crypto.randomUUID()),
    ).then((where) =>
      (where === "visit" ? toast.error : toast.success)(`"${g.name}" kept in My modules`, {
        description: savedWhere(where),
      }),
    );
  };
  const loadModule = (name: string, raw: unknown) => {
    const data = parseSavedModule(raw);
    if (!data)
      return toast.error(`"${name}" can't be opened — its devices are no longer available.`);
    save(insertSavedModule(m, name, data, freshId));
    return undefined;
  };
  const setParam = (id: string, k: string, v: number | string) =>
    save({
      ...m,
      modules: m.modules.map((x) => (x.id === id ? { ...x, params: { ...x.params, [k]: v } } : x)),
    });
  const connect = (to: PortRef) => {
    if (!pending) return;
    if (pending.module === to.module) return setPending(null);
    if (!m.cables.some((c) => pkey(c.from) === pkey(pending) && pkey(c.to) === pkey(to)))
      save({
        ...m,
        cables: [...m.cables, { id: cableId(), from: pending, to, amount: 0.8, color }],
      });
    setPending(null);
    previewNote(track.id, 48, undefined, false);
  };

  useLayoutEffect(() => {
    const draw = () => {
      const box = boxRef.current;
      const layer = cableRef.current;
      if (!box || !layer) return;
      const r = layer.getBoundingClientRect();
      const origin = canvasPoint(r.left + r.width / 2, r.top + r.height / 2);
      // The rack may be shown shrunk to fit the screen: screen distances → rack distances.
      const shown = canvasRect(layer).width;
      const k = layer.clientWidth && shown ? shown / layer.clientWidth : 1;
      const pos = (p: PortRef) => {
        const el = box.querySelector<HTMLElement>(`[data-jack="${CSS.escape(pkey(p))}"]`);
        if (!el) return null;
        const b = el.getBoundingClientRect();
        const center = canvasPoint(b.left + b.width / 2, b.top + b.height / 2);
        return {
          x: (center.x - origin.x) / k + box.clientWidth / 2,
          y: (center.y - origin.y) / k + box.clientHeight / 2,
        };
      };
      setLines(
        m.cables.flatMap((c) => {
          const a = pos(c.from),
            b = pos(c.to);
          if (!a || !b) return [];
          const sag = Math.min(
            40 + Math.abs(a.x - b.x) * 0.15 + Math.abs(a.y - b.y) * 0.1,
            Math.max(12, box.clientHeight - Math.max(a.y, b.y) - 10),
          );
          return [
            {
              id: c.id,
              color: c.color,
              a,
              b,
              d: `M${a.x},${a.y} C${a.x},${a.y + sag} ${b.x},${b.y + sag} ${b.x},${b.y}`,
            },
          ];
        }),
      );
    };
    draw();
    const ro = new ResizeObserver(draw);
    if (boxRef.current) ro.observe(boxRef.current);
    window.addEventListener("resize", draw);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", draw);
    };
  }, [patch.modular]);

  const jack = (p: PortRef, out: boolean, text: string) => {
    const isPending = !!pending && pkey(pending) === pkey(p);
    return (
      <div key={p.port + (out ? "o" : "i")} className="flex flex-col items-center gap-0.5">
        <Button
          variant="ghost"
          type="button"
          data-jack={pkey(p)}
          aria-label={`${label(p)}${out ? " output — pick to start a cable" : " input — connect cable here"}`}
          aria-pressed={out ? isPending : undefined}
          onClick={() => (out ? setPending(isPending ? null : p) : connect(p))}
          className={`modular-jack ${out ? "is-out" : "is-in"} ${isPending ? "is-pending" : ""} ${!out && pending && pending.module !== p.module ? "is-target" : ""}`}
        />
        <span className="modular-jack-label">{text}</span>
      </div>
    );
  };

  const control = (mod: ModModule, paramId: string, text?: string) => {
    const p = MODULE_DEFS[mod.type].params.find((x) => x.id === paramId);
    if (!p) return null;
    const name = text ?? p.label;
    return p.options ? (
      <div
        key={`${mod.id}|${p.id}`}
        className="flex w-full flex-wrap justify-center gap-0.5"
        role="group"
        aria-label={name}
      >
        {text && <span className="modular-jack-label w-full text-center">{text}</span>}
        {p.options.map((o) => (
          <Button
            variant="ghost"
            key={o}
            type="button"
            aria-pressed={(mod.params[p.id] ?? p.def) === o}
            onClick={() => setParam(mod.id, p.id, o)}
            className={`modular-switch ${(mod.params[p.id] ?? p.def) === o ? "is-on" : ""}`}
          >
            {SHORT[o] ?? o}
          </Button>
        ))}
      </div>
    ) : (
      <Knob
        key={`${mod.id}|${p.id}`}
        shape={mod.type === "env" && isEnvelopeParam(p.id) ? "fader" : "dial"}
        label={name}
        size={42}
        min={p.min ?? 0}
        max={p.max ?? 1}
        step={p.step ?? 0.01}
        unit={p.unit ?? ""}
        value={Number(mod.params[p.id] ?? p.def)}
        onChange={(v) => setParam(mod.id, p.id, v)}
      />
    );
  };

  /** A module you made: one panel over its inner devices, showing only the chosen knobs and jacks. */
  const renderGroup = (g: ModGroup, members: ModModule[], index: number) => {
    const find = (id: string) => members.find((x) => x.id === id);
    const isOption = (k: { module: string; param: string }) => {
      const mod = find(k.module);
      return !!mod && !!MODULE_DEFS[mod.type].params.find((p) => p.id === k.param)?.options;
    };
    const isOut = (j: { module: string; port: string }) => {
      const mod = find(j.module);
      return !!mod && MODULE_DEFS[mod.type].outputs.some((o) => o.id === j.port);
    };
    const dials = g.knobs.filter((k) => !isOption(k));
    const wide = dials.length > 4 || g.jacks.length > 6;
    return (
      <div
        key={g.id}
        className="modular-module"
        data-module-type="custom"
        data-module-width={wide ? 2 : 1}
        style={{ "--module-hue": g.hue } as CSSProperties}
        aria-label={`${g.name} — module you made`}
        role="group"
      >
        <div className="modular-module-header flex w-full items-center justify-between gap-1">
          <Button
            variant="ghost"
            type="button"
            aria-label={`Move ${g.name} left`}
            disabled={index === 0}
            onClick={() => moveItem(index, -1)}
            className="modular-screw"
          >
            <ChevronLeft className="size-3" />
          </Button>
          <h4 className="min-w-0 break-words text-center">{g.name}</h4>
          <Button
            variant="ghost"
            type="button"
            aria-label={`Move ${g.name} right`}
            disabled={index === items.length - 1}
            onClick={() => moveItem(index, 1)}
            className="modular-screw"
          >
            <ChevronRight className="size-3" />
          </Button>
        </div>
        <div className="modular-model-plate">
          MY MODULE • {members.length} {members.length === 1 ? "DEVICE" : "DEVICES"} INSIDE
        </div>
        {g.knobs.filter(isOption).map((k) => {
          const mod = find(k.module);
          return mod ? control(mod, k.param, k.label) : null;
        })}
        <div className="modular-knob-bank flex flex-wrap justify-center gap-1">
          {dials.map((k) => {
            const mod = find(k.module);
            return mod ? control(mod, k.param, k.label) : null;
          })}
        </div>
        <div className="modular-jacks">
          {g.jacks
            .filter((j) => !isOut(j))
            .map((j) => jack({ module: j.module, port: j.port }, false, j.label))}
          {g.jacks
            .filter(isOut)
            .map((j) => jack({ module: j.module, port: j.port }, true, j.label))}
        </div>
        <div className="modular-device-actions">
          <Button
            variant="ghost"
            type="button"
            title="Edit name, colour, knobs and jacks"
            aria-label={`Edit ${g.name}`}
            onClick={() => setMaker({ editing: g })}
            className="modular-screw"
          >
            <Pencil className="size-3" />
          </Button>
          <Button
            variant="ghost"
            type="button"
            title="Keep in My modules to use again later"
            aria-label={`Save ${g.name} to My modules`}
            onClick={() => keepModule(g)}
            className="modular-screw"
          >
            <Save className="size-3" />
          </Button>
          <Button
            variant="ghost"
            type="button"
            title="Open up: show the devices inside again so you can rewire them"
            aria-label={`Open up ${g.name}`}
            onClick={() => save(unpackGroup(m, g.id))}
            className="modular-screw"
          >
            <PackageOpen className="size-3" />
          </Button>
          <Button
            variant="ghost"
            type="button"
            title={`Remove ${g.name}`}
            aria-label={`Remove ${g.name} from rack`}
            onClick={() => save(removeGroup(m, g.id))}
            className="modular-screw"
          >
            <Trash2 className="size-3" />
          </Button>
        </div>
      </div>
    );
  };

  const renderDevice = (mod: ModModule, index: number) => {
    const def = MODULE_DEFS[mod.type];
    const num = m.modules.filter((x) => x.type === mod.type).indexOf(mod) + 1;
    return (
      <div
        key={mod.id}
        className="modular-module"
        data-module-type={mod.type}
        data-module-width={def.hp}
      >
        <div className="modular-module-header flex w-full items-center justify-between gap-1">
          <Button
            variant="ghost"
            type="button"
            aria-label={`Move ${def.label} ${num} left`}
            disabled={index === 0}
            onClick={() => moveItem(index, -1)}
            className="modular-screw"
          >
            <ChevronLeft className="size-3" />
          </Button>
          <h4>
            {def.label} {num}
          </h4>
          <Button
            variant="ghost"
            type="button"
            aria-label={`Move ${def.label} ${num} right`}
            disabled={index === items.length - 1}
            onClick={() => moveItem(index, 1)}
            className="modular-screw"
          >
            <ChevronRight className="size-3" />
          </Button>
        </div>
        {DEVICE_SERIES[mod.type] && (
          <div className="modular-model-plate">{DEVICE_SERIES[mod.type]}</div>
        )}
        {MODULAR_SCOPE_TYPES.includes(mod.type) && (
          <ModularScope trackId={track.id} moduleId={mod.id} label={`${def.label} ${num}`} />
        )}
        {(mod.type === "phaser" || mod.type === "stereo") && (
          <output className="modular-rate-window" aria-label={`${def.label} rate`}>
            {Number(mod.params["rate"] ?? 0).toFixed(2)} <small>Hz</small>
          </output>
        )}
        {def.params.map((p) =>
          p.options ? (
            <div
              key={p.id}
              className="flex flex-wrap justify-center gap-0.5"
              role="group"
              aria-label={p.label}
            >
              {p.options.map((o) => (
                <Button
                  variant="ghost"
                  key={o}
                  type="button"
                  aria-pressed={(mod.params[p.id] ?? p.def) === o}
                  onClick={() => setParam(mod.id, p.id, o)}
                  className={`modular-switch ${(mod.params[p.id] ?? p.def) === o ? "is-on" : ""}`}
                >
                  {SHORT[o] ?? o}
                </Button>
              ))}
            </div>
          ) : null,
        )}
        <div className="modular-knob-bank flex flex-wrap justify-center gap-1">
          {def.params
            .filter((p) => !p.options)
            .map((p) => (
              <Knob
                key={p.id}
                shape={mod.type === "env" && isEnvelopeParam(p.id) ? "fader" : "dial"}
                label={p.label}
                size={42}
                min={p.min ?? 0}
                max={p.max ?? 1}
                step={p.step ?? 0.01}
                unit={p.unit ?? ""}
                value={Number(mod.params[p.id] ?? p.def)}
                onChange={(v) => setParam(mod.id, p.id, v)}
              />
            ))}
        </div>
        <div className="modular-jacks">
          {def.inputs.map((i) => jack({ module: mod.id, port: i.id }, false, i.label))}
          {def.outputs.map((o) => jack({ module: mod.id, port: o.id }, true, o.label))}
        </div>
        <div className="modular-device-actions">
          <Button
            variant="ghost"
            type="button"
            title={`Reset ${def.label} controls`}
            aria-label={`Reset ${def.label} ${num} controls`}
            onClick={() =>
              save({
                ...m,
                modules: m.modules.map((x) =>
                  x.id === mod.id
                    ? { ...x, params: Object.fromEntries(def.params.map((p) => [p.id, p.def])) }
                    : x,
                ),
              })
            }
            className="modular-screw"
          >
            <RotateCcw className="size-3" />
          </Button>
          <Button
            variant="ghost"
            type="button"
            title={`Remove ${def.label}`}
            aria-label={`Remove ${def.label} ${num} from rack`}
            onClick={() => removeModule(mod.id)}
            className="modular-screw"
          >
            <Trash2 className="size-3" />
          </Button>
        </div>
      </div>
    );
  };

  return (
    <div className="modular-workstation space-y-2">
      {fit ? null : (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Add devices to the rack">
          <span className="label-xs mr-1">ADD DEVICE</span>
          {(Object.keys(MODULE_DEFS) as ModuleType[]).map((t) => (
            <Button
              variant="ghost"
              key={t}
              type="button"
              onClick={() => addModule(t)}
              className="modular-add"
            >
              <Plus className="size-3" />
              {MODULE_DEFS[t].label}
            </Button>
          ))}
        </div>
      )}
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="radiogroup"
        aria-label="Cable colour"
      >
        {fit && (
          <Popover>
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" className="modular-add mr-2">
                <Plus className="size-3" /> ADD DEVICE
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="start"
              className="flex w-[min(92vw,640px)] flex-wrap gap-1.5"
              aria-label="Add devices to the rack"
            >
              {(Object.keys(MODULE_DEFS) as ModuleType[]).map((t) => (
                <Button
                  variant="ghost"
                  key={t}
                  type="button"
                  onClick={() => addModule(t)}
                  className="modular-add"
                >
                  <Plus className="size-3" />
                  {MODULE_DEFS[t].label}
                </Button>
              ))}
            </PopoverContent>
          </Popover>
        )}
        <Button
          type="button"
          variant="outline"
          className="modular-add"
          aria-label="Add Mod LFO"
          onClick={() => addModule("lfo")}
        >
          <Plus className="size-3" /> MOD LFO
        </Button>
        <span className="label-xs mr-1">CABLE COLOUR</span>
        {CABLE_COLORS.map((c) => (
          <Button
            variant="ghost"
            key={c}
            type="button"
            role="radio"
            aria-checked={color === c}
            aria-label={`${c} cable`}
            onClick={() => setColor(c)}
            className={`modular-swatch cable-${c} ${color === c ? "is-on" : ""}`}
          />
        ))}
        <span className="ml-2 font-mono text-[11px] text-muted-foreground">
          {pending
            ? `Cable from ${label(pending)} — tap a glowing input.`
            : "Tap an output jack (ringed), then an input jack."}
        </span>
        {pending && (
          <Button
            variant="ghost"
            type="button"
            className="modular-add"
            onClick={() => setPending(null)}
          >
            CANCEL
          </Button>
        )}
        <span className="ml-auto flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            className="modular-add"
            title="Turn rack devices into one module of your own"
            onClick={() => setMaker({ editing: null })}
          >
            <Wrench className="size-3" /> MAKE MODULE
          </Button>
          <Popover onOpenChange={() => setArmed(null)}>
            <PopoverTrigger asChild>
              <Button type="button" variant="ghost" className="modular-add">
                <Plus className="size-3" /> MY MODULES ({myModules.length})
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              className="w-[min(92vw,320px)] space-y-1.5 p-2"
              aria-label="My modules"
            >
              {myModules.length === 0 ? (
                <p className="p-1 text-sm text-muted-foreground">
                  Nothing kept yet. Make a module, then press its save button to keep it here.
                </p>
              ) : (
                <ul className="max-h-64 space-y-1 overflow-y-auto">
                  {myModules.map((p) => (
                    <li
                      key={p.id}
                      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1"
                    >
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 min-w-0 justify-start gap-2"
                        aria-label={`Add ${p.name} to the rack`}
                        onClick={() => loadModule(p.name, p.data)}
                      >
                        <Plus className="size-4 shrink-0" />
                        <span className="truncate">{p.name}</span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className={`size-11 ${armed === p.id ? "bg-destructive text-destructive-foreground" : ""}`}
                        title={armed === p.id ? "Tap again to delete" : "Delete from My modules"}
                        aria-label={
                          armed === p.id
                            ? `Tap again to delete ${p.name}`
                            : `Delete ${p.name} from My modules`
                        }
                        onClick={() => {
                          if (armed !== p.id) return setArmed(p.id);
                          setArmed(null);
                          void writeMyPresets(
                            MY_MODULES_SCOPE,
                            myModules.filter((x) => x.id !== p.id),
                          );
                          toast.success(`Deleted "${p.name}" from My modules`);
                          return undefined;
                        }}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </PopoverContent>
          </Popover>
        </span>
      </div>
      {maker && (
        <ModuleMaker
          patch={m}
          editing={maker.editing}
          onClose={() => setMaker(null)}
          onApply={(g) => {
            save(packGroup(m, g));
            setMaker(null);
          }}
        />
      )}

      <div
        className={
          fit
            ? "grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(14rem,18rem)] items-stretch gap-2"
            : "space-y-2"
        }
      >
        <div ref={boxRef} className="modular-case relative" aria-label="Modular Tech Synth case">
          <div className="modular-rail" aria-hidden />
          {m.modules.length === 0 ? (
            <div className="grid min-h-48 place-items-center p-6 text-center font-mono text-xs text-muted-foreground">
              EMPTY RACK — add devices above (start with VCO, VCA, ENVELOPE and OUTPUT), then patch
              them with cables.
            </div>
          ) : (
            <div className="modular-module-grid">
              {items.map((it, i) =>
                it.kind === "group"
                  ? renderGroup(it.group, it.members, i)
                  : renderDevice(it.mod, i),
              )}
            </div>
          )}
          <div className="modular-rail" aria-hidden />
          <svg
            ref={cableRef}
            className="modular-cable-layer pointer-events-none absolute inset-0 size-full overflow-visible"
            aria-hidden
          >
            {lines.map((l) => (
              <g key={l.id}>
                <path d={l.d} className="modular-cable-shadow" />
                <path d={l.d} className={`modular-cable cable-${l.color}`} />
                <path d={l.d} className="modular-cable-sheen" />
                {[l.a, l.b].map((p, i) => (
                  <g key={i} className={`cable-${l.color}`}>
                    <circle cx={p.x} cy={p.y + 6} r="5" className="modular-plug-boot" />
                    <circle cx={p.x} cy={p.y} r="6" className="modular-plug" />
                  </g>
                ))}
              </g>
            ))}
          </svg>
        </div>

        <div
          className={fit ? "modular-cable-list min-w-0 space-y-1" : "min-w-0 space-y-1"}
          aria-label="Patch cables"
        >
          <div className="flex items-center gap-2">
            <h4 className="label-xs">CABLES ({cables.length})</h4>
            {cables.length > 0 && (
              <Button
                variant="ghost"
                type="button"
                className="modular-add ml-auto"
                onClick={() => save({ ...m, cables: m.cables.filter((c) => hidden.has(c.id)) })}
              >
                UNPLUG ALL
              </Button>
            )}
          </div>
          {cables.length === 0 && hidden.size > 0 && (
            <p className="text-[11px] text-muted-foreground">
              No cables between modules. Cables inside the modules you made stay connected.
            </p>
          )}
          {m.cables.length === 0 && (
            <p className="text-[11px] text-muted-foreground">
              No cables — nothing reaches an OUTPUT, so the synth is silent.
            </p>
          )}
          {cables.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
              <span className={`modular-swatch small cable-${c.color}`} aria-hidden />
              <span className={fit ? "min-w-0 basis-full" : "min-w-48"}>
                {label(c.from)} → {label(c.to)}
              </span>
              <select
                aria-label="Cable colour"
                value={c.color}
                onChange={(e) =>
                  save({
                    ...m,
                    cables: m.cables.map((x) =>
                      x.id === c.id ? { ...x, color: e.target.value as CableColor } : x,
                    ),
                  })
                }
                className="rounded-[3px] border border-border bg-surface px-1 py-0.5"
              >
                {CABLE_COLORS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <input
                type="range"
                aria-label={`Cable amount ${label(c.from)} to ${label(c.to)}`}
                min={-1}
                max={2}
                step={0.01}
                value={c.amount}
                onChange={(e) =>
                  save({
                    ...m,
                    cables: m.cables.map((x) =>
                      x.id === c.id ? { ...x, amount: Number(e.target.value) } : x,
                    ),
                  })
                }
                className={`${fit ? "min-w-0 flex-1" : "w-28"} accent-primary`}
              />
              <span className="w-10 tabular-nums">{c.amount.toFixed(2)}</span>
              <Button
                variant="ghost"
                type="button"
                aria-label={`Unplug ${label(c.from)} to ${label(c.to)}`}
                onClick={() => save({ ...m, cables: m.cables.filter((x) => x.id !== c.id) })}
                className="rounded-[3px] border border-border p-0.5 hover:border-destructive"
              >
                <X className="size-3" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
