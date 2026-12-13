import { describe, it, expect } from "vitest";
import { dropboxOrigin, isDropboxAudio, mapDropboxEntries } from "./model";
describe("personal Dropbox file access", () => {
  it("accepts only the app origins, never arbitrary callbacks", () => {
    expect(dropboxOrigin("https://synclabsapp.com")).toBe("https://synclabsapp.com");
    expect(() => dropboxOrigin("https://synclabsapp.com.attacker.example")).toThrow();
    expect(() => dropboxOrigin("https://synclabsapp.com/other")).toThrow();
    expect(() => dropboxOrigin("https://attacker.example")).toThrow();
  });
  it("lists folders and importable audio but not other documents or deleted files", () => {
    expect(
      mapDropboxEntries([
        { ".tag": "file", id: "id:audio", name: "beat.MP3", path_lower: "/beat.mp3", size: 12 },
        { ".tag": "file", id: "id:doc", name: "private.pdf", path_lower: "/private.pdf" },
        { ".tag": "folder", id: "id:folder", name: "Music", path_lower: "/music" },
        { ".tag": "deleted", id: "id:old", name: "old.mp3", path_lower: "/old.mp3" },
        {
          ".tag": "file",
          id: "id:online",
          name: "online.mp3",
          path_lower: "/online.mp3",
          is_downloadable: false,
        },
      ]).map((x) => x.id),
    ).toEqual(["id:folder", "id:audio"]);
    expect(isDropboxAudio("song.wav")).toBe(true);
    expect(isDropboxAudio("song.mp3.exe")).toBe(false);
  });
});
