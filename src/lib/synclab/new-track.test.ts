import { describe, expect, it } from "vitest";
import { newTrack } from "./store";
import type { TrackKind } from "./types";

describe("new timeline tracks", () => {
  it.each<TrackKind>(["instrument", "drum", "sampler", "midi", "audio"])(
    "creates a %s track unarmed until the user arms it",
    (kind) => {
      expect(newTrack(kind, "NEW TRACK", 0).armed).toBe(false);
    },
  );
});