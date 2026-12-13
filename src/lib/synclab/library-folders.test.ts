import { describe, expect, it } from "vitest";
import { cleanFolderName, folderNameFor, importKind, uniqueFileNames } from "./library-folders";
import { buildZip, readZip } from "./zip";

describe("library folders", () => {
  it("keeps folder names to one tidy level", () => {
    expect(cleanFolderName("  My   Kicks / 2026 ")).toBe("My Kicks 2026");
    expect(cleanFolderName(" / ")).toBe("");
    expect(cleanFolderName("x".repeat(120))).toHaveLength(80);
  });

  it("names an imported folder after the picked folder or the ZIP", () => {
    expect(folderNameFor(["Club Kit/kick.wav", "Club Kit/sub/snare.wav"], "Imported")).toBe(
      "Club Kit",
    );
    expect(folderNameFor(["kick.wav", "snare.wav"], "Summer Pack.zip")).toBe("Summer Pack");
    expect(folderNameFor(["a/kick.wav", "b/snare.wav"], "Mixed.zip")).toBe("Mixed");
    expect(folderNameFor([], "")).toBe("Imported");
  });

  it("imports sounds and saved SYNCLAB items, and leaves other files out", () => {
    expect(importKind("kick.WAV")).toBe("media");
    expect(importKind("clip.mp4")).toBe("media");
    expect(importKind("Warm Pad.synclab.json")).toBe("data");
    expect(importKind("notes.txt")).toBeNull();
    expect(importKind("settings.json")).toBeNull();
  });

  it("never drops a file from an export when two share a name", () => {
    expect(
      uniqueFileNames(["kick.wav", "Kick.wav", "pad.synclab.json", "pad.synclab.json"]),
    ).toEqual(["kick.wav", "Kick (2).wav", "pad.synclab.json", "pad (2).synclab.json"]);
  });

  it("reads back an exported folder ZIP unchanged", async () => {
    const data = new Uint8Array([1, 2, 3, 250, 0, 9]);
    const zip = buildZip([
      { name: "Club Kit/kick.wav", data },
      { name: "Club Kit/.hidden", data },
    ]);
    const entries = await readZip(zip);
    expect(entries.map((e) => e.name)).toEqual(["Club Kit/kick.wav"]);
    expect([...(entries[0]?.data ?? [])]).toEqual([...data]);
  });

  it("opens a compressed ZIP made by a phone or computer", async () => {
    // "hi.txt" containing "hello hello hello hello\n", deflated by a standard zip tool
    const b64 =
      "UEsDBBQAAAAIAKQUjV0AiFkLCwAAABgAAAAGAAAAaGkudHh0y0jNyclXyEAnuQBQSwECFAMUAAAACACkFI1dAIhZCwsAAAAYAAAABgAAAAAAAAAAAAAAgAEAAAAAaGkudHh0UEsFBgAAAAABAAEANAAAAC8AAAAAAA==";
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const entries = await readZip(new Blob([bytes]));
    expect(new TextDecoder().decode(entries[0]?.data)).toBe("hello hello hello hello\n");
  });
});
