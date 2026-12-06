import { describe, expect, it } from "vitest";
import { SAMPLE_FOLDERS, sampleFolderFor } from "./sample-folders";

describe("sample category folders", () => {
  it("files samples by what their name says", () => {
    expect(sampleFolderFor("Kick_01.wav")).toBe("Drums");
    expect(sampleFolderFor("808 sub long")).toBe("Drums");
    expect(sampleFolderFor("Reese Bass C.wav")).toBe("Bass");
    expect(sampleFolderFor("lead vox take.wav")).toBe("Vocals");
    expect(sampleFolderFor("Rhodes chord Fm")).toBe("Keys & Synths");
    expect(sampleFolderFor("funk guitar.wav")).toBe("Guitars");
    expect(sampleFolderFor("drum loop 120bpm.wav")).toBe("Loops");
    expect(sampleFolderFor("riser long")).toBe("FX");
    expect(sampleFolderFor("clip.mp4")).toBe("Video");
  });
  it("puts whole songs in Music and unknown recordings in the fallback folder", () => {
    expect(sampleFolderFor("My Favorite Song.mp3")).toBe("Music");
    expect(sampleFolderFor("MIC 14:02")).toBe("Recordings");
    expect(sampleFolderFor("untitled", "Music")).toBe("Music");
    expect(SAMPLE_FOLDERS).toContain(sampleFolderFor("zzz"));
  });
});
