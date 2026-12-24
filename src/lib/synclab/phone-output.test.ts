import { describe, expect, it, vi } from "vitest";
import {
  audioLatencyHint,
  connectPhoneOutput,
  PHONE_AUDIO_BUFFER,
  PHONE_OUTPUT_KNEE,
  PHONE_CURVE_RANGE,
  PHONE_OUTPUT_CEILING,
  PHONE_OUTPUT_HEADROOM,
  PHONE_OUTPUT_LOWCUT,
  playbackScheduleAhead,
  phoneCeiling,
  phoneCeilingCurve,
  phoneOutputDevice,
  watchPhoneAudio,
  nextPhonePeak,
  phoneLevelFor,
  PHONE_LEVEL_TARGET,
} from "./phone-output";

describe("phone output protection", () => {
  it("applies only to phones, not desktop or Android tablets", () => {
    expect(phoneOutputDevice("Android 14; Pixel 8 Mobile Safari")).toBe(true);
    expect(phoneOutputDevice("iPhone OS 18 like Mac OS X")).toBe(true);
    expect(phoneOutputDevice("Windows NT 10.0 Chrome")).toBe(false);
    expect(phoneOutputDevice("Android 14; Tablet Safari")).toBe(false);
  });
  it("adds steady headroom and a ceiling only to the speaker branch", () => {
    const gain = { gain: { value: 1 }, connect: vi.fn() };
    const shaper = { curve: null as Float32Array | null, connect: vi.fn() };
    const lowcut = { type: "", frequency: { value: 0 }, Q: { value: 0 }, connect: vi.fn() };
    const createDynamicsCompressor = vi.fn();
    const ctx = {
      destination: {},
      createGain: () => gain,
      createWaveShaper: () => shaper,
      createBiquadFilter: () => lowcut,
      createDynamicsCompressor,
    };
    const source = { connect: vi.fn(), disconnect: vi.fn() };
    connectPhoneOutput(ctx as unknown as AudioContext, source as unknown as AudioNode);
    expect(PHONE_OUTPUT_HEADROOM).toBe(0.55);
    expect(gain.gain.value * PHONE_CURVE_RANGE).toBeCloseTo(0.55);
    expect(source.disconnect).toHaveBeenCalledExactlyOnceWith(ctx.destination);
    expect(source.connect).toHaveBeenCalledExactlyOnceWith(lowcut);
    expect(lowcut.type).toBe("highpass");
    expect(lowcut.frequency.value).toBe(PHONE_OUTPUT_LOWCUT);
    expect(lowcut.Q.value).toBe(-3);
    expect(lowcut.connect).toHaveBeenCalledExactlyOnceWith(gain);
    expect(gain.connect).toHaveBeenCalledExactlyOnceWith(shaper);
    expect(shaper.connect).toHaveBeenCalledExactlyOnceWith(ctx.destination);
    // Nothing that turns the song down and back up over time: that made the sound go in and out.
    expect(createDynamicsCompressor).not.toHaveBeenCalled();
  });
  it("gives phone playback more scheduling reserve without changing the desktop", () => {
    expect(playbackScheduleAhead(true)).toBe(0.6);
    expect(playbackScheduleAhead(false)).toBe(0.3);
  });
  it("leaves normal levels untouched and never lets the speaker reach full volume", () => {
    for (const level of [0, 0.1, -0.4, 0.8, -0.8]) expect(phoneCeiling(level)).toBe(level);
    for (const level of [0.9, 1, 1.7, 4, -1.2, -9]) {
      expect(Math.abs(phoneCeiling(level))).toBeLessThanOrEqual(PHONE_OUTPUT_CEILING);
      expect(Math.abs(phoneCeiling(level))).toBeGreaterThan(0.8);
    }
    expect(phoneCeiling(1.2)).toBeGreaterThan(phoneCeiling(0.9));
    const curve = phoneCeilingCurve(4097);
    expect(curve[2048]).toBe(0);
    expect(curve[4096]).toBeCloseTo(phoneCeiling(PHONE_CURVE_RANGE), 6);
    expect(curve[0]).toBeCloseTo(-curve[4096]!, 6);
    // Table point for a level of 0.5 (inside the untouched range) is exactly 0.5.
    expect(curve[2048 + 512]).toBeCloseTo(0.5, 6);
  });
  it("resumes a visible interrupted phone once without restarting its context", async () => {
    const ctx = Object.assign(new EventTarget(), {
      state: "interrupted",
      resume: vi.fn().mockResolvedValue(undefined),
    });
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
  it("phones keep a deeper sound buffer so drums and bass never run dry; computers stay instant", () => {
    expect(audioLatencyHint(false)).toBe("interactive");
    expect(audioLatencyHint(true)).toBe(PHONE_AUDIO_BUFFER);
    expect(PHONE_AUDIO_BUFFER).toBeGreaterThanOrEqual(0.04);
    expect(PHONE_AUDIO_BUFFER).toBeLessThanOrEqual(0.08);
  });
  it("a hot kick-and-bass mix is louder than before yet still passes unchanged", () => {
    const hotMixPeak = 1.45;
    expect(PHONE_OUTPUT_HEADROOM * hotMixPeak).toBeLessThanOrEqual(PHONE_OUTPUT_KNEE);
    expect(phoneCeiling(PHONE_OUTPUT_HEADROOM * hotMixPeak)).toBe(
      PHONE_OUTPUT_HEADROOM * hotMixPeak,
    );
    expect(PHONE_OUTPUT_HEADROOM).toBeGreaterThan(0.35);
  });
  it("turns a quiet song up and a hot one down so peaks sit just under the knee", () => {
    expect(phoneLevelFor(0.25)).toBeCloseTo(3);
    expect(phoneLevelFor(0.25) * 0.25).toBeLessThanOrEqual(PHONE_OUTPUT_KNEE);
    expect(phoneLevelFor(1.7) * 1.7).toBeCloseTo(PHONE_LEVEL_TARGET);
    // Never more than four times, however quiet, and never below 0.4.
    expect(phoneLevelFor(0.01)).toBe(4);
    expect(phoneLevelFor(9)).toBe(0.4);
  });
  it("remembers the loudest peak for seconds and ignores silence, so a kick never ducks the song", () => {
    expect(nextPhonePeak(0.5, 1.2)).toBe(1.2);
    // One look later (50 ms) with a quiet gap between kicks: barely changed.
    expect(nextPhonePeak(1.2, 0.2)).toBeGreaterThan(1.18);
    // Stopped or silent: kept exactly, so pressing Play again is not suddenly louder.
    expect(nextPhonePeak(1.2, 0)).toBe(1.2);
    let held = 1.2;
    for (let i = 0; i < 60; i++) held = nextPhonePeak(held, 0.1);
    expect(held).toBeCloseTo(0.6, 2);
  });
});

describe("phone loudness follower", () => {
  it("raises a quiet song gently, drops at once for a loud part and holds through silence", async () => {
    const { watchPhoneLevel } = await import("./phone-output");
    let peak = 0.1;
    const tap = {
      fftSize: 8,
      getFloatTimeDomainData: (w: Float32Array) => w.fill(0).set([peak, -peak / 2]),
    };
    const moves: { level: number; glide: number }[] = [];
    const headroom = {
      gain: {
        setTargetAtTime: (v: number, _t: number, glide: number) =>
          moves.push({ level: v * PHONE_CURVE_RANGE, glide }),
      },
    };
    let look = () => {};
    watchPhoneLevel(
      { currentTime: 0 } as BaseAudioContext,
      tap as unknown as AnalyserNode,
      headroom as unknown as GainNode,
      (fn) => ((look = fn), () => {}),
    );
    for (let i = 0; i < 400; i++) look();
    const quiet = moves.at(-1)!;
    expect(quiet.level).toBe(4);
    expect(moves.every((m, i) => i === 0 || m.level >= moves[i - 1]!.level)).toBe(true);
    expect(quiet.glide).toBeGreaterThan(0.1);
    peak = 1.5;
    look();
    expect(moves.at(-1)!.level).toBeCloseTo(0.5);
    expect(moves.at(-1)!.glide).toBeLessThan(0.05);
    const count = moves.length;
    peak = 0;
    for (let i = 0; i < 400; i++) look();
    expect(moves.length).toBe(count);
  });
});
