import { useMemo, useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  MODULE_DEFS,
  groupId,
  type ModGroup,
  type ModModule,
  type ModularPatch,
} from "@/lib/synclab/modular";
import {
  FACE_LABEL_MAX,
  MODULE_HUES,
  MODULE_NAME_MAX,
  defaultFace,
  rackGroups,
} from "@/lib/synclab/modular-groups";

const key = (a: string, b: string) => `${a}|${b}`;
type Face = Record<string, { on: boolean; label: string }>;

/**
 * Module Maker: pick rack devices to go inside, name and colour the panel, then choose which
 * knobs and jacks show on the front. `editing` re-opens a module you already made.
 */
export function ModuleMaker({
  patch,
  editing,
  onApply,
  onClose,
}: {
  patch: ModularPatch;
  editing: ModGroup | null;
  onApply: (group: ModGroup) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(editing?.name ?? "");
  const [hue, setHue] = useState<number>(editing?.hue ?? MODULE_HUES[4]);
  const [picked, setPicked] = useState<string[]>(editing?.members ?? []);
  const [knobs, setKnobs] = useState<Face>(() =>
    Object.fromEntries(
      (editing?.knobs ?? []).map((k) => [key(k.module, k.param), { on: true, label: k.label }]),
    ),
  );
  const [jacks, setJacks] = useState<Face>(() =>
    Object.fromEntries(
      (editing?.jacks ?? []).map((j) => [key(j.module, j.port), { on: true, label: j.label }]),
    ),
  );

  // Devices already inside another made module can't be used twice.
  const free = useMemo(() => {
    const taken = new Set(
      rackGroups(patch)
        .filter((g) => g.id !== editing?.id)
        .flatMap((g) => g.members),
    );
    return patch.modules.filter((x) => !taken.has(x.id));
  }, [patch, editing]);
  const title = (mod: ModModule) =>
    `${MODULE_DEFS[mod.type].label} ${patch.modules.filter((x) => x.type === mod.type).indexOf(mod) + 1}`;
  const inside = free.filter((x) => picked.includes(x.id));
  const suggested = useMemo(() => {
    const face = defaultFace(patch, picked);
    return new Set(face.jacks.map((j) => key(j.module, j.port)));
  }, [patch, picked]);
  // A device already in the module keeps exactly what you chose; a newly ticked one starts with
  // every knob and its unwired jacks on the front.
  const wasIn = (id: string) => !!editing?.members.includes(id);
  const knobState = (mod: ModModule, id: string, label: string) =>
    knobs[key(mod.id, id)] ?? { on: !wasIn(mod.id), label };
  const jackState = (mod: ModModule, id: string, label: string) =>
    jacks[key(mod.id, id)] ?? { on: !wasIn(mod.id) && suggested.has(key(mod.id, id)), label };

  const apply = () => {
    const clean = name.trim();
    if (!clean || inside.length === 0) return;
    const group: ModGroup = {
      id: editing?.id ?? groupId(),
      name: clean.slice(0, MODULE_NAME_MAX),
      hue,
      members: inside.map((x) => x.id),
      knobs: inside.flatMap((mod) =>
        MODULE_DEFS[mod.type].params.flatMap((p) => {
          const s = knobState(mod, p.id, p.label);
          return s.on
            ? [
                {
                  module: mod.id,
                  param: p.id,
                  label: (s.label.trim() || p.label).slice(0, FACE_LABEL_MAX),
                },
              ]
            : [];
        }),
      ),
      jacks: inside.flatMap((mod) =>
        [...MODULE_DEFS[mod.type].inputs, ...MODULE_DEFS[mod.type].outputs].flatMap((p) => {
          const s = jackState(mod, p.id, p.label);
          return s.on
            ? [
                {
                  module: mod.id,
                  port: p.id,
                  label: (s.label.trim() || p.label).slice(0, FACE_LABEL_MAX),
                },
              ]
            : [];
        }),
      ),
    };
    onApply(group);
  };

  const row = (
    id: string,
    what: string,
    tag: string,
    state: { on: boolean; label: string },
    set: (next: { on: boolean; label: string }) => void,
  ) => (
    <div key={id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
      <input
        type="checkbox"
        className="size-5 accent-primary"
        aria-label={`Show ${what} on the front`}
        checked={state.on}
        onChange={(e) => set({ ...state, on: e.target.checked })}
      />
      <input
        className="min-h-9 w-full min-w-0 rounded-md border border-border bg-background px-2 font-mono text-xs text-foreground disabled:opacity-40"
        aria-label={`Front label for ${what}`}
        maxLength={FACE_LABEL_MAX}
        disabled={!state.on}
        value={state.label}
        onChange={(e) => set({ ...state, label: e.target.value.toUpperCase() })}
        onKeyDown={(e) => e.stopPropagation()}
      />
      <span className="font-mono text-[10px] text-muted-foreground">{tag}</span>
    </div>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[min(90dvh,720px)] w-[min(96vw,640px)] max-w-none flex-col gap-3 overflow-hidden">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit your module" : "Make your own module"}</DialogTitle>
          <DialogDescription>
            Build it on the rack first: add devices and cable them together. Then choose them here
            and they become one module with your name, your colour and only the knobs and jacks you
            want on the front.
          </DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <label className="space-y-1 text-sm font-semibold text-foreground">
              Name
              <input
                autoFocus
                className="min-h-11 w-full rounded-md border border-border bg-background px-3 text-sm font-normal text-foreground"
                placeholder="e.g. GROWL BOX"
                maxLength={MODULE_NAME_MAX}
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
              />
            </label>
            <div className="space-y-1 text-sm font-semibold text-foreground">
              Colour
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Module colour">
                {MODULE_HUES.map((h) => (
                  <button
                    key={h}
                    type="button"
                    role="radio"
                    aria-checked={hue === h}
                    aria-label={`Colour ${MODULE_HUES.indexOf(h) + 1}`}
                    onClick={() => setHue(h)}
                    className={`module-hue-swatch ${hue === h ? "is-on" : ""}`}
                    style={{ "--module-hue": h } as CSSProperties}
                  />
                ))}
              </div>
            </div>
          </div>

          <section className="space-y-2" aria-label="Devices inside">
            <h3 className="label-xs">1 · DEVICES INSIDE</h3>
            {free.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                There are no loose devices on the rack. Close this, add devices with ADD DEVICE,
                cable them together, then come back.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {free.map((mod) => {
                  const on = picked.includes(mod.id);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setPicked(on ? picked.filter((id) => id !== mod.id) : [...picked, mod.id])
                      }
                      className={`min-h-11 rounded-md border px-3 font-mono text-xs font-bold ${on ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
                    >
                      {title(mod)}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {inside.length > 0 && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <section className="space-y-2" aria-label="Knobs on the front">
                <h3 className="label-xs">2 · KNOBS & SWITCHES ON THE FRONT</h3>
                {inside.map((mod) => (
                  <div key={mod.id} className="space-y-1">
                    <p className="font-mono text-[11px] font-bold text-foreground">{title(mod)}</p>
                    {MODULE_DEFS[mod.type].params.map((p) =>
                      row(
                        key(mod.id, p.id),
                        `${title(mod)} ${p.label}`,
                        p.options ? "SWITCH" : "KNOB",
                        knobState(mod, p.id, p.label),
                        (next) => setKnobs({ ...knobs, [key(mod.id, p.id)]: next }),
                      ),
                    )}
                  </div>
                ))}
              </section>
              <section className="space-y-2" aria-label="Jacks on the front">
                <h3 className="label-xs">3 · JACKS ON THE FRONT</h3>
                {inside.map((mod) => (
                  <div key={mod.id} className="space-y-1">
                    <p className="font-mono text-[11px] font-bold text-foreground">{title(mod)}</p>
                    {MODULE_DEFS[mod.type].inputs.map((p) =>
                      row(
                        key(mod.id, p.id),
                        `${title(mod)} ${p.label} input`,
                        "IN",
                        jackState(mod, p.id, p.label),
                        (next) => setJacks({ ...jacks, [key(mod.id, p.id)]: next }),
                      ),
                    )}
                    {MODULE_DEFS[mod.type].outputs.map((p) =>
                      row(
                        key(mod.id, p.id),
                        `${title(mod)} ${p.label} output`,
                        "OUT",
                        jackState(mod, p.id, p.label),
                        (next) => setJacks({ ...jacks, [key(mod.id, p.id)]: next }),
                      ),
                    )}
                  </div>
                ))}
                <p className="text-xs text-muted-foreground">
                  Jacks already cabled inside start unticked. A cable from outside to a jack you
                  leave off the front is unplugged.
                </p>
              </section>
            </div>
          )}
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" className="min-h-11" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="button"
            className="min-h-11"
            disabled={!name.trim() || inside.length === 0}
            onClick={apply}
          >
            {editing ? "Update module" : "Make module"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
