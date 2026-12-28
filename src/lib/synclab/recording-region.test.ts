import { afterEach, describe, expect, it } from "vitest";
import {
  atSongEnd,
  boundedRegions,
  holdSongOpen,
  nextPlayStep,
  capturedNote,
  isLoopWrap,
  loopKeepsRecording,
  loopRegion,
  nudgeLoopEnd,
  snapRecordedStep,
} from "./recording-region";
import { unrollNotes } from "./note-cuts";
import { setBeatsPerBar, stepsPerBar } from "./timebase";
describe("loop end controls", () => {
  afterEach(() => setBeatsPerBar(4));
  it("extends a four-bar song when END is moved to five and then eight bars", () => {
    setBeatsPerBar(4);
    let tp = { bars: 4, loopStart: 0, loopEnd: 64 };
    tp = { ...tp, ...nudgeLoopEnd(tp, 16) };
    expect(tp).toEqual({ bars: 5, loopStart: 0, loopEnd: 80 });
    for (let i = 0; i < 3; i++) tp = { ...tp, ...nudgeLoopEnd(tp, 16) };
    expect(tp).toEqual({ bars: 8, loopStart: 0, loopEnd: 128 });
  });
  it("moves an end inside a longer song without shortening the song", () => {
    expect(nudgeLoopEnd({ bars: 16, loopStart: 16, loopEnd: 64 }, 16)).toEqual({
      bars: 16,
      loopEnd: 80,
    });
    expect(nudgeLoopEnd({ bars: 8, loopStart: 16, loopEnd: 128 }, -16)).toEqual({
      bars: 8,
      loopEnd: 112,
    });
  });
  it("keeps at least one bar after START and respects the 512-bar maximum", () => {
    expect(nudgeLoopEnd({ bars: 4, loopStart: 48, loopEnd: 64 }, -16)).toEqual({
      bars: 4,
      loopEnd: 64,
    });
    expect(nudgeLoopEnd({ bars: 512, loopStart: 0, loopEnd: 8192 }, 16)).toEqual({
      bars: 512,
      loopEnd: 8192,
    });
  });
  it("extends by one whole bar in 3/4, including a song with no explicit end", () => {
    setBeatsPerBar(3);
    expect(nudgeLoopEnd({ bars: 4, loopStart: 0 }, stepsPerBar())).toEqual({
      bars: 5,
      loopEnd: 60,
    });
  });
  it("lets ruler arrows extend the song a step at a time without changing short loops", () => {
    setBeatsPerBar(4);
    expect(nudgeLoopEnd({ bars: 4, loopStart: 0, loopEnd: 64 }, 1, 1)).toEqual({
      bars: 5,
      loopEnd: 65,
    });
    expect(nudgeLoopEnd({ bars: 4, loopStart: 60, loopEnd: 62 }, -1, 1)).toEqual({
      bars: 4,
      loopEnd: 61,
    });
  });
});
describe("loop recording", () => {
  const bounds: [number, number] = [16, 32];
  const note = { id: "live", step: 20, length: 1, pitch: 60, velocity: 0.9 };
  it("displays a live captured note only once", () => {
    const n = capturedNote(note, bounds);
    expect(n).not.toBeNull();
    expect(unrollNotes(n ? [n] : [], 16, 64).map((n) => n.step)).toEqual([20]);
  });
  it("rejects manual notes outside markers and trims crossing notes", () => {
    expect(capturedNote({ ...note, step: 15 }, bounds)).toBeNull();
    expect(capturedNote({ ...note, step: 32 }, bounds)).toBeNull();
    expect(capturedNote({ ...note, step: 31.5, length: 4 }, bounds)?.length).toBe(0.5);
  });
  it("bounds drum parts and cuts to markers", () => {
    expect(
      boundedRegions(
        [
          [0, 24],
          [24, 64],
        ],
        bounds,
      ),
    ).toEqual([
      [16, 24],
      [24, 32],
    ]);
    expect(loopRegion({ bars: 4, loopStart: 16, loopEnd: 32 })).toEqual(bounds);
  });
});
describe("snap recorded notes", () => {
  it("moves a slightly late or early note onto the nearest 1/16 line", () => {
    expect(snapRecordedStep(16.3, 1, [16, 32], true)).toBe(16);
    expect(snapRecordedStep(19.7, 1, [16, 32], true)).toBe(20);
  });
  it("uses a coarser grid when chosen", () => {
    expect(snapRecordedStep(17.6, 4, [16, 32], true)).toBe(16);
    expect(snapRecordedStep(18.2, 4, [16, 32], true)).toBe(20);
  });
  it("wraps a note played just before the loop end to the loop start", () => {
    expect(snapRecordedStep(31.8, 1, [16, 32], true)).toBe(16);
  });
  it("never snaps before the recorded region", () => {
    expect(snapRecordedStep(15.9, 4, [16, 32], true)).toBe(16);
  });
});

describe("stopping at the loop end", () => {
  const rec = { mic: false, print: false, synth: false };
  it("Replace ends a synth, drum or microphone take at the loop end", () => {
    const tp = { overdub: false, replace: true };
    expect(loopKeepsRecording(tp, { ...rec, synth: true })).toBe(false);
    expect(loopKeepsRecording(tp, { ...rec, print: true })).toBe(false);
    expect(loopKeepsRecording(tp, { ...rec, mic: true })).toBe(false);
  });
  it("Overdub keeps synth and microphone takes going round the loop", () => {
    const tp = { overdub: true, replace: false };
    expect(loopKeepsRecording(tp, { ...rec, synth: true })).toBe(true);
    expect(loopKeepsRecording(tp, { ...rec, mic: true })).toBe(true);
  });
  it("a printed drum take ends at the loop end even in Overdub", () => {
    expect(
      loopKeepsRecording({ overdub: true, replace: false }, { ...rec, print: true, synth: true }),
    ).toBe(false);
  });
  it("the wrap is the loop start right after the last loop step", () => {
    const tp = { bars: 8, loop: true, loopStart: 0, loopEnd: 64 };
    expect(isLoopWrap(63, 0, tp)).toBe(true);
    expect(isLoopWrap(null, 0, tp)).toBe(false);
    expect(isLoopWrap(10, 11, tp)).toBe(false);
    expect(isLoopWrap(63, 0, { ...tp, loop: false })).toBe(false);
  });
});

describe("trying parts with Loop off", () => {
  afterEach(() => {
    holdSongOpen(false);
    holdSongOpen(false, "preview");
  });
  it("the song goes round instead of ending while parts are being tried", () => {
    const tp = { bars: 4, loop: false };
    const total = 4 * stepsPerBar();
    expect(atSongEnd(total, tp)).toBe(true);
    expect(nextPlayStep(total - 1, tp)).toBe(total);
    holdSongOpen(true);
    expect(atSongEnd(total, tp)).toBe(false);
    expect(nextPlayStep(total - 1, tp)).toBe(0);
    holdSongOpen(false);
    expect(atSongEnd(total, tp)).toBe(true);
  });
  it("one tool letting go does not end another tool's audition", () => {
    const tp = { bars: 4, loop: false };
    const total = 4 * stepsPerBar();
    holdSongOpen(true);
    holdSongOpen(true, "preview");
    holdSongOpen(false);
    expect(atSongEnd(total, tp)).toBe(false);
    holdSongOpen(false, "preview");
    expect(atSongEnd(total, tp)).toBe(true);
  });
});
