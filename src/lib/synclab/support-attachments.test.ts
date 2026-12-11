import { describe, expect, it } from "vitest";
import {
  MAX_ATTACHMENT_BYTES,
  addAttachments,
  attachmentPath,
  readAttachments,
} from "./support-attachments";

const f = (name: string, size = 1000) => ({ name, size });

describe("message attachments", () => {
  it("keeps at most 5 files per message", () => {
    const { files, rejected } = addAttachments([f("a"), f("b"), f("c")], [f("d"), f("e"), f("g")]);
    expect(files.map((x) => x.name)).toEqual(["a", "b", "c", "d", "e"]);
    expect(rejected).toHaveLength(1);
  });

  it("refuses files over 25 MB and empty files, and skips duplicates", () => {
    const { files, rejected } = addAttachments(
      [f("a")],
      [f("big", MAX_ATTACHMENT_BYTES + 1), f("ok", MAX_ATTACHMENT_BYTES), f("empty", 0), f("a")],
    );
    expect(files.map((x) => x.name)).toEqual(["a", "ok"]);
    expect(rejected).toHaveLength(2);
  });

  it("stores files in the sender's own folder with a safe name", () => {
    expect(attachmentPath("u1", "t1", 0, "../my pic (1).PNG")).toBe("u1/t1/1-my-pic-1.PNG");
  });

  it("ignores saved entries that point outside the sender's folder", () => {
    const rows = [
      { path: "u1/t/1-a.png", name: "a.png", size: 5, type: "image/png" },
      { path: "u2/t/1-b.png", name: "b.png", size: 5, type: "image/png" },
      "junk",
    ];
    expect(readAttachments(rows, "u1").map((x) => x.name)).toEqual(["a.png"]);
    expect(readAttachments(rows, null)).toEqual([]);
  });
});
