import { describe, expect, it } from "vitest";
import { TEMPLATES, type TemplateEntry } from "./registry";

const subjectOf = (entry: TemplateEntry, data: Record<string, unknown>) =>
  typeof entry.subject === "function" ? entry.subject(data) : entry.subject;

describe("musician reply email", () => {
  const entry = TEMPLATES["musician-reply"];

  it("is registered so the founder's reply can be sent", () => {
    expect(entry).toBeDefined();
  });

  it("names the kind of request in the subject", () => {
    expect(entry).toBeDefined();
    if (!entry) return;
    expect(subjectOf(entry, { requestType: "recording" })).toBe(
      "Re: your recording request — SYNCLAB",
    );
    expect(subjectOf(entry, { requestType: "collaboration" })).toBe(
      "Re: your collaboration request — SYNCLAB",
    );
    expect(subjectOf(entry, {})).toBe("Re: your collaboration request — SYNCLAB");
  });
});
