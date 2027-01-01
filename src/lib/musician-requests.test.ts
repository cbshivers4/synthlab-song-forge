import { describe, expect, it } from "vitest";
import { musicianRequestSchema } from "./musician-requests";

const valid = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "A musician",
  email: "musician@example.com",
  requestType: "recording" as const,
  message: "I would like to record a song.",
};

describe("musician request validation", () => {
  it("accepts recording and collaboration requests and defaults optional fields", () => {
    const recording = musicianRequestSchema.parse(valid);
    expect(recording.projectName).toBe("");
    expect(recording.trap).toBe("");
    expect(recording.attachments).toEqual([]);
    expect(
      musicianRequestSchema.parse({ ...valid, requestType: "collaboration" }).requestType,
    ).toBe("collaboration");
  });

  it("accepts voice messages and files attached to the same request", () => {
    const attachment = {
      path: `${valid.id}/1-voice.webm`,
      name: "voice.webm",
      size: 1200,
      type: "audio/webm",
    };
    // Paths include the public-upload root; the helper tests cover that shape.
    attachment.path = `musician-requests/${attachment.path}`;
    const parsed = musicianRequestSchema.parse({ ...valid, attachments: [attachment] });
    expect(parsed.attachments).toEqual([attachment]);
  });

  it("rejects missing details, invalid email addresses and unknown request types", () => {
    expect(() => musicianRequestSchema.parse({ ...valid, name: " " })).toThrow();
    expect(() => musicianRequestSchema.parse({ ...valid, email: "not-an-email" })).toThrow();
    expect(() => musicianRequestSchema.parse({ ...valid, requestType: "other" })).toThrow();
    expect(() =>
      musicianRequestSchema.parse({
        ...valid,
        attachments: [
          {
            path: "musician-requests/another-request/1-voice.webm",
            name: "voice.webm",
            size: 1200,
            type: "audio/webm",
          },
        ],
      }),
    ).toThrow();
  });
});
