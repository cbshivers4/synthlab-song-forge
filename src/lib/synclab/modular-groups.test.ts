import { describe, expect, it } from "vitest";
import { newModule, type ModGroup, type ModularPatch } from "./modular";
import {
  defaultFace,
  innerCableIds,
  insertSavedModule,
  moveRackItem,
  packGroup,
  parseSavedModule,
  rackItems,
  removeGroup,
  toSavedModule,
  unpackGroup,
} from "./modular-groups";

const mod = (id: string, type: Parameters<typeof newModule>[0]) => ({ ...newModule(type), id });
const rack = (): ModularPatch => ({
  version: 2,
  modules: [
    mod("lfo", "lfo"),
    mod("vco", "vco"),
    mod("env", "env"),
    mod("vcf", "vcf"),
    mod("out", "output"),
  ],
  cables: [
    {
      id: "a",
      from: { module: "vco", port: "out" },
      to: { module: "vcf", port: "in" },
      amount: 1,
      color: "red",
    },
    {
      id: "b",
      from: { module: "vcf", port: "out" },
      to: { module: "out", port: "in" },
      amount: 1,
      color: "red",
    },
    {
      id: "c",
      from: { module: "lfo", port: "out" },
      to: { module: "vco", port: "fm" },
      amount: 1,
      color: "red",
    },
  ],
});
const group = (over: Partial<ModGroup> = {}): ModGroup => ({
  id: "g",
  name: "Growl",
  hue: 25,
  members: ["vco", "vcf"],
  knobs: [{ module: "vcf", param: "cutoff", label: "TONE" }],
  jacks: [{ module: "vcf", port: "out", label: "OUT" }],
  ...over,
});

describe("user-made modular modules", () => {
  it("packs devices behind one panel without changing the devices or inner cables", () => {
    const m = packGroup(rack(), group());
    expect(m.modules.map((x) => x.id)).toEqual(["lfo", "vco", "vcf", "env", "out"]);
    expect(rackItems(m).map((i) => (i.kind === "group" ? i.group.name : i.mod.id))).toEqual([
      "lfo",
      "Growl",
      "env",
      "out",
    ]);
    expect([...innerCableIds(m)]).toEqual(["a"]);
    expect(m.cables.map((c) => c.id)).toContain("b");
  });

  it("unplugs outside cables that reach a jack left off the front", () => {
    const m = packGroup(rack(), group());
    expect(m.cables.map((c) => c.id)).toEqual(["a", "b"]); // lfo → vco fm is not on the front
    const kept = packGroup(
      rack(),
      group({ jacks: [...group().jacks, { module: "vco", port: "fm", label: "FM" }] }),
    );
    expect(kept.cables).toHaveLength(3);
  });

  it("starts the front with every knob and only the jacks not wired inside", () => {
    const face = defaultFace(rack(), ["vco", "vcf"]);
    const jacks = face.jacks.map((j) => `${j.module}.${j.port}`);
    expect(jacks).toContain("vcf.out");
    expect(jacks).not.toContain("vco.out");
    expect(jacks).not.toContain("vcf.in");
    expect(face.knobs.some((k) => k.module === "vcf" && k.param === "cutoff")).toBe(true);
  });

  it("unpacking keeps every device and cable; removing takes them out", () => {
    const packed = packGroup(
      rack(),
      group({ jacks: [...group().jacks, { module: "vco", port: "fm", label: "FM" }] }),
    );
    const open = unpackGroup(packed, "g");
    expect(open.modules).toHaveLength(5);
    expect(open.cables).toHaveLength(3);
    expect(rackItems(open).every((i) => i.kind === "device")).toBe(true);
    const gone = removeGroup(packed, "g");
    expect(gone.modules.map((x) => x.id)).toEqual(["lfo", "env", "out"]);
    expect(gone.cables).toHaveLength(0);
  });

  it("moves a made module along the rack as one unit", () => {
    const m = moveRackItem(packGroup(rack(), group()), 1, 1);
    expect(m.modules.map((x) => x.id)).toEqual(["lfo", "env", "vco", "vcf", "out"]);
  });

  it("a saved module comes back with fresh ids, the same settings and inner cables", () => {
    const packed = packGroup(rack(), group());
    packed.modules.find((x) => x.id === "vcf")!.params["cutoff"] = 1234;
    const saved = parseSavedModule(JSON.parse(JSON.stringify(toSavedModule(packed, "g"))))!;
    let n = 0;
    const twice = insertSavedModule(
      insertSavedModule(packed, "Growl", saved, (k) => `${k}-new${n++}`),
      "Growl",
      saved,
      (k) => `${k}-new${n++}`,
    );
    expect(twice.modules).toHaveLength(9);
    expect(new Set(twice.modules.map((x) => x.id)).size).toBe(9);
    const items = rackItems(twice).filter((i) => i.kind === "group");
    expect(items).toHaveLength(3);
    const last = items[2]!;
    if (last.kind !== "group") throw new Error("expected a module");
    expect(last.members.find((x) => x.type === "vcf")!.params["cutoff"]).toBe(1234);
    expect(last.group.knobs[0]!.module).toBe(last.members.find((x) => x.type === "vcf")!.id);
    expect(innerCableIds(twice).size).toBe(3);
  });

  it("drops stored modules that don't fit today's devices", () => {
    expect(parseSavedModule(null)).toBeNull();
    expect(parseSavedModule({ modules: [{ id: "x", type: "nope", params: {} }] })).toBeNull();
    const ok = parseSavedModule({
      hue: 400,
      modules: [{ id: "v", type: "vco", params: { fine: 3, bad: {} } }],
      cables: [{ id: "c", from: { module: "v", port: "out" }, to: { module: "gone", port: "in" } }],
      knobs: [{ module: "v", param: "nope", label: "X" }],
      jacks: [{ module: "v", port: "out", label: "A VERY LONG JACK NAME" }],
    })!;
    expect(ok.modules[0]!.params).toEqual({ fine: 3 });
    expect(ok.cables).toEqual([]);
    expect(ok.knobs).toEqual([]);
    expect(ok.jacks[0]!.label).toHaveLength(10);
    expect(ok.hue).toBe(40);
  });
});
