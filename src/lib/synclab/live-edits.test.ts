import { describe, expect, it } from "vitest";
import {
  REST_QUIET_MS,
  STREAM_HOLD_MS,
  STREAM_MIN_HOLD_MS,
  STREAM_QUIET_MS,
  liveEdits,
  pacedCommits,
} from "./smooth-control";

describe("liveEdits (heard now, drawn a moment later)", () => {
  it("shows the saved state with every waiting move applied, in order", () => {
    const edits = liveEdits<number[]>();
    const state = [1];
    expect(edits.view(state)).toBe(state);
    edits.add((v) => [...v, 2]);
    edits.add((v) => [...v, 3]);
    expect(edits.view(state)).toEqual([1, 2, 3]);
  });

  it("applies each waiting move once while the saved state is unchanged", () => {
    const edits = liveEdits<number>();
    let runs = 0;
    edits.add((v) => {
      runs += 1;
      return v + 1;
    });
    edits.view(0);
    edits.view(0);
    edits.add((v) => v + 10);
    expect(edits.view(0)).toBe(11);
    expect(runs).toBe(1);
  });

  it("re-applies waiting moves on top of an edit made elsewhere", () => {
    const edits = liveEdits<{ volume: number; name: string }>();
    edits.add((v) => ({ ...v, volume: 0.5 }));
    expect(edits.view({ volume: 1, name: "A" })).toEqual({ volume: 0.5, name: "A" });
    expect(edits.view({ volume: 1, name: "B" })).toEqual({ volume: 0.5, name: "B" });
  });

  it("hands the waiting moves over as one update and starts empty again", () => {
    const edits = liveEdits<number>();
    edits.add((v) => v + 1);
    edits.add((v) => v * 2);
    const commit = edits.take();
    expect(edits.size).toBe(0);
    expect(commit(3)).toBe(8);
    expect(edits.view(3)).toBe(3);
  });
});

describe("pacedCommits (one redraw at a time)", () => {
  const rig = () => {
    let time = 0;
    const frames: (() => void)[] = [];
    let timers: { run: () => void; at: number }[] = [];
    const braces: number[] = [];
    const commits = pacedCommits({
      frame: (run) => frames.push(run),
      now: () => time,
      later: (run, ms) => {
        const timer = { run, at: time + ms };
        timers.push(timer);
        return () => {
          timers = timers.filter((t) => t !== timer);
        };
      },
      before: (ms) => braces.push(ms),
    });
    return {
      commits,
      braces,
      frames,
      timers: () => timers,
      advance: (ms: number) => {
        time += ms;
        return time;
      },
      frame: () => frames.splice(0).forEach((run) => run()),
    };
  };

  it("draws a burst of 100 controller messages in one update", () => {
    const r = rig();
    let draws = 0;
    for (let i = 0; i < 100; i += 1) r.commits.add(() => (draws += 1));
    expect(draws).toBe(0);
    expect(r.frames).toHaveLength(1);
    r.frame();
    expect(draws).toBe(100);
  });

  it("rests as long as a slow redraw took before drawing again", () => {
    const r = rig();
    let draws = 0;
    r.commits.add(() => (draws += 1));
    r.frame(); // draws, then waits for the next frame to measure
    r.advance(120); // the redraw kept the page busy for 120 ms
    r.frame();
    r.commits.add(() => (draws += 1));
    expect(r.frames).toHaveLength(0);
    expect(r.timers()).toHaveLength(1);
    expect(r.timers()[0]!.at).toBe(240);
    r.advance(120);
    expect(r.braces).toEqual([]);
    r.timers()[0]!.run();
    r.frame();
    expect(draws).toBe(2);
    // The song clock was told to queue ahead for the slow redraw before it started.
    expect(r.braces).toEqual([120]);
  });

  it("while redraws are slow, a held on-screen control is drawn when the hand rests, not every move", () => {
    const r = rig();
    let draws = 0;
    r.commits.add(() => (draws += 1));
    r.frame();
    r.advance(50); // that redraw kept the page busy for 50 ms
    r.frame();
    // The hand keeps moving every 16 ms: no redraw is started in between…
    for (let i = 0; i < 8; i += 1) {
      r.advance(16);
      for (const t of r.timers().filter((x) => x.at <= r.advance(0))) t.run();
      r.commits.add(() => (draws += 1));
      expect(r.frames).toHaveLength(0);
    }
    expect(draws).toBe(1);
    // …until three times the redraw cost has passed, when everything waiting is drawn once.
    r.advance(40);
    r.timers()[0]!.run();
    r.frame();
    expect(draws).toBe(9);
  });

  it("draws on the very next frame when redraws are quick", () => {
    const r = rig();
    let draws = 0;
    r.commits.add(() => (draws += 1));
    r.frame();
    r.advance(8);
    r.frame();
    r.commits.add(() => (draws += 1));
    expect(r.timers()).toHaveLength(0);
    r.frame();
    expect(draws).toBe(2);
  });

  it("on a slow page, draws hardware moves when the hand rests, not between every message", () => {
    const r = rig();
    let draws = 0;
    r.commits.add(() => (draws += 1), true);
    r.timers()[0]!.run(); // the first move is drawn once the hand pauses
    r.frame();
    r.advance(100); // …and that redraw took 100 ms
    r.frame();
    r.advance(100); // rested
    // A fader sweep: a message every 10 ms for 200 ms.
    for (let i = 0; i < 20; i += 1) {
      r.commits.add(() => (draws += 1), true);
      r.advance(10);
      expect(r.frames).toHaveLength(0);
    }
    expect(draws).toBe(1);
    // (The first timer is the one already run above; the rig keeps fired timers listed.)
    expect(r.timers()).toHaveLength(2);
    // The hand stops: 60 ms after the last message the screen catches up in one redraw.
    expect(r.timers()[1]!.at).toBe(200 + 190 + STREAM_QUIET_MS);
    r.timers()[1]!.run();
    r.frame();
    expect(draws).toBe(21);
  });

  it("never leaves hardware moves undrawn longer than the hold time while the hand keeps moving", () => {
    const r = rig();
    let draws = 0;
    r.commits.add(() => (draws += 1), true);
    r.frame();
    r.advance(200);
    r.frame();
    r.advance(200);
    const start = 400;
    let fired = -1;
    for (let i = 0; i < 100 && fired < 0; i += 1) {
      r.commits.add(() => (draws += 1), true);
      r.advance(10);
      const due = r.timers().find((t) => t.at <= start + (i + 1) * 10);
      if (due) {
        due.run();
        fired = (i + 1) * 10;
      }
    }
    expect(fired).toBeGreaterThan(0);
    expect(fired).toBeLessThanOrEqual(STREAM_HOLD_MS + 10);
  });

  it("on a fast page too, a turning hardware knob is not redrawn for every message or frame", () => {
    const r = rig();
    let draws = 0;
    // A knob sweep: a message every 10 ms for 100 ms. Nothing is drawn in between.
    for (let i = 0; i < 10; i += 1) {
      r.commits.add(() => (draws += 1), true);
      r.advance(10);
      expect(r.frames).toHaveLength(0);
    }
    expect(draws).toBe(0);
    expect(r.timers()).toHaveLength(1);
    // Still turning: drawn once, a short hold after the first move.
    expect(r.timers()[0]!.at).toBeLessThanOrEqual(STREAM_MIN_HOLD_MS);
    r.timers()[0]!.run();
    r.frame();
    expect(draws).toBe(10);
  });

  it("a mixer fader sweep redraws the studio only after the hand rests", () => {
    const r = rig();
    let draws = 0;
    // One second of fader messages, 10 ms apart.
    for (let i = 0; i < 100; i += 1) {
      r.commits.add(() => (draws += 1), "rest");
      r.advance(10);
    }
    expect(draws).toBe(0);
    expect(r.frames).toHaveLength(0);
    expect(r.timers()).toHaveLength(1);
    expect(r.timers()[0]!.at).toBe(990 + REST_QUIET_MS);
    r.timers()[0]!.run();
    r.frame();
    expect(draws).toBe(100);
  });

  it("an on-screen edit is drawn on the next frame even while a controller move is held back", () => {
    const r = rig();
    let draws = 0;
    r.commits.add(() => (draws += 1), "rest");
    r.advance(10);
    r.commits.add(() => (draws += 1));
    expect(r.timers()).toHaveLength(0);
    r.frame();
    expect(draws).toBe(2);
  });
});
