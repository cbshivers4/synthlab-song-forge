import { describe, expect, it } from "vitest";
import {
  IDLE_MS,
  capToElapsed,
  clampBeat,
  countedSeconds,
  formatDuration,
  isVisitLive,
  joinsVisit,
  localDayKey,
  resumesVisit,
  summarizeVisits,
} from "./visits";
import { DEFAULT_NOTIFY_PREFS, wantsAlert } from "./notify-rules";

const at = (msAgo: number) => new Date(Date.now() - msAgo).toISOString();

describe("time in app", () => {
  it("one report can add at most 2 minutes", () => {
    expect(clampBeat(60)).toBe(60);
    expect(clampBeat(86_400)).toBe(120);
    expect(clampBeat(-5)).toBe(0);
  });
  it("a reload within 2 minutes continues the same visit", () => {
    expect(resumesVisit({ ended_at: at(60_000), last_seen_at: at(60_000) })).toBe(true);
    expect(resumesVisit({ ended_at: at(5 * 60_000), last_seen_at: at(5 * 60_000) })).toBe(false);
  });
  it("a visit silent for 5 minutes is no longer live", () => {
    expect(isVisitLive({ ended_at: null, last_seen_at: at(60_000) })).toBe(true);
    expect(isVisitLive({ ended_at: null, last_seen_at: at(6 * 60_000) })).toBe(false);
  });
  it("formats durations", () => {
    expect(formatDuration(45)).toBe("45 sec");
    expect(formatDuration(12 * 60)).toBe("12 min");
    expect(formatDuration(65 * 60)).toBe("1 h 05 min");
  });
});

describe("accurate time in app", () => {
  it("stops counting 5 minutes after the last touch, key or playing song", () => {
    const t0 = 1_000_000;
    // used the whole minute
    expect(countedSeconds(t0, t0 + 60_000, t0 + 59_000)).toBe(60);
    // left the app open for an hour: only the 5 minutes after the last activity count
    expect(countedSeconds(t0, t0 + 3_600_000, t0)).toBe(IDLE_MS / 1000);
    // idle since before this stretch began: nothing
    expect(countedSeconds(t0, t0 + 60_000, t0 - IDLE_MS - 1000)).toBe(0);
  });
  it("a visit never holds more time than has passed since it started", () => {
    const started = new Date(Date.now() - 100_000).toISOString();
    expect(capToElapsed(90, started)).toBe(90);
    // two windows reporting the same minutes
    expect(capToElapsed(200, started)).toBeLessThanOrEqual(103);
  });
  it("a second tab joins the open visit instead of starting another", () => {
    expect(joinsVisit({ ended_at: null, last_seen_at: at(30_000) })).toBe(true);
    expect(joinsVisit({ ended_at: null, last_seen_at: at(10 * 60_000) })).toBe(false);
    expect(joinsVisit({ ended_at: at(1000), last_seen_at: at(1000) })).toBe(false);
    expect(joinsVisit(null)).toBe(false);
  });
  it("today is the viewer's day, not the server's", () => {
    // 01:30 UTC on Dec 6 is still the evening of Dec 5 in Detroit (UTC-5 → offset 300)
    expect(localDayKey("2026-12-06T01:30:00Z", 300)).toBe("2026-12-05");
    expect(localDayKey("2026-12-06T01:30:00Z", 0)).toBe("2026-12-06");
  });
  it("totals skip empty page loads and the viewer's own time", () => {
    const now = new Date("2026-12-06T02:00:00Z").getTime();
    const row = (user: string, seconds: number, startedMinAgo: number, lenMin: number) => ({
      user_id: user,
      active_seconds: seconds,
      started_at: new Date(now - startedMinAgo * 60_000).toISOString(),
      last_seen_at: new Date(now - (startedMinAgo - lenMin) * 60_000).toISOString(),
      ended_at: new Date(now - (startedMinAgo - lenMin) * 60_000).toISOString(),
    });
    const s = summarizeVisits(
      [
        row("a", 0, 5, 0), // a page load that reported nothing
        row("a", 600, 60, 10),
        row("b", 300, 120, 5),
        row("me", 5000, 200, 100),
        row("b", 900, 60 * 24 * 2, 15), // two days ago
      ],
      { excludeUserId: "me", tzOffsetMinutes: 300, now },
    );
    // 600 + 300 + 900 over three real visits; the empty load does not drag the average down
    expect(s.averageVisit7d).toBe(600);
    expect(s.secondsToday).toBe(900);
    expect(s.lastVisit.get("a")).toBe(600);
    expect(s.secondsBy.get("b")).toBe(1200);
    expect(s.secondsBy.has("me")).toBe(false);
  });
});

describe("founder notification switches", () => {
  it("each kind follows its own switch", () => {
    const off = { ...DEFAULT_NOTIFY_PREFS, timeSpent: false };
    expect(wantsAlert("left", off)).toBe(false);
    expect(wantsAlert("sign_in", off)).toBe(true);
    expect(wantsAlert("message", { ...DEFAULT_NOTIFY_PREFS, messages: false })).toBe(false);
  });
  it("everything except desktop notifications is on by default", () => {
    expect(DEFAULT_NOTIFY_PREFS).toEqual({
      signIns: true,
      appOpens: true,
      timeSpent: true,
      messages: true,
      purchases: true,
      newAccounts: true,
      desktop: false,
    });
  });
});
