import { describe, expect, it } from "vitest";
import {
  MASTER_IMPORT_MAX_SECONDS,
  captureFromChannels,
  masterImportName,
  masterImportRate,
} from "./master-import";

const wavHeader = (rate: number) => {
  const v = new DataView(new ArrayBuffer(44));
  v.setUint32(0, 0x52494646, false);
  v.setUint32(8, 0x57415645, false);
  v.setUint32(24, rate, true);
  return v.buffer;
};

describe("importing an outside song into Mastering", () => {
  it("plays a mono song on both sides", () => {
    const cap = captureFromChannels([Float32Array.of(0.1, -0.2, 0.3)], 44100);
    expect(Array.from(cap.right)).toEqual(Array.from(cap.left));
    expect(cap.sampleRate).toBe(44100);
  });

  it("keeps a stereo song's two sides apart and leaves the decoded audio untouched", () => {
    const l = Float32Array.of(0.5, 0.5);
    const r = Float32Array.of(-0.5, 0.25);
    const cap = captureFromChannels([l, r, Float32Array.of(9, 9)], 48000);
    expect(Array.from(cap.left)).toEqual([0.5, 0.5]);
    expect(Array.from(cap.right)).toEqual([-0.5, 0.25]);
    expect(cap.left).not.toBe(l);
  });

  it("refuses silence-less files and songs over the length limit", () => {
    expect(() => captureFromChannels([], 44100)).toThrow();
    const tooLong = new Float32Array(MASTER_IMPORT_MAX_SECONDS * 100 + 1);
    expect(() => captureFromChannels([tooLong], 100)).toThrow(/minutes/);
    expect(() => captureFromChannels([tooLong.subarray(1)], 100)).not.toThrow();
  });

  it("names the mastered file after the imported song", () => {
    expect(masterImportName("My Song (final).mp3")).toBe("My Song final");
    expect(masterImportName("???.wav")).toBe("imported-song");
  });

  it("keeps 48 kHz WAV files at 48 kHz and opens the rest at 44.1 kHz", () => {
    expect(masterImportRate(wavHeader(48000))).toBe(48000);
    expect(masterImportRate(wavHeader(96000))).toBe(44100);
    expect(masterImportRate(new ArrayBuffer(8))).toBe(44100);
  });
});
