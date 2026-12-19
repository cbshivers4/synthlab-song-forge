import { describe, expect, it } from "vitest";
import {
  recordingFollowScroll,
  recordingPosition,
  timelineFollowEnabled,
  timelineShouldFollow,
} from "./recording-display";

describe("recording measure display", () => {
  it("phone timeline follows even a saved Follow-off song; desktop keeps its choice", () => {
    expect(timelineShouldFollow(true, false)).toBe(true);
    expect(timelineShouldFollow(false, false)).toBe(false);
    expect(timelineShouldFollow(false, undefined)).toBe(true);
  });
  it("follows by default on phone and desktop, while respecting explicit off", () => {
    expect(timelineFollowEnabled(undefined)).toBe(true);
    expect(timelineFollowEnabled(true)).toBe(true);
    expect(timelineFollowEnabled(false)).toBe(false);
  });
  it("returns to the start when the playhead loops behind pinned channel names", () => {
    expect(recordingFollowScroll(0, 128, 1800, 300, 600, 810)).toBe(0);
  });
  it("shows bar 2 beat 4 approaching bar 3 in 4/4", () => {
    expect(recordingPosition(28, 4)).toEqual({
      bar: 2,
      beat: 4,
      nextBar: 3,
      beatsRemaining: 1,
      progress: 0.75,
    });
  });
  it("changes measures on the actual signature boundary", () => {
    expect(recordingPosition(12, 3)).toEqual({
      bar: 2,
      beat: 1,
      nextBar: 3,
      beatsRemaining: 3,
      progress: 0,
    });
  });
  it("keeps the recording cursor within view using the channel-header width", () => {
    const left = recordingFollowScroll(64, 128, 1800, 300, 600, 0);
    expect(left).toBe(630);
    expect(1050 - left).toBe(420);
  });
  it("retains native scroll when the cursor is already visible", () => {
    expect(recordingFollowScroll(48, 128, 1800, 300, 600, 400)).toBe(400);
  });
  it("follows later piano-roll notes without a scrolling key column", () => {
    // Piano keys are outside the notes' scroll box; the playhead at step 64 is at 900px.
    expect(recordingFollowScroll(64, 128, 1800, 0, 600, 0)).toBe(660);
    expect(recordingFollowScroll(64, 128, 1800, 0, 600, 660)).toBe(660);
  });
  it("returns the piano-roll viewport to the beginning on a loop wrap", () => {
    expect(recordingFollowScroll(0, 128, 1800, 0, 600, 1200)).toBe(0);
  });
  it("keeps the final piano-roll notes visible without scrolling past the end", () => {
    expect(recordingFollowScroll(127, 128, 1800, 0, 600, 0)).toBe(1200);
  });
});
