import { describe, expect, it } from "vitest";
import { recordFailure } from "./tape-media";

describe("recordFailure", () => {
  it("points a missing microphone at the Song master source", () => {
    const text = recordFailure("No microphone or audio interface was found.", "input");
    expect(text).toContain("No microphone or audio interface was found.");
    expect(text).toContain("Song master");
  });
  it("does not suggest Song master when the song is already the source", () => {
    expect(recordFailure("Song output is not available.", "song")).toBe(
      "Song output is not available.",
    );
  });
  it("always gives a reason", () => {
    expect(recordFailure(null, "input")).toBe("The recorder is busy. Try again in a moment.");
  });
});
