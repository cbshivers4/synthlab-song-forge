import { describe, expect, it } from "vitest";
import {
  isAudioFile,
  isReplyAudioPath,
  pickVoiceMime,
  replyAudioPath,
  voiceClock,
  voiceFileName,
} from "./voice-message";

describe("voice messages", () => {
  it("records in a format the browser supports", () => {
    expect(pickVoiceMime((m) => m === "audio/mp4")).toBe("audio/mp4");
    expect(pickVoiceMime(() => false)).toBe("");
  });
  it("names the recording with the right file type", () => {
    const at = new Date(2026, 11, 30, 7, 5, 9);
    expect(voiceFileName(at, "audio/webm;codecs=opus")).toBe(
      "voice-message-2026-12-30-070509.webm",
    );
    expect(voiceFileName(at, "audio/mp4")).toBe("voice-message-2026-12-30-070509.m4a");
  });
  it("shows a player for audio files only", () => {
    expect(isAudioFile({ type: "audio/webm", name: "a" })).toBe(true);
    expect(isAudioFile({ type: "", name: "take.M4A" })).toBe(true);
    expect(isAudioFile({ type: "image/png", name: "shot.png" })).toBe(false);
  });
  it("keeps a voice reply under the message it answers", () => {
    const path = replyAudioPath("founder", "ticket", "abc", "audio/webm");
    expect(path).toBe("founder/replies/ticket/abc.webm");
    expect(isReplyAudioPath(path, "ticket")).toBe(true);
    expect(isReplyAudioPath(path, "other")).toBe(false);
    expect(isReplyAudioPath("founder/replies/ticket/../x", "ticket")).toBe(false);
    expect(isReplyAudioPath(null, "ticket")).toBe(false);
  });
  it("formats the recording time", () => {
    expect(voiceClock(75.9)).toBe("1:15");
  });
});
