import { describe, expect, it } from "vitest";
import { musicianReplyLink, musicianReplySubject } from "./musician-reply";

const request = {
  name: "Test User",
  email: "musician@example.com",
  message: "Looking to collaborate on a synth track.",
  request_type: "collaboration",
  project_name: "Test Song",
};

describe("musicianReplySubject", () => {
  it("names the request kind and the project", () => {
    expect(musicianReplySubject(request)).toBe(
      "Re: your collaboration request — Test Song (SYNCLAB)",
    );
  });

  it("drops the project when the request has none", () => {
    expect(musicianReplySubject({ ...request, project_name: "" })).toBe(
      "Re: your collaboration request (SYNCLAB)",
    );
  });

  it("says recording for a recording request", () => {
    expect(musicianReplySubject({ ...request, request_type: "recording" })).toContain(
      "your recording request",
    );
  });
});

describe("musicianReplyLink", () => {
  it("addresses the musician and quotes their own message", () => {
    const link = musicianReplyLink(request);
    expect(link.startsWith("mailto:musician%40example.com?")).toBe(true);
    const body = decodeURIComponent(link.split("body=")[1] ?? "");
    expect(body).toContain("Looking to collaborate on a synth track.");
    expect(body).toContain("Test User wrote:");
  });
});
