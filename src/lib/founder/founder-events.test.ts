import { describe, expect, it } from "vitest";
import { founderEventAlert, missedSince, purchaseEvent } from "./founder-events";
import { DEFAULT_NOTIFY_PREFS, wantsAlert } from "./notify-rules";

describe("founder purchase and account alerts", () => {
  it("tells the founder about a trial start and about money arriving, once each", () => {
    expect(purchaseEvent("trialing", null, "premium_monthly")?.kind).toBe("trial");
    expect(purchaseEvent("active", null, "premium_yearly")).toEqual({
      kind: "purchase",
      detail: "Premium yearly purchased",
    });
    expect(purchaseEvent("active", "trialing", "premium_monthly")?.kind).toBe("purchase");
  });
  it("stays quiet for renewals, failed payments and cancellations", () => {
    expect(purchaseEvent("active", "active", "premium_monthly")).toBeNull();
    expect(purchaseEvent("past_due", "active", "premium_monthly")).toBeNull();
    expect(purchaseEvent("active", "past_due", "premium_monthly")).toBeNull();
    expect(purchaseEvent("canceled", "active", "premium_monthly")).toBeNull();
  });
  it("words each pop-up by what happened", () => {
    expect(
      founderEventAlert({ kind: "new_account", name: "Ana", email: "a@x.com", detail: "Detroit" }),
    ).toEqual({ title: "Ana created an account", description: "a@x.com · Detroit" });
    expect(
      founderEventAlert({ kind: "purchase", name: "", email: "b@x.com", detail: "" }).title,
    ).toBe("b@x.com made a purchase");
  });
  it("purchases and new accounts are on by default and switch off separately", () => {
    expect(wantsAlert("purchase", DEFAULT_NOTIFY_PREFS)).toBe(true);
    expect(wantsAlert("new_account", DEFAULT_NOTIFY_PREFS)).toBe(true);
    const off = { ...DEFAULT_NOTIFY_PREFS, purchases: false };
    expect(wantsAlert("purchase", off)).toBe(false);
    expect(wantsAlert("new_account", off)).toBe(true);
  });
  it("shows only what arrived since the founder last had the app open, oldest first", () => {
    const rows = [
      { id: 3, created_at: "2026-12-10T12:00:00Z" },
      { id: 1, created_at: "2026-12-10T08:00:00Z" },
      { id: 2, created_at: "2026-12-10T10:00:00Z" },
    ];
    expect(missedSince(rows, "2026-12-10T09:00:00Z").map((r) => r.id)).toEqual([2, 3]);
    expect(missedSince(rows, null)).toEqual([]);
  });
});
