import { describe, expect, it, vi } from "vitest";
import { addInstrumentTrack, instrumentGroupsForSearch, TRACK_CHOICES, TRACK_INSTRUMENT_GROUPS } from "./AddTrackMenu";

describe("Add Track choices", () => {
  it("never offers an automatic software-instrument shortcut", () => {
    const addTrack = vi.fn(() => "");
    for (const choice of TRACK_CHOICES) choice.add(addTrack);
    for (const [kind, , , options] of addTrack.mock.calls as unknown as [
      string,
      string,
      string | undefined,
      { keepPanel: boolean },
    ][]) {
      expect(kind).not.toBe("instrument");
      expect(options.keepPanel).toBe(true);
    }
    expect(addTrack).toHaveBeenCalledTimes(TRACK_CHOICES.length);
  });

  it("searching lets the user choose Rhodes Soul without creating a track", () => {
    const groups = instrumentGroupsForSearch("rhodes soul");
    expect(groups.flatMap((group) => group.items)).toEqual(["Rhodes Soul"]);
    expect(instrumentGroupsForSearch("no-such-instrument")).toEqual([]);
  });

  it("adds the exact instrument chosen instead of the category's first sound", () => {
    const addTrack = vi.fn(() => "new-track");
    addInstrumentTrack(addTrack, "Rhodes Soul");
    expect(addTrack).toHaveBeenCalledWith("instrument", "RHODES SOUL", "Rhodes Soul", {
      keepPanel: true,
    });
  });

  it.each([
    ["GUITAR", "Guitar Steel Acoustic"],
    ["MODULAR TECH", "Modular Tech Empty Rack"],
    ["GRANULAR SYNTH", "Granular Glass Cloud"],
    ["TOUCH SYNTH", "Touch Synth"],
  ])("offers %s in every shared timeline instrument picker", (category, sound) => {
    expect(TRACK_INSTRUMENT_GROUPS.find((group) => group.category === category)?.items).toContain(sound);
    expect(instrumentGroupsForSearch(category).flatMap((group) => group.items)).toContain(sound);
    const addTrack = vi.fn(() => "new-track");
    addInstrumentTrack(addTrack, sound);
    expect(addTrack).toHaveBeenCalledExactlyOnceWith("instrument", sound.toUpperCase(), sound === "Touch Synth" ? "Cybotron Lead" : sound, { keepPanel: true });
  });
});
