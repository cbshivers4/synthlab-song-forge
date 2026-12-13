import { describe, expect, it } from "vitest";
import { normalizeRecentEffects, pushRecentEffect, recentEffectDefs } from "./recent-effects";

describe("recently used effects", () => {
  it("keeps the newest choice first without duplicates and retains six devices", () => {
    expect(pushRecentEffect(["delay", "eq"], "delay")).toEqual(["delay", "eq"]);
    expect(pushRecentEffect(["a", "b", "c", "d", "e", "f"], "g")).toEqual([
      "g",
      "a",
      "b",
      "c",
      "d",
      "e",
    ]);
  });

  it("drops damaged stored entries, duplicates and empty ids", () => {
    expect(normalizeRecentEffects(["eq", "eq", 3, "", "delay"])).toEqual(["eq", "delay"]);
    expect(normalizeRecentEffects({ eq: true })).toEqual([]);
  });

  it("moves a reopened effect to the front of every picker without duplicating it", () => {
    const effects = [{ id: "eq" }, { id: "delay" }, { id: "filter" }];
    const reopened = pushRecentEffect(["delay", "filter", "eq"], "eq");
    expect(reopened).toEqual(["eq", "delay", "filter"]);
    expect(recentEffectDefs(reopened, effects, ["filter", "eq"])).toEqual(effects);
  });

  it("lists only devices still in the catalog in recent-use order", () => {
    const effects = [{ id: "eq" }, { id: "delay" }, { id: "filter" }];
    expect(recentEffectDefs(["delay", "removed", "eq"], effects)).toEqual([
      { id: "delay" },
      { id: "eq" },
    ]);
  });

  it("adds effects already in the channel without duplicating stored recents", () => {
    const effects = [{ id: "eq" }, { id: "delay" }, { id: "filter" }];
    expect(recentEffectDefs(["delay"], effects, ["eq", "delay", "removed"])).toEqual([
      { id: "delay" },
      { id: "eq" },
    ]);
  });
});
