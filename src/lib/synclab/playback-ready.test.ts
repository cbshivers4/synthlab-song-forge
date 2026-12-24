import { describe, expect, it, vi } from "vitest";
import { playbackReady } from "./playback-ready";
import type { Track } from "./types";

describe("first-pass playback readiness", () => {
  it("waits for a cold recording before allowing its first start", async () => {
    let finish!: () => void;
    const loading = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const engine = { hasSample: () => false, ensureBuffer: vi.fn(() => loading) };
    const tracks = [{ clips: [{ url: "recording" }, { url: "recording" }] }] as Track[];
    const ready = playbackReady(engine, tracks);
    let started = false;
    void ready?.then(() => {
      started = true;
    });
    await Promise.resolve();
    expect(started).toBe(false);
    expect(engine.ensureBuffer).toHaveBeenCalledExactlyOnceWith("recording");
    finish();
    await ready;
    await Promise.resolve();
    expect(started).toBe(true);
  });

  it("starts warm songs immediately without downloading again", () => {
    const engine = { hasSample: () => true, ensureBuffer: vi.fn() };
    expect(playbackReady(engine, [{ clips: [{ url: "warm" }] }] as Track[])).toBeNull();
    expect(engine.ensureBuffer).not.toHaveBeenCalled();
  });

  it("also prepares active pad, sampler and granular audio, not unused banks or takes", async () => {
    const engine = { hasSample: () => false, ensureBuffer: vi.fn().mockResolvedValue(null) };
    await playbackReady(engine, [
      {
        clips: [{ url: "clip", alts: [{ url: "unused-take" }] }],
        pads: [{ sampleUrl: "pad" }],
        sampler: { url: "sampler" },
        patch: { granular: { sampleUrl: "grain" } },
      },
    ] as Track[]);
    expect(engine.ensureBuffer.mock.calls.map(([url]) => url)).toEqual([
      "clip",
      "pad",
      "sampler",
      "grain",
    ]);
  });
});
