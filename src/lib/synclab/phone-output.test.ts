import { describe, expect, it, vi } from "vitest";
import { connectPhoneOutput, phoneOutputDevice, PHONE_OUTPUT_HEADROOM, watchPhoneAudio } from "./phone-output";

describe("phone output protection", () => {
  it("applies only to phones, not desktop or Android tablets", () => {
    expect(phoneOutputDevice("Android 14; Pixel 8 Mobile Safari")).toBe(true);
    expect(phoneOutputDevice("iPhone OS 18 like Mac OS X")).toBe(true);
    expect(phoneOutputDevice("Windows NT 10.0 Chrome")).toBe(false);
    expect(phoneOutputDevice("Android 14; Tablet Safari")).toBe(false);
  });
  it("adds headroom and fast compression only to the speaker branch", () => {
    const gain = { gain: { value: 1 }, connect: vi.fn() };
    const compressor = {
      threshold: { value: 0 }, knee: { value: 0 }, ratio: { value: 0 },
      attack: { value: 0 }, release: { value: 0 }, connect: vi.fn(),
    };
    const ctx = { destination: {}, createGain: () => gain, createDynamicsCompressor: () => compressor };
    const source = { connect: vi.fn(), disconnect: vi.fn() };
    connectPhoneOutput(ctx as unknown as AudioContext, source as unknown as AudioNode);
    expect(PHONE_OUTPUT_HEADROOM).toBe(0.5);
    expect(gain.gain.value).toBe(0.5);
    expect(source.disconnect).toHaveBeenCalledExactlyOnceWith(ctx.destination);
    expect(source.connect).toHaveBeenCalledExactlyOnceWith(gain);
    expect(gain.connect).toHaveBeenCalledExactlyOnceWith(compressor);
    expect(compressor.connect).toHaveBeenCalledExactlyOnceWith(ctx.destination);
    expect(compressor.threshold.value).toBe(-6);
    expect(compressor.attack.value).toBe(0.003);
    expect(compressor.ratio.value).toBe(20);
  });
  it("resumes a visible interrupted phone once without restarting its context", async () => {
    const ctx = Object.assign(new EventTarget(), { state: "interrupted", resume: vi.fn().mockResolvedValue(undefined) });
    const off = watchPhoneAudio(ctx as unknown as AudioContext, () => true);
    ctx.dispatchEvent(new Event("statechange"));
    ctx.dispatchEvent(new Event("statechange"));
    expect(ctx.resume).toHaveBeenCalledOnce();
    await Promise.resolve();
    off();
    ctx.dispatchEvent(new Event("statechange"));
    expect(ctx.resume).toHaveBeenCalledOnce();
  });
  it("does not fight background suspension, closed audio or a running context", () => {
    const ctx = Object.assign(new EventTarget(), { state: "suspended", resume: vi.fn() });
    watchPhoneAudio(ctx as unknown as AudioContext, () => false);
    ctx.dispatchEvent(new Event("statechange"));
    expect(ctx.resume).not.toHaveBeenCalled();
    watchPhoneAudio(ctx as unknown as AudioContext, () => true);
    for (const state of ["running", "closed"]) {
      ctx.state = state;
      ctx.dispatchEvent(new Event("statechange"));
    }
    expect(ctx.resume).not.toHaveBeenCalled();
  });
});