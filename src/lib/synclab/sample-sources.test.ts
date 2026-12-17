import { describe, expect, it } from "vitest";
import {
  keepIfPresent,
  lineInConstraints,
  systemAudioSupport,
  recordingExt,
  recordedSampleName,
  videoCaptureConstraints,
  type SystemEnv,
} from "./sample-sources";

const desktop: SystemEnv = {
  hasDisplayMedia: true,
  apple: false,
  android: false,
  touchOnly: false,
  framed: false,
};

describe("computer sound sampling support", () => {
  it("is offered on a Windows computer with screen sharing, ticking system audio", () => {
    const r = systemAudioSupport(desktop, "Win32");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.tip).toMatch(/system audio/);
  });
  it("tells Mac users to share a tab's audio", () => {
    const r = systemAudioSupport(desktop, "MacIntel");
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.tip).toMatch(/tab audio/);
  });
  it("is never offered on iPhone/iPad or Android, which block hearing other apps", () => {
    expect(systemAudioSupport({ ...desktop, apple: true }).ok).toBe(false);
    expect(systemAudioSupport({ ...desktop, android: true }).ok).toBe(false);
  });
  it("is not offered when the browser has no screen sharing", () => {
    expect(systemAudioSupport({ ...desktop, hasDisplayMedia: false }).ok).toBe(false);
  });
  it("names takes after the recorder's real format", () => {
    expect(recordingExt("audio/webm;codecs=opus")).toBe("webm");
    expect(recordingExt("audio/mp4")).toBe("m4a");
  });
});

describe("sampling a turntable, CD player or DVD player", () => {
  it("records the player as it arrives: no voice clean-up, both channels", () => {
    const c = lineInConstraints();
    expect(c.echoCancellation).toBe(false);
    expect(c.noiseSuppression).toBe(false);
    expect(c.autoGainControl).toBe(false);
    expect(c.channelCount).toEqual({ ideal: 2 });
    expect(c.deviceId).toBeUndefined();
  });
  it("opens the input the player is wired to", () => {
    expect(lineInConstraints("usb-1").deviceId).toEqual({ exact: "usb-1" });
  });
  it("takes a DVD player's picture and its sound, untouched, from the chosen inputs", () => {
    const c = videoCaptureConstraints("cap-video", "cap-audio");
    expect((c.video as MediaTrackConstraints).deviceId).toEqual({ exact: "cap-video" });
    const audio = c.audio as MediaTrackConstraints;
    expect(audio.deviceId).toEqual({ exact: "cap-audio" });
    expect(audio.autoGainControl).toBe(false);
    expect(audio.echoCancellation).toBe(false);
  });
  it("falls back to the default input when the saved one is unplugged", () => {
    expect(keepIfPresent("a", ["a", "b"])).toBe("a");
    expect(keepIfPresent("gone", ["a", "b"])).toBeNull();
    expect(keepIfPresent(null, ["a"])).toBeNull();
  });
});

describe("recorded pad names", () => {
  it("say whether the sound came from the microphone, SYNCLAB, the computer or a player", () => {
    expect(recordedSampleName("mic", 3)).toBe("MIC 3");
    expect(recordedSampleName("studio", 1)).toBe("SYNCLAB 1");
    expect(recordedSampleName("system", 16)).toBe("COMPUTER 16");
    expect(recordedSampleName("line", 2)).toBe("PLAYER 2");
  });
});
