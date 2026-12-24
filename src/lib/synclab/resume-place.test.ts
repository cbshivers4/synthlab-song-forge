import { describe, expect, it } from "vitest";
import { RESUME_WINDOW_MS, resumablePlace } from "./resume-place";

const NOW = 1_800_000_000_000;

describe("returning to where you were after the phone restarts the app", () => {
  it("brings back the song, screen and channel a few minutes later", () => {
    const place = { projectId: "song-1", panel: "pads", trackId: "t-4", at: NOW - 5 * 60_000 };
    expect(resumablePlace(place, NOW)).toEqual(place);
  });

  it("keeps the song when no tool was open", () => {
    expect(
      resumablePlace({ projectId: "song-1", panel: null, trackId: null, at: NOW }, NOW),
    ).toEqual({ projectId: "song-1", panel: null, trackId: null, at: NOW });
  });

  it("opens the project list as usual after a long time away", () => {
    const old = {
      projectId: "song-1",
      panel: "pads",
      trackId: null,
      at: NOW - RESUME_WINDOW_MS - 1,
    };
    expect(resumablePlace(old, NOW)).toBeNull();
  });

  it("ignores a note without a saved song or with a broken time", () => {
    expect(resumablePlace(null, NOW)).toBeNull();
    expect(resumablePlace({ panel: "pads", at: NOW }, NOW)).toBeNull();
    expect(resumablePlace({ projectId: "", panel: "pads", at: NOW }, NOW)).toBeNull();
    expect(resumablePlace({ projectId: "song-1", at: "soon" }, NOW)).toBeNull();
    expect(resumablePlace({ projectId: "song-1", at: NOW + 60_000 }, NOW)).toBeNull();
  });
});
