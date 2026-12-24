import { describe, expect, it } from "vitest";
import { bounceChannel, bounceName, bounceSource, bounceTail } from "./bounce-in-place";
import type { Track } from "./types";

const track = {
  id: "t1",
  name: "BASS",
  color: "#f00",
  volume: 0.5,
  pan: -0.4,
  gain: 1,
  muted: true,
  solo: true,
  frozen: false,
  bus: "synths",
  vca: "A",
  folderId: "stack1",
  sends: { reverb: 0.3, delay: 0.2, chorus: 0 },
  plugins: [{ id: "p", kind: "delay", bypass: false }],
  muteEvents: [{ step: 4, on: true }],
} as unknown as Track;

describe("bounce in place", () => {
  it("prints the sound and inserts but not the fader, pan, routing or sends", () => {
    const src = bounceSource(track);
    expect(src.volume).toBe(1);
    expect(src.pan).toBe(0);
    expect(src.muted).toBe(false);
    expect(src.solo).toBe(false);
    expect(src.bus).toBe("master");
    expect(src.sends).toEqual({ reverb: 0, delay: 0, chorus: 0 });
    expect(src.muteEvents).toEqual([]);
    expect(src.plugins).toEqual(track.plugins);
    expect(track.volume).toBe(0.5); // original untouched
  });
  it("gives the recording the original's place in the mix, audible", () => {
    const ch = bounceChannel(track, 0);
    expect(ch).toMatchObject({
      volume: 0.5,
      pan: -0.4,
      bus: "synths",
      vca: "A",
      folderId: "stack1",
      muted: false,
      gain: 1,
    });
    expect(ch.sends).toEqual(track.sends);
  });
  it("restores level on the channel when the print was turned down 6 dB", () => {
    expect(bounceChannel(track, -6).gain).toBeCloseTo(1.995, 2);
    expect(bounceChannel(track, 3).gain).toBe(1);
  });
  it("keeps effect tails only when the channel has active effects", () => {
    expect(bounceTail(track)).toBe(2);
    expect(bounceTail({ ...track, plugins: [{ ...track.plugins![0]!, bypass: true }] })).toBe(0);
    expect(bounceTail({ ...track, plugins: [] })).toBe(0);
  });
  it("numbers repeated bounces", () => {
    expect(bounceName("BASS", [])).toBe("BASS BOUNCE");
    expect(bounceName("BASS", ["BASS BOUNCE", "BASS BOUNCE 2"])).toBe("BASS BOUNCE 3");
  });
});
