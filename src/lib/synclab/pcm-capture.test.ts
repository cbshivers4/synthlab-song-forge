import { describe, expect, it } from "vitest";
import { joinChunks, pcmWavBytes, sameSignal } from "./pcm-capture";

const read24 = (b: Uint8Array, o: number) => {
  const n = b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16);
  return n & 0x800000 ? n - 0x1000000 : n;
};

describe("lossless recording", () => {
  it("keeps a very quiet signal that 16-bit would flatten", () => {
    // a take 60 dB down, like a phone microphone with no preamp
    const quiet = Float32Array.from({ length: 64 }, (_, i) => 0.001 * Math.sin(i / 3));
    const bytes = pcmWavBytes([quiet], 48000, 24);
    let worst = 0;
    for (let i = 0; i < quiet.length; i++)
      worst = Math.max(worst, Math.abs(read24(bytes, 44 + i * 3) / 8388607 - quiet[i]!));
    // within one 24-bit step: more than 100 dB below the signal's own level is untouched
    expect(worst).toBeLessThan(1 / 8388607);
  });

  it("writes a valid mono or stereo header", () => {
    const l = new Float32Array([0, 0.5, -0.5, 1]);
    const mono = pcmWavBytes([l], 44100, 24);
    const stereo = pcmWavBytes([l, l], 44100, 16);
    const v = new DataView(mono.buffer);
    expect(String.fromCharCode(...mono.slice(0, 4))).toBe("RIFF");
    expect(v.getUint16(22, true)).toBe(1);
    expect(v.getUint32(24, true)).toBe(44100);
    expect(v.getUint16(34, true)).toBe(24);
    expect(mono.length).toBe(44 + 4 * 3);
    expect(new DataView(stereo.buffer).getUint16(22, true)).toBe(2);
    expect(stereo.length).toBe(44 + 4 * 2 * 2);
  });

  it("clamps overloads instead of wrapping them round", () => {
    const bytes = pcmWavBytes([new Float32Array([2, -2])], 48000, 24);
    expect(read24(bytes, 44)).toBe(8388607);
    expect(read24(bytes, 47)).toBe(-8388607);
  });

  it("joins captured blocks in order without losing frames", () => {
    const out = joinChunks([new Float32Array([1, 2]), new Float32Array([3]), new Float32Array(0)]);
    expect(Array.from(out)).toEqual([1, 2, 3]);
  });

  it("tells a mono microphone from real stereo", () => {
    const a = new Float32Array([0.1, 0.2]);
    expect(sameSignal(a, new Float32Array([0.1, 0.2]))).toBe(true);
    expect(sameSignal(a, new Float32Array([0.1, 0.25]))).toBe(false);
  });
});
