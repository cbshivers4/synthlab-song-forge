import { describe, expect, it } from "vitest";
import {
  FREE_MS,
  MAX_AHEAD,
  MAX_STALL_AHEAD,
  MAX_REST_MS,
  WHEEL_SETTLE_MS,
  BRACE_MS,
  EDIT_BRACE_MS,
  braceAfterEdit,
  braceForStall,
  editApplied,
  shouldBraceClick,
  onBrace,
  restAfter,
  scheduleAhead,
  trackStall,
  wheelMayTurn,
} from "./smooth-control";

describe("held controls leave the page time to keep the song running", () => {
  it("sends every frame while updates are cheap", () => {
    expect(restAfter(8)).toBe(0);
    expect(restAfter(FREE_MS)).toBe(0);
  });
  it("rests as long as an expensive update took, up to a cap", () => {
    expect(restAfter(120)).toBe(120);
    expect(restAfter(2000)).toBe(MAX_REST_MS);
  });
});

describe("playback queues further ahead when the page stalls", () => {
  it("keeps the normal look-ahead while nothing stalls", () => {
    expect(scheduleAhead(0.3, 0)).toBe(0.3);
  });
  it("covers a stall longer than the normal look-ahead", () => {
    expect(scheduleAhead(0.3, 400)).toBeGreaterThan(0.3 + 0.4);
  });
  it("never queues more than the cap", () => {
    expect(scheduleAhead(0.3, 60_000)).toBe(MAX_STALL_AHEAD);
  });
  it("remembers a stall, then lets it fade", () => {
    let stall = trackStall(0, 400);
    expect(stall).toBe(400);
    for (let i = 0; i < 200; i++) stall = trackStall(stall, 0);
    expect(stall).toBeLessThan(10);
  });
});

describe("scrolling past a knob does not turn it", () => {
  it("ignores the wheel right after something else scrolled", () => {
    expect(wheelMayTurn(1000, 900)).toBe(false);
  });
  it("turns once scrolling has stopped", () => {
    expect(wheelMayTurn(1000 + WHEEL_SETTLE_MS + 1, 1000)).toBe(true);
  });
});

describe("playback queues ahead before a screen opens", () => {
  it("runs every playing scheduler with a full look-ahead, then returns to normal", () => {
    const seen: number[] = [];
    const off = onBrace(() => seen.push(scheduleAhead(0.3, trackStall(0, 0))));
    braceForStall();
    expect(seen).toEqual([MAX_AHEAD]);
    expect(trackStall(0, 0)).toBe(0);
    off();
    braceForStall();
    expect(seen).toHaveLength(1);
  });
  it("assumes a stall longer than opening the mixer takes", () => {
    expect(BRACE_MS).toBeGreaterThanOrEqual(800);
  });
});

describe("shouldBraceClick", () => {
  const el = (matches: string[]) => ({
    closest: (selector: string) =>
      selector.split(",").some((part) => matches.includes(part.trim())) ? {} : null,
  });
  it("braces buttons on the mixer and inside menus or windows", () => {
    expect(shouldBraceClick(el(["button", ".mx-console"]))).toBe(true);
    expect(shouldBraceClick(el(['[role="menuitem"]', '[role="menu"]']))).toBe(true);
    expect(shouldBraceClick(el(["button", '[role="dialog"]']))).toBe(true);
  });
  it("never braces knobs, faders or buttons elsewhere", () => {
    expect(shouldBraceClick(el(["button", '[role="slider"]', ".mx-console"]))).toBe(false);
    expect(shouldBraceClick(el(["button"]))).toBe(false);
    expect(shouldBraceClick(el([".mx-console"]))).toBe(false);
    expect(shouldBraceClick(null)).toBe(false);
  });
});

describe("an edit to the beat is heard promptly", () => {
  it("queues ahead only after the edit has landed, never before", () => {
    const seen: string[] = [];
    const off = onBrace(() => seen.push("queue"));
    braceAfterEdit(EDIT_BRACE_MS);
    seen.push("edit lands");
    editApplied();
    editApplied();
    off();
    expect(seen).toEqual(["edit lands", "queue"]);
  });
  it("queues a step edit far less ahead than opening a screen", () => {
    const seen: number[] = [];
    const off = onBrace(() => seen.push(scheduleAhead(0.3, 0)));
    braceAfterEdit(EDIT_BRACE_MS);
    editApplied();
    braceForStall();
    off();
    expect(seen[0]).toBeLessThanOrEqual(0.6);
    expect(seen[1]).toBe(MAX_AHEAD);
  });
  it("does not keep the longer look-ahead after the queue was filled", () => {
    let stall = 0;
    const off = onBrace(() => {
      stall = trackStall(stall, 0);
    });
    braceForStall();
    off();
    expect(stall).toBe(0);
    expect(scheduleAhead(0.3, stall)).toBe(0.3);
  });
  it("still queues when an edit changed nothing on screen", async () => {
    let runs = 0;
    const off = onBrace(() => runs++);
    braceAfterEdit();
    await new Promise((r) => setTimeout(r, 5));
    off();
    expect(runs).toBe(1);
  });
  it("leaves step cells to brace after their own edit", () => {
    const el = {
      closest: (s: string) =>
        s.includes("[data-song-edit]") || s.includes("button") || s.includes('[role="dialog"]')
          ? {}
          : null,
    };
    expect(shouldBraceClick(el)).toBe(false);
  });
});
