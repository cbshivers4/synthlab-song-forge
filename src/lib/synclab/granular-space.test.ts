import { describe, expect, it } from "vitest";
import {
  SPACE_GRANULAR_VOICES,
  GRANULAR_PRESET_TYPES,
  granularFromPreset,
  planGrains,
} from "./granular";
import { applyPreset } from "./presets";

describe("original granular space textures", () => {
  it("all twelve are available in the regular preset browser and sound engine", () => {
    expect(SPACE_GRANULAR_VOICES).toHaveLength(12);
    for (const [name, type] of SPACE_GRANULAR_VOICES) {
      expect(GRANULAR_PRESET_TYPES[name]).toBe(type);
      expect(applyPreset(name).granular).toEqual(granularFromPreset(name));
    }
  });
  it("frozen textures stay at their position and lunar grains all reverse", () => {
    const frozen = granularFromPreset("Granular Frozen Nebula")!;
    const a = planGrains({ ...frozen, spray: 0 }, 60, 4, 60, 2, () => 0.5);
    expect(a.grains.length).toBeGreaterThan(0);
    expect(a.grains.every((g) => Math.abs(g.offset - frozen.position * 4) < 0.001)).toBe(true);
    const reverse = planGrains(
      granularFromPreset("Granular Lunar Rewind")!,
      60,
      4,
      60,
      2,
      () => 0.5,
    );
    expect(reverse.grains.every((g) => g.reverse)).toBe(true);
  });
  it("rhythmic sparks are shorter and more separated than the long pad grains", () => {
    const spark = granularFromPreset("Granular Comet Sparks")!;
    const pad = granularFromPreset("Granular Orbit Bloom")!;
    expect(spark.size).toBeLessThan(35);
    expect(pad.size).toBeGreaterThan(250);
    expect((spark.size * spark.density) / 1000).toBeLessThan(1);
    expect((pad.size * pad.density) / 1000).toBeGreaterThan(4);
  });
});
