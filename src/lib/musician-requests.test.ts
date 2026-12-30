import { describe, expect, it } from "vitest";
import { musicianRequestSchema } from "./musician-requests";

const valid = {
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
    expect(
      musicianRequestSchema.parse({ ...valid, requestType: "collaboration" }).requestType,
    ).toBe("collaboration");
  });

  it("rejects missing details, invalid email addresses and unknown request types", () => {
    expect(() => musicianRequestSchema.parse({ ...valid, name: " " })).toThrow();
    expect(() => musicianRequestSchema.parse({ ...valid, email: "not-an-email" })).toThrow();
    expect(() => musicianRequestSchema.parse({ ...valid, requestType: "other" })).toThrow();
  });
});
