import { describe, expect, it } from "vitest";
import { isPadFile, isPadVideo, takeIsSilent } from "./pad-take";

describe("pad files", () => {
  it("takes sound files and phone screen recordings, not pictures", () => {
    expect(isPadFile({ type: "audio/mpeg", name: "song.mp3" })).toBe(true);
    expect(isPadFile({ type: "", name: "loop.WAV" })).toBe(true);
    expect(isPadFile({ type: "video/mp4", name: "ScreenRecording.mp4" })).toBe(true);
    expect(isPadFile({ type: "video/quicktime", name: "RPReplay.MOV" })).toBe(true);
    expect(isPadFile({ type: "image/jpeg", name: "cover.jpg" })).toBe(false);
    expect(isPadVideo({ type: "", name: "clip.mov" })).toBe(true);
    expect(isPadVideo({ type: "audio/mpeg", name: "song.mp3" })).toBe(false);
  });
});

describe("silent takes", () => {
  it("calls a take silent only when nothing audible was recorded", () => {
    expect(takeIsSilent([0, 0.0005, 0.001])).toBe(true);
    expect(takeIsSilent([])).toBe(true);
    expect(takeIsSilent([0, 0.02, 0])).toBe(false);
    expect(takeIsSilent([Number.NaN])).toBe(true);
  });
});
