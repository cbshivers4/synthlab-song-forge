import { describe, expect, it } from "vitest";
import { newProjectBpm } from "./new-project-bpm";

describe("new project BPM", () => {
  it("accepts tempos below 100", () => {
    for (const bpm of [40, 60, 80, 90, 99]) {
      expect(newProjectBpm(String(bpm))).toBe(bpm);
    }
  });
  it("retains the existing 40–220 range on commit", () => {
    expect(newProjectBpm("20")).toBe(40);
    expect(newProjectBpm("250")).toBe(220);
  });
  it("uses a safe default only when an empty or invalid draft is committed", () => {
    expect(newProjectBpm("")).toBe(120);
    expect(newProjectBpm("bad")).toBe(120);
  });
});
