import { describe, expect, it } from "vitest";
import {
  APP_IS_FREE,
  FREE_ACCESS_DAYS,
  PLAN_PRICES,
  TRIAL_DAYS,
  canMaster,
  canSave,
  canUseAi,
  planIdFor,
  planLevelOf,
  needsStartChoice,
  planTier,
  trialStatusLabel,
  type FreeAccessRow,
  type SubscriptionRow,
} from "./plan-tier";

const DAY = 86_400_000;
const now = new Date(2026, 10, 6, 12, 0, 0).getTime(); // local noon, Nov 6 2026
const sub = (
  status: string,
  endsInDays: number,
  price_id = "synclab_premium_monthly",
): SubscriptionRow => ({
  paddle_subscription_id: "sub_1",
  price_id,
  status,
  current_period_end: new Date(now + endsInDays * DAY).toISOString(),
  cancel_at_period_end: false,
});
const freeAccess = (endsInDays: number): FreeAccessRow => ({
  started_at: new Date(now - (FREE_ACCESS_DAYS - endsInDays) * DAY).toISOString(),
  ends_at: new Date(now + endsInDays * DAY).toISOString(),
});

describe("SYNCLAB is free", () => {
  it("the whole app is free", () => {
    expect(APP_IS_FREE).toBe(true);
  });

  it("an account with no card, trial or plan can save, export and master", () => {
    const r = planTier("someone@example.com", null, false, now);
    expect(r.tier).toBe("open");
    expect(canSave(r.tier)).toBe(true);
    expect(canMaster(r)).toBe(true);
  });

  it("the AI tools stay off for free accounts", () => {
    expect(canUseAi(planTier("someone@example.com", null, false, now))).toBe(false);
  });

  it("the AI tools stay with the founder and people already on Premium, not Pro", () => {
    expect(canUseAi(planTier("CBShivers@gmail.com", null, false, now))).toBe(true);
    expect(canUseAi(planTier("a@b.com", sub("active", 10), false, now))).toBe(true);
    expect(canUseAi(planTier("a@b.com", sub("active", 10, "synclab_monthly"), false, now))).toBe(
      false,
    );
  });

  it("nobody is asked to choose a trial or plan", () => {
    const r = planTier("someone@example.com", null, false, now);
    expect(needsStartChoice(r.tier, null, null)).toBe(false);
  });

  it("ended Free Access, ended or paused plans can still save, export and master", () => {
    for (const r of [
      planTier("a@b.com", null, false, now, freeAccess(-1)),
      planTier("a@b.com", sub("canceled", -1), false, now),
      planTier("a@b.com", sub("paused", 20), false, now),
    ]) {
      expect(canSave(r.tier)).toBe(true);
      expect(canMaster(r)).toBe(true);
    }
  });

  it("a person still paying for Pro keeps their plan card and can master", () => {
    const r = planTier("a@b.com", sub("active", 10, "synclab_monthly"), false, now);
    expect(r.tier).toBe("pro");
    expect(canMaster(r)).toBe(true);
  });
});

// The paid rules below only apply when the app is not free; they are kept for the day it is switched back.
describe.skipIf(APP_IS_FREE)("SYNCLAB plan", () => {
  it("Pro is $9.95 a month or $119.40 a year; Premium is $19.95 a month or $239.40 a year", () => {
    expect(PLAN_PRICES[planIdFor("pro", "monthly")].cents).toBe(995);
    expect(PLAN_PRICES[planIdFor("pro", "yearly")].cents).toBe(11940);
    expect(PLAN_PRICES[planIdFor("premium", "monthly")].cents).toBe(1995);
    expect(PLAN_PRICES[planIdFor("premium", "yearly")].cents).toBe(23940);
  });

  it("Pro has everything except the AI tools and mastering, paid or in its trial", () => {
    for (const price of ["synclab_monthly", "synclab_yearly"])
      for (const status of ["active", "trialing"]) {
        const r = planTier("a@b.com", sub(status, 10, price), false, now);
        expect(planLevelOf(sub(status, 10, price))).toBe("pro");
        expect(canSave(r.tier)).toBe(true);
        expect(canUseAi(r)).toBe(false);
        expect(canMaster(r)).toBe(false);
      }
  });

  it("Premium has everything, paid or in its trial", () => {
    for (const price of ["synclab_premium_monthly", "synclab_premium_yearly"])
      for (const status of ["active", "trialing"]) {
        const r = planTier("a@b.com", sub(status, 10, price), false, now);
        expect(canSave(r.tier)).toBe(true);
        expect(canUseAi(r)).toBe(true);
        expect(canMaster(r)).toBe(true);
      }
  });

  it("right after checkout only a Premium purchase unlocks AI and mastering", () => {
    expect(canMaster(planTier("a@b.com", null, true, now, null, "premium_yearly"))).toBe(true);
    expect(canMaster(planTier("a@b.com", null, true, now, null, "monthly"))).toBe(false);
    expect(canUseAi(planTier("a@b.com", null, true, now))).toBe(false);
  });

  it("an unknown price never unlocks Premium", () => {
    expect(canUseAi(planTier("a@b.com", sub("active", 10, "something_else"), false, now))).toBe(
      false,
    );
  });

  it("the Premium trial and Free Access both last 14 days", () => {
    expect(TRIAL_DAYS).toBe(14);
    expect(FREE_ACCESS_DAYS).toBe(14);
  });

  it("without a trial or plan the account is free and cannot save or use AI", () => {
    const r = planTier("someone@example.com", null, false, now);
    expect(r.tier).toBe("free");
    expect(canSave(r.tier)).toBe(false);
    expect(canUseAi(r)).toBe(false);
    expect(canMaster(r)).toBe(false);
  });

  it("Premium trial (card on file) can save, use AI and shows the days left", () => {
    const r = planTier("someone@example.com", sub("trialing", 10), false, now);
    expect(r.tier).toBe("trial");
    expect(r.trialDaysLeft).toBe(10);
    expect(canSave(r.tier)).toBe(true);
    expect(canUseAi(r)).toBe(true);
  });

  it("Free Access (no card) can save and export but not use AI or mastering", () => {
    const r = planTier("a@b.com", null, false, now, freeAccess(10));
    expect(r.tier).toBe("free_access");
    expect(r.trialDaysLeft).toBe(10);
    expect(canSave(r.tier)).toBe(true);
    expect(canUseAi(r)).toBe(false);
    expect(canMaster(r)).toBe(false);
  });

  it("Free Access ends after its 14 days and the account becomes free", () => {
    expect(planTier("a@b.com", null, false, now, freeAccess(-1)).tier).toBe("free");
  });

  it("a paid plan beats Free Access", () => {
    expect(planTier("a@b.com", sub("active", 20), false, now, freeAccess(5)).tier).toBe("pro");
  });

  it("a trial cancelled before day 14 keeps access until the trial ends, then becomes free", () => {
    expect(planTier("a@b.com", sub("canceled", 3), false, now).tier).not.toBe("free");
    expect(planTier("a@b.com", sub("canceled", -1), false, now).tier).toBe("free");
  });

  it("a paid Premium plan has AI", () => {
    const r = planTier("a@b.com", sub("active", 20), false, now);
    expect(r.tier).toBe("pro");
    expect(canUseAi(r)).toBe(true);
  });

  it("a paused subscription gives no access", () => {
    expect(planTier("a@b.com", sub("paused", 20), false, now).tier).toBe("free");
  });

  it("the founder account is never locked", () => {
    const r = planTier("CBShivers@gmail.com", null, false, now);
    expect(r.tier).toBe("founder");
    expect(canUseAi(r)).toBe(true);
    expect(canMaster(r)).toBe(true);
  });

  it("only brand-new accounts get the start choice", () => {
    expect(needsStartChoice("free", null, null)).toBe(true);
    expect(needsStartChoice("free", null, freeAccess(-3))).toBe(false);
    expect(needsStartChoice("free", sub("canceled", -1), null)).toBe(false);
  });
});

describe("trial countdown wording", () => {
  it("counts real calendar days", () => {
    expect(trialStatusLabel(now + 14 * DAY, now)).toBe("14 days remaining");
    expect(trialStatusLabel(now + 10 * DAY, now)).toBe("10 days remaining");
    expect(trialStatusLabel(now + 3 * DAY, now)).toBe("3 days remaining");
  });
  it("says tomorrow, today and expired honestly", () => {
    expect(trialStatusLabel(now + DAY, now)).toBe("Trial expires tomorrow");
    expect(trialStatusLabel(now + 2 * 3_600_000, now)).toBe("Trial ends today");
    expect(trialStatusLabel(now - 1, now)).toBe("Trial expired");
  });
});

describe("founder email list", () => {
  it("recognises both founder logins in any letter case and nobody else", async () => {
    const { isFounderEmail } = await import("./plan-tier");
    expect(isFounderEmail("CBShivers@gmail.com")).toBe(true);
    expect(isFounderEmail("christophershivers@synclabsapp.com")).toBe(true);
    expect(isFounderEmail("someone@gmail.com")).toBe(false);
    expect(isFounderEmail(null)).toBe(false);
  });
});
