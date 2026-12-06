import {
  CABLE_COLORS,
  MODULE_DEFS,
  type GroupJack,
  type GroupKnob,
  type ModCable,
  type ModGroup,
  type ModModule,
  type ModularPatch,
  type ModuleType,
} from "./modular";

/**
 * User-made modules for Modular Tech. A module you make is a front panel (name, colour, chosen
 * knobs and jacks) over real rack devices that stay in the patch with their cables, so it sounds
 * exactly like the devices it was made from — live, in exports and in old projects alike.
 */

export const MODULE_HUES = [25, 60, 95, 145, 190, 235, 285, 335] as const;
export const MY_MODULES_SCOPE = "modular-modules";
export const MODULE_NAME_MAX = 18;
export const FACE_LABEL_MAX = 10;
const MAX_INNER = 24;

/** A module kept in "My modules": its devices, the cables between them and its front panel. */
export interface SavedModule {
  v: 1;
  hue: number;
  modules: ModModule[];
  cables: ModCable[];
  knobs: GroupKnob[];
  jacks: GroupJack[];
}

export type RackItem =
  { kind: "device"; mod: ModModule } | { kind: "group"; group: ModGroup; members: ModModule[] };

const hasParam = (type: ModuleType, id: string) =>
  MODULE_DEFS[type].params.some((p) => p.id === id);
const hasPort = (type: ModuleType, id: string) =>
  MODULE_DEFS[type].inputs.some((p) => p.id === id) ||
  MODULE_DEFS[type].outputs.some((p) => p.id === id);
const isOut = (type: ModuleType, id: string) => MODULE_DEFS[type].outputs.some((p) => p.id === id);
const faceLabel = (s: unknown, fallback: string) =>
  (typeof s === "string" && s.trim() ? s.trim() : fallback).slice(0, FACE_LABEL_MAX);
const cleanName = (s: unknown) =>
  (typeof s === "string" && s.trim() ? s.trim() : "MY MODULE").slice(0, MODULE_NAME_MAX);
const cleanHue = (h: unknown) =>
  typeof h === "number" && Number.isFinite(h) ? ((h % 360) + 360) % 360 : MODULE_HUES[0];

/** The patch's modules you made, minus anything pointing at devices that are no longer there. */
export function rackGroups(m: ModularPatch): ModGroup[] {
  if (!Array.isArray(m.groups) || m.groups.length === 0) return [];
  const byId = new Map(m.modules.map((x) => [x.id, x]));
  const taken = new Set<string>();
  const out: ModGroup[] = [];
  for (const g of m.groups) {
    if (!g || typeof g.id !== "string" || !Array.isArray(g.members)) continue;
    const members = g.members.filter((id) => byId.has(id) && !taken.has(id));
    if (members.length === 0) continue;
    members.forEach((id) => taken.add(id));
    const inside = new Set(members);
    const typeOf = (id: string) => byId.get(id)!.type;
    out.push({
      id: g.id,
      name: cleanName(g.name),
      hue: cleanHue(g.hue),
      members,
      knobs: (Array.isArray(g.knobs) ? g.knobs : []).filter(
        (k) => k && inside.has(k.module) && hasParam(typeOf(k.module), k.param),
      ),
      jacks: (Array.isArray(g.jacks) ? g.jacks : []).filter(
        (j) => j && inside.has(j.module) && hasPort(typeOf(j.module), j.port),
      ),
    });
  }
  return out;
}

/** What the rack shows left to right: loose devices, and each module you made as one unit. */
export function rackItems(m: ModularPatch): RackItem[] {
  const groups = rackGroups(m);
  const groupOf = new Map<string, ModGroup>();
  groups.forEach((g) => g.members.forEach((id) => groupOf.set(id, g)));
  const shown = new Set<string>();
  const items: RackItem[] = [];
  for (const mod of m.modules) {
    const g = groupOf.get(mod.id);
    if (!g) {
      items.push({ kind: "device", mod });
    } else if (!shown.has(g.id)) {
      shown.add(g.id);
      items.push({
        kind: "group",
        group: g,
        members: m.modules.filter((x) => groupOf.get(x.id) === g),
      });
    }
  }
  return items;
}

const flatten = (items: RackItem[]) =>
  items.flatMap((it) => (it.kind === "device" ? [it.mod] : it.members));

/** Cables that run between two devices of the same made module (hidden behind its panel). */
export function innerCableIds(m: ModularPatch): Set<string> {
  const groupOf = new Map<string, string>();
  rackGroups(m).forEach((g) => g.members.forEach((id) => groupOf.set(id, g.id)));
  const ids = new Set<string>();
  for (const c of m.cables) {
    const a = groupOf.get(c.from.module);
    if (a && a === groupOf.get(c.to.module)) ids.add(c.id);
  }
  return ids;
}

/**
 * Packs devices behind one front panel (or re-packs an existing module with the same id).
 * Cables from outside to a jack that is not on the front are unplugged — you could not see them.
 */
export function packGroup(m: ModularPatch, group: ModGroup): ModularPatch {
  const ids = new Set(m.modules.map((x) => x.id));
  const members = [...new Set(group.members)].filter((id) => ids.has(id));
  if (members.length === 0) return m;
  const inside = new Set(members);
  const next: ModGroup = { ...group, members };
  const existing = rackGroups(m);
  const kept = existing.flatMap((g) => {
    if (g.id === group.id) return [next];
    const rest = g.members.filter((id) => !inside.has(id));
    return rest.length ? [{ ...g, members: rest }] : [];
  });
  const groups = existing.some((g) => g.id === group.id) ? kept : [...kept, next];
  const first = m.modules.findIndex((x) => inside.has(x.id));
  const before = m.modules.slice(0, first).filter((x) => !inside.has(x.id));
  const after = m.modules.slice(first).filter((x) => !inside.has(x.id));
  const modules = [...before, ...m.modules.filter((x) => inside.has(x.id)), ...after];
  const front = new Set(group.jacks.map((j) => `${j.module}|${j.port}`));
  const cables = m.cables.filter((c) => {
    const a = inside.has(c.from.module),
      b = inside.has(c.to.module);
    if (a === b) return true;
    const end = a ? c.from : c.to;
    return front.has(`${end.module}|${end.port}`);
  });
  return { ...m, modules, cables, groups: rackGroups({ ...m, modules, cables, groups }) };
}

/** Takes the front panel off: the devices and every cable stay, shown as separate devices again. */
export const unpackGroup = (m: ModularPatch, id: string): ModularPatch => ({
  ...m,
  groups: rackGroups(m).filter((g) => g.id !== id),
});

/** Removes a made module with everything inside it. */
export function removeGroup(m: ModularPatch, id: string): ModularPatch {
  const g = rackGroups(m).find((x) => x.id === id);
  if (!g) return m;
  const inside = new Set(g.members);
  return {
    ...m,
    modules: m.modules.filter((x) => !inside.has(x.id)),
    cables: m.cables.filter((c) => !inside.has(c.from.module) && !inside.has(c.to.module)),
    groups: rackGroups(m).filter((x) => x.id !== id),
  };
}

/** Moves a device or a whole made module one place along the rack. */
export function moveRackItem(m: ModularPatch, index: number, dir: -1 | 1): ModularPatch {
  const items = rackItems(m);
  const a = items[index],
    b = items[index + dir];
  if (!a || !b) return m;
  items[index] = b;
  items[index + dir] = a;
  return { ...m, modules: flatten(items) };
}

/** The starting front panel for a set of devices: every knob, and every jack not wired inside. */
export function defaultFace(
  m: ModularPatch,
  memberIds: readonly string[],
): { knobs: GroupKnob[]; jacks: GroupJack[] } {
  const inside = new Set(memberIds);
  const wired = new Set<string>();
  for (const c of m.cables) {
    if (inside.has(c.from.module) && inside.has(c.to.module)) {
      wired.add(`${c.from.module}|${c.from.port}`);
      wired.add(`${c.to.module}|${c.to.port}`);
    }
  }
  const knobs: GroupKnob[] = [],
    jacks: GroupJack[] = [];
  for (const mod of m.modules) {
    if (!inside.has(mod.id)) continue;
    const def = MODULE_DEFS[mod.type];
    for (const p of def.params) knobs.push({ module: mod.id, param: p.id, label: p.label });
    for (const p of [...def.inputs, ...def.outputs]) {
      if (!wired.has(`${mod.id}|${p.id}`))
        jacks.push({ module: mod.id, port: p.id, label: p.label });
    }
  }
  return { knobs, jacks };
}

/** Copies a made module out of the rack so it can be kept in "My modules". */
export function toSavedModule(m: ModularPatch, id: string): SavedModule | null {
  const g = rackGroups(m).find((x) => x.id === id);
  if (!g) return null;
  const inside = new Set(g.members);
  return {
    v: 1,
    hue: g.hue,
    modules: m.modules
      .filter((x) => inside.has(x.id))
      .map((x) => ({ id: x.id, type: x.type, params: { ...x.params } })),
    cables: m.cables
      .filter((c) => inside.has(c.from.module) && inside.has(c.to.module))
      .map((c) => ({ ...c, from: { ...c.from }, to: { ...c.to } })),
    knobs: g.knobs.map((k) => ({ ...k })),
    jacks: g.jacks.map((j) => ({ ...j })),
  };
}

/** Checks a module read from storage; anything that doesn't fit today's devices is dropped. */
export function parseSavedModule(raw: unknown): SavedModule | null {
  const x = raw as Partial<SavedModule> | null;
  if (!x || typeof x !== "object" || !Array.isArray(x.modules)) return null;
  const modules: ModModule[] = [];
  for (const item of x.modules.slice(0, MAX_INNER)) {
    const mod = item as Partial<ModModule> | null;
    if (!mod || typeof mod.id !== "string" || typeof mod.type !== "string") continue;
    if (!Object.hasOwn(MODULE_DEFS, mod.type) || modules.some((y) => y.id === mod.id)) continue;
    const params: ModModule["params"] = {};
    for (const [k, v] of Object.entries(mod.params ?? {})) {
      if ((typeof v === "number" && Number.isFinite(v)) || typeof v === "string") params[k] = v;
    }
    modules.push({ id: mod.id, type: mod.type, params });
  }
  if (modules.length === 0) return null;
  const typeOf = new Map(modules.map((y) => [y.id, y.type]));
  const cables: ModCable[] = [];
  for (const item of Array.isArray(x.cables) ? x.cables : []) {
    const c = item as Partial<ModCable> | null;
    const from = c?.from,
      to = c?.to;
    if (!c || !from || !to || typeof c.id !== "string") continue;
    const ft = typeOf.get(from.module),
      tt = typeOf.get(to.module);
    if (!ft || !tt || !isOut(ft, from.port) || !hasPort(tt, to.port) || isOut(tt, to.port))
      continue;
    cables.push({
      id: c.id,
      from: { module: from.module, port: from.port },
      to: { module: to.module, port: to.port },
      amount: typeof c.amount === "number" && Number.isFinite(c.amount) ? c.amount : 0.8,
      color: CABLE_COLORS.includes(c.color as never) ? c.color! : "red",
    });
  }
  const knobs: GroupKnob[] = [];
  for (const k of Array.isArray(x.knobs) ? x.knobs : []) {
    const t = k && typeOf.get(k.module);
    if (t && hasParam(t, k.param))
      knobs.push({ module: k.module, param: k.param, label: faceLabel(k.label, k.param) });
  }
  const jacks: GroupJack[] = [];
  for (const j of Array.isArray(x.jacks) ? x.jacks : []) {
    const t = j && typeOf.get(j.module);
    if (t && hasPort(t, j.port))
      jacks.push({ module: j.module, port: j.port, label: faceLabel(j.label, j.port) });
  }
  return { v: 1, hue: cleanHue(x.hue), modules, cables, knobs, jacks };
}

/** Adds a kept module to the rack as fresh devices (new ids), so it can be added many times. */
export function insertSavedModule(
  m: ModularPatch,
  name: string,
  saved: SavedModule,
  newId: (kind: string) => string,
): ModularPatch {
  const ids = new Map(saved.modules.map((x) => [x.id, newId(x.type)]));
  const re = (id: string) => ids.get(id)!;
  const modules = saved.modules.map((x) => ({ ...x, id: re(x.id), params: { ...x.params } }));
  const cables = saved.cables.map((c) => ({
    ...c,
    id: newId("cab"),
    from: { module: re(c.from.module), port: c.from.port },
    to: { module: re(c.to.module), port: c.to.port },
  }));
  const group: ModGroup = {
    id: newId("grp"),
    name: cleanName(name),
    hue: saved.hue,
    members: modules.map((x) => x.id),
    knobs: saved.knobs.map((k) => ({ ...k, module: re(k.module) })),
    jacks: saved.jacks.map((j) => ({ ...j, module: re(j.module) })),
  };
  return {
    ...m,
    modules: [...m.modules, ...modules],
    cables: [...m.cables, ...cables],
    groups: [...rackGroups(m), group],
  };
}

export const isOutputJack = (m: ModularPatch, j: { module: string; port: string }) => {
  const mod = m.modules.find((x) => x.id === j.module);
  return !!mod && isOut(mod.type, j.port);
};
