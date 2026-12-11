import { describe, expect, it } from "vitest";
import { normalizeStarMap, starredIn, toggleStar } from "./starred-presets";

describe("starred presets", () => {
  it("stars a preset and removes the star on the next toggle, leaving other stars alone", () => {
    const added = toggleStar(["Deep Bass"], "Glass Pad");
    expect(added).toEqual(["Deep Bass", "Glass Pad"]);
    expect(toggleStar(added, "Glass Pad")).toEqual(["Deep Bass"]);
  });
  it("lists favorites in the menu's order and hides ones the menu no longer has", () => {
    expect(starredIn(["Zed", "Gone", "Alpha"], ["Alpha", "Mid", "Zed"])).toEqual(["Alpha", "Zed"]);
  });
  it("keeps each menu's stars separate and drops damaged stored data", () => {
    expect(
      normalizeStarMap({
        "synth:poly": ["A", "A", 3, ""],
        "drum-kit": ["909"],
        bad: "x",
        none: [],
      }),
    ).toEqual({ "synth:poly": ["A"], "drum-kit": ["909"] });
    expect(normalizeStarMap(["A"])).toEqual({});
  });
});
