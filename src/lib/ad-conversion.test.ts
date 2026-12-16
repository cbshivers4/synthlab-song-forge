import { describe, expect, it } from "vitest";
import {
  AD_CLICK_MAX_AGE_MS,
  clickStillAttributable,
  isFirstPayment,
  paidValue,
  validGclid,
} from "./ad-conversion";

describe("Google Ads paid-subscription rules", () => {
  it("never counts starting a free trial as a purchase", () => {
    expect(isFirstPayment("trialing", null)).toBe(false);
    expect(isFirstPayment("trialing", "trialing")).toBe(false);
  });
  it("counts a trial that turns into a paid plan, and a plan paid at once", () => {
    expect(isFirstPayment("active", "trialing")).toBe(true);
    expect(isFirstPayment("active", null)).toBe(true);
  });
  it("does not count renewals, recoveries or cancellations again", () => {
    expect(isFirstPayment("active", "active")).toBe(false);
    expect(isFirstPayment("active", "past_due")).toBe(false);
    expect(isFirstPayment("canceled", "active")).toBe(false);
  });
  it("reports the plan prices the customer paid", () => {
    expect(paidValue("995")).toBe(9.95);
    expect(paidValue("1995")).toBe(19.95);
    expect(paidValue("23940")).toBe(239.4);
    expect(paidValue("0")).toBeUndefined();
    expect(paidValue(undefined)).toBeUndefined();
  });
  it("accepts only real-looking ad click codes", () => {
    expect(validGclid("Cj0KCQiA_abc-123XYZ")).toBe(true);
    expect(validGclid("short")).toBe(false);
    expect(validGclid("has space in it 12345")).toBe(false);
    expect(validGclid(null)).toBe(false);
  });
  it("only credits an ad click from the 90 days before the payment", () => {
    const paid = Date.parse("2026-12-16T00:00:00Z");
    expect(clickStillAttributable("2026-12-01T00:00:00Z", paid)).toBe(true);
    expect(
      clickStillAttributable(new Date(paid - AD_CLICK_MAX_AGE_MS - 1000).toISOString(), paid),
    ).toBe(false);
    expect(clickStillAttributable("2026-12-17T00:00:00Z", paid)).toBe(false);
  });
});
