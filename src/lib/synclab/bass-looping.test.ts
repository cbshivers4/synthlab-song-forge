import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ctx: { currentTime: 0 },
  playNote: vi.fn(),
  silenceChannels: vi.fn(),
  song: null as {
    step: number;
    time: number;
    dur: number;
    loopRange?: readonly [number, number];
  } | null,
  transport: { playing: false, loop: false },
  setTransport: vi.fn(),
  togglePlay: vi.fn(),
  stop: vi.fn(),
  removeTrack: vi.fn(),
  updateTrack: vi.fn(),
}));

vi.mock("react", () => ({
  useRef: (current: unknown) => ({ current }),
  useState: (initial: unknown) => [initial, vi.fn()],
  useCallback: (callback: unknown) => callback,
  useEffect: vi.fn(),
}));
vi.mock("./audio-engine", () => ({
  getEngine: () => ({
    ctx: mocks.ctx,
    init: () => mocks.ctx,
    playNote: mocks.playNote,
    silenceChannels: mocks.silenceChannels,
  }),
}));
vi.mock("./song-clock", () => ({ activeSongClock: () => mocks.song }));
vi.mock("@/lib/synclab/store", () => ({ useStudio: () => mocks }));

import { useLoopPreview } from "./use-loop-preview";
import { usePreviewTrack } from "./use-preview-track";
import { applyPreset } from "./presets";
import { setSongParts } from "./song-arranger";

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  mocks.ctx.currentTime = 0;
  mocks.song = null;
  mocks.transport = { playing: false, loop: false };
});
afterEach(() => {
  setSongParts([]);
  vi.useRealTimers();
});

describe("Bass Generator loops until Stop", () => {
  it.each([-12, 12])(
    "Run pattern follows a bridge shift of %i and returns to its original octave",
    (shift) => {
      const run = useLoopPreview();
      setSongParts([
        { id: "bridge", name: "BRIDGE", start: 16, length: 16, color: "grey", transpose: shift },
      ]);
      mocks.song = { step: 0, time: 0, dur: 0.125 };
      run.play(
        {
          notes: [{ step: 0, pitch: 60, length: 1, velocity: 0.8 }],
          steps: 4,
          patch: applyPreset("Init Saw"),
        },
        120,
      );
      for (let tick = 1; tick <= 200; tick++) {
        mocks.ctx.currentTime = tick * 0.025;
        const step = Math.floor(mocks.ctx.currentTime / 0.125);
        mocks.song = { step, time: step * 0.125, dur: 0.125 };
        vi.advanceTimersByTime(25);
      }
      const calls = mocks.playNote.mock.calls;
      expect(calls.length).toBeGreaterThan(5);
      for (const call of calls) {
        const when = Number(call[5]);
        expect(call[2]).toBe(when >= 2 && when < 4 ? 60 + shift : 60);
      }
      run.stop();
    },
  );

  it("keeps standalone Run pattern at its chosen octave even with a bridge in the arrangement", () => {
    setSongParts([
      { id: "bridge", name: "BRIDGE", start: 0, length: 16, color: "grey", transpose: 12 },
    ]);
    const run = useLoopPreview();
    run.play({ notes: [{ step: 0, pitch: 60, length: 1, velocity: 1 }], steps: 4 }, 120);
    expect(mocks.playNote.mock.calls[0]?.[2]).toBe(60);
    run.stop();
  });

  it("retains the bridge octave when a held generator sound is replaced", () => {
    setSongParts([
      { id: "bridge", name: "BRIDGE", start: 16, length: 16, color: "grey", transpose: 12 },
    ]);
    mocks.song = { step: 16, time: 0, dur: 0.125 };
    const run = useLoopPreview();
    const notes = [{ step: 0, pitch: 60, length: 16, velocity: 1 }];
    run.play({ notes, steps: 16, patch: applyPreset("Init Saw") }, 120);
    mocks.ctx.currentTime = 0.75;
    mocks.song = { step: 22, time: 0.75, dur: 0.125 };
    vi.advanceTimersByTime(750);
    mocks.playNote.mockClear();
    run.play({ notes, steps: 16, patch: applyPreset("Init Sine") }, 120);
    expect(mocks.playNote.mock.calls[0]?.[2]).toBe(72);
    run.stop();
  });

  it("uses the bridge octave at a song loop wrap even when the note is queued before the wrap", () => {
    setSongParts([
      { id: "bridge", name: "BRIDGE", start: 0, length: 4, color: "grey", transpose: 12 },
    ]);
    const run = useLoopPreview();
    mocks.song = { step: 15, time: 0, dur: 0.125, loopRange: [0, 16] };
    run.play({ notes: [{ step: 0, pitch: 60, length: 1, velocity: 1 }], steps: 4 }, 120);
    mocks.ctx.currentTime = 0.05;
    vi.advanceTimersByTime(50);
    expect(mocks.playNote.mock.calls[0]?.[5]).toBeCloseTo(0.127);
    expect(mocks.playNote.mock.calls[0]?.[2]).toBe(72);
    run.stop();
  });
  it("changes a sustained preset immediately without resetting the loop clock", () => {
    const run = useLoopPreview();
    const notes = [{ step: 0, pitch: 60, length: 16, velocity: 0.8 }];
    run.play({ notes, steps: 16, patch: applyPreset("Init Saw") }, 120);
    mocks.ctx.currentTime = 0.75;
    vi.advanceTimersByTime(750);
    const phase = run.phase();
    mocks.playNote.mockClear();
    const patch = applyPreset("Init Sine");
    run.play({ notes, steps: 16, patch }, 120);
    expect(mocks.silenceChannels).toHaveBeenCalledExactlyOnceWith(["bassgen-run"]);
    expect(mocks.playNote).toHaveBeenCalledOnce();
    const call = mocks.playNote.mock.calls[0];
    expect(call?.[1]).toBe(patch);
    expect(call?.[2]).toBe(60);
    expect(call?.[5]).toBeCloseTo(0.752);
    expect(call?.[3]).toBeCloseTo(1.28);
    expect(run.phase()).toBeCloseTo(phase ?? -1);
    run.stop();
  });

  it("uses changed chord notes immediately and preserves intentional rests", () => {
    const run = useLoopPreview();
    const patch = applyPreset("Init Saw");
    run.play({ notes: [{ step: 0, pitch: 60, length: 16, velocity: 0.8 }], steps: 16, patch }, 120);
    mocks.ctx.currentTime = 0.75;
    vi.advanceTimersByTime(750);
    mocks.playNote.mockClear();
    run.play(
      {
        notes: [60, 64, 67].map((pitch) => ({ step: 0, pitch, length: 16, velocity: 0.8 })),
        steps: 16,
        patch,
      },
      120,
    );
    expect(mocks.playNote.mock.calls.map((call) => call[2])).toEqual([60, 64, 67]);
    mocks.playNote.mockClear();
    run.play({ notes: [{ step: 12, pitch: 72, length: 1, velocity: 0.8 }], steps: 16, patch }, 120);
    expect(mocks.playNote).not.toHaveBeenCalled();
    run.stop();
  });

  it("does not retrigger unchanged notes on a repeated render", () => {
    const run = useLoopPreview();
    const pattern = {
      notes: [{ step: 0, pitch: 60, length: 16, velocity: 0.8 }],
      steps: 16,
      patch: applyPreset("Init Saw"),
    };
    run.play(pattern, 120);
    mocks.playNote.mockClear();
    run.play({ ...pattern }, 120);
    expect(mocks.playNote).not.toHaveBeenCalled();
    expect(mocks.silenceChannels).not.toHaveBeenCalled();
    run.stop();
  });

  it("continues scheduling through eight song loop wraps and cancels on Stop", () => {
    const run = useLoopPreview();
    const dur = 0.125;
    mocks.song = { step: 0, time: 0, dur };
    run.play(
      {
        notes: [{ step: 0, pitch: 36, length: 1, velocity: 0.8 }],
        steps: 16,
        patch: applyPreset("Init Saw"),
      },
      120,
    );
    for (let tick = 1; tick <= 640; tick++) {
      mocks.ctx.currentTime = tick * 0.025;
      const step = Math.floor(mocks.ctx.currentTime / dur);
      mocks.song = { step: step % 16, time: step * dur, dur };
      vi.advanceTimersByTime(25);
    }
    // The song's first downbeat has passed: notes at 2, 4, ... 16 seconds.
    expect(mocks.playNote).toHaveBeenCalledTimes(8);
    expect(mocks.playNote.mock.calls.at(-1)?.[5]).toBeCloseTo(16.002);
    run.stop();
    expect(mocks.silenceChannels).toHaveBeenCalledWith(["bassgen-run"]);
    mocks.ctx.currentTime += 4;
    vi.advanceTimersByTime(4000);
    expect(mocks.playNote).toHaveBeenCalledTimes(8);
  });

  it("enables looping for Preview with song and restores it on Stop", () => {
    const preview = usePreviewTrack({ loopUntilStop: true });
    preview.start(() => "bass-preview");
    expect(mocks.setTransport).toHaveBeenCalledExactlyOnceWith({ loop: true });
    expect(mocks.togglePlay).toHaveBeenCalledOnce();
    preview.stop();
    expect(mocks.setTransport).toHaveBeenLastCalledWith({ loop: false });
    expect(mocks.removeTrack).toHaveBeenCalledWith("bass-preview");
    expect(mocks.stop).toHaveBeenCalledOnce();
  });

  it("preserves an already enabled song loop when the bassline is kept", () => {
    mocks.transport = { playing: true, loop: true };
    const preview = usePreviewTrack({ loopUntilStop: true });
    preview.start(() => "bass-preview");
    expect(preview.keep("Bassline")).toBe(true);
    expect(mocks.setTransport).toHaveBeenLastCalledWith({ loop: true });
    expect(mocks.stop).not.toHaveBeenCalled();
  });

  it("does not change transport looping for other generators", () => {
    const preview = usePreviewTrack();
    preview.start(() => "other-preview");
    preview.stop();
    expect(mocks.setTransport).not.toHaveBeenCalled();
  });
});
