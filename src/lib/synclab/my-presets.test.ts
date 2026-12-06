import { describe, expect, it } from "vitest";
import { MY_PRESETS_MAX, mergeAccountPresets, parseMyPresets, withMyPreset } from "./my-presets";

describe("my named presets", () => {
  it("saves a new name and replaces an existing one whatever the letter case", () => {
    let list = withMyPreset<number>([], "Vocal Space", 1, "a");
    list = withMyPreset(list, "Big Room", 2, "b");
    list = withMyPreset(list, "vocal space", 3, "c");
    expect(list).toEqual([
      { id: "a", name: "vocal space", data: 3 },
      { id: "b", name: "Big Room", data: 2 },
    ]);
  });
  it("needs a name and keeps the list bounded", () => {
    expect(withMyPreset<number>([], "   ", 1, "a")).toEqual([]);
    let list: ReturnType<typeof withMyPreset<number>> = [];
    for (let i = 0; i < MY_PRESETS_MAX + 5; i++) list = withMyPreset(list, `P${i}`, i, `id${i}`);
    expect(list).toHaveLength(MY_PRESETS_MAX);
    expect(list.at(-1)?.name).toBe(`P${MY_PRESETS_MAX + 4}`);
  });
  it("ignores damaged stored entries", () => {
    expect(
      parseMyPresets([{ id: "a", name: "Ok", data: { x: 1 } }, { id: 1, name: "bad" }, null, 5]),
    ).toEqual([{ id: "a", name: "Ok", data: { x: 1 } }]);
    expect(parseMyPresets("nope")).toEqual([]);
  });
  it("follows the account: keeps new device entries, drops ones deleted on another device", () => {
    const local = [
      { id: "1", name: "Kept", data: 1, synced: true as const },
      { id: "2", name: "Deleted elsewhere", data: 2, synced: true as const },
      { id: "3", name: "Made offline", data: 3 },
      { id: "4", name: "kept", data: 4 },
    ];
    const account = [
      { id: "1", name: "Kept", data: 10 },
      { id: "9", name: "From my phone", data: 9 },
    ];
    const { list, upload } = mergeAccountPresets(local, account);
    expect(list.map((p) => p.name)).toEqual(["Kept", "From my phone", "Made offline"]);
    expect(list[0]).toMatchObject({ data: 10, synced: true });
    expect(upload.map((p) => p.id)).toEqual(["3"]);
  });
});
