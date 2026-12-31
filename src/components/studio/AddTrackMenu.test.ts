import { describe, expect, it, vi } from "vitest";
import { addInstrumentTrack, TRACK_CHOICES } from "./AddTrackMenu";

describe("Add Track choices", () => {
  it("adds Sync 4 Synth without opening its editor", () => {
    const addTrack = vi.fn(() => "new-track");
    const choice = TRACK_CHOICES.find(({ short }) => short === "Sync 4 Synth");
    expect(choice).toBeDefined();
    choice?.add(addTrack);
    expect(addTrack).toHaveBeenCalledWith("instrument", "SYNC 4 SYNTH", "Cybotron Lead", {
      keepPanel: true,
    });
  });

  it("adds the exact instrument chosen instead of the category's first sound", () => {
    const addTrack = vi.fn(() => "new-track");
    addInstrumentTrack(addTrack, "Rhodes Soul");
    expect(addTrack).toHaveBeenCalledWith("instrument", "RHODES SOUL", "Rhodes Soul", {
      keepPanel: true,
    });
  });
});
