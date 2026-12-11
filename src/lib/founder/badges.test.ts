import { describe, expect, it } from "vitest";
import { FIRST_LOOK_MS, badgeLabel, badgeSummary, badgeTotal, seenSince } from "./badges";

describe("founder number badges", () => {
  it("adds messages, sign-ins and new accounts into one number", () => {
    expect(badgeTotal({ messages: 2, logins: 5, accounts: 1 })).toBe(8);
  });
  it("shows nothing at zero and caps large numbers", () => {
    expect(badgeLabel(0)).toBe("");
    expect(badgeLabel(7)).toBe("7");
    expect(badgeLabel(250)).toBe("99+");
  });
  it("describes only what is new", () => {
    expect(badgeSummary({ messages: 1, logins: 0, accounts: 2 })).toBe(
      "1 message to read · 2 new accounts or purchases",
    );
  });
  it("counts from the last look, or the last day when never looked", () => {
    const now = Date.parse("2026-12-11T12:00:00Z");
    expect(seenSince("2026-12-10T08:00:00Z", now)).toBe("2026-12-10T08:00:00.000Z");
    expect(seenSince(null, now)).toBe(new Date(now - FIRST_LOOK_MS).toISOString());
  });
});
