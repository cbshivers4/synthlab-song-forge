import { describe, expect, it } from "vitest";
import { normalizeGeneratorFavorites, toggleGeneratorFavorite } from "./generator-favorites";

describe("Melody Generator favorites", () => {
  it("adds a bass preset and removes it on the next toggle without changing other favorites", () => {
    const added = toggleGeneratorFavorite(["bass:electro"], "bass:techno");
    expect(added).toEqual(["bass:electro", "bass:techno"]);
    expect(toggleGeneratorFavorite(added, "bass:techno")).toEqual(["bass:electro"]);
  });
  it("keeps saved bass patches distinct from factory presets with the same ID", () => {
    expect(toggleGeneratorFavorite(["bass:techno"], "my:techno")).toEqual([
      "bass:techno",
      "my:techno",
    ]);
  });
  it("restores unique valid favorite IDs from stored data", () => {
    expect(
      normalizeGeneratorFavorites(
        JSON.parse(
          '["bass:techno","bass:techno",null,42,"my:custom","bass:","melody:lead","chord:x"]',
        ),
      ),
    ).toEqual(["bass:techno", "my:custom", "melody:lead"]);
    expect(normalizeGeneratorFavorites({})).toEqual([]);
  });
});
