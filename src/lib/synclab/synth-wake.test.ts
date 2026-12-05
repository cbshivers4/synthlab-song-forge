import { describe, expect, it } from "vitest";
import { defaultPatch } from "./presets";
import { wakePatch } from "./synth-wake";

const edit = <T>(list: T[], i: number, set: Partial<T>) =>
  list.map((x, j) => (j === i ? { ...x, ...set } : x));

describe("turning a control of a switched-off section switches it on", () => {
  it("an off oscillator comes on when its knob is turned", () => {
    const p = defaultPatch();
    expect(p.oscillators[2]?.on).toBe(false);
    const out = wakePatch(p, { oscillators: edit(p.oscillators, 2, { level: 0.7 }) });
    expect(out.oscillators?.[2]).toMatchObject({ on: true, level: 0.7 });
    expect(out.oscillators?.[3]?.on).toBe(false);
  });
  it("switching an oscillator off keeps it off", () => {
    const p = defaultPatch();
    const out = wakePatch(p, { oscillators: edit(p.oscillators, 0, { on: false }) });
    expect(out.oscillators?.[0]?.on).toBe(false);
  });
  it("pulse width on a square wave moves to the pulse wave so the knob is heard", () => {
    const p = defaultPatch();
    const out = wakePatch(p, { oscillators: edit(p.oscillators, 1, { pulseWidth: 0.2 }) });
    expect(out.oscillators?.[1]).toMatchObject({ wave: "pulse", pulseWidth: 0.2 });
  });
  it("an off LFO comes on when its rate or amount is turned", () => {
    const p = defaultPatch();
    const out = wakePatch(p, { lfos: edit(p.lfos, 1, { rate: 3 }) });
    expect(out.lfos?.[1]).toMatchObject({ on: true, rate: 3 });
    expect(out.lfos?.[0]?.on).toBe(false);
  });
  it("filter 2 comes on when its cutoff is turned, and stays off when switched off", () => {
    const p = defaultPatch();
    const f2 = p.filter2!;
    expect(wakePatch(p, { filter2: { ...f2, cutoff: 900 } }).filter2?.on).toBe(true);
    const on = { ...p, filter2: { ...f2, on: true } };
    expect(wakePatch(on, { filter2: { ...f2, on: false } }).filter2?.on).toBe(false);
  });
  it("echo feedback brings the echo in when it was fully off", () => {
    const p = defaultPatch();
    p.fx = { ...p.fx, delay: 0 };
    expect(wakePatch(p, { fx: { ...p.fx, delayFeedback: 0.6 } }).fx?.delay).toBe(0.25);
    const heard = { ...p, fx: { ...p.fx, delay: 0.4 } };
    expect(wakePatch(heard, { fx: { ...heard.fx, delayFeedback: 0.6 } }).fx?.delay).toBe(0.4);
  });
  it("a change to several oscillators at once (a loaded sound) wakes nothing", () => {
    const p = defaultPatch();
    const all = p.oscillators.map((o) => ({ ...o, level: 0.1 }));
    expect(wakePatch(p, { oscillators: all }).oscillators?.[2]?.on).toBe(false);
  });
});
