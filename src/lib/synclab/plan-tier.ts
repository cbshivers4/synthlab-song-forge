/**
 * Plan rules (no React, so they can be tested):
 * - While APP_IS_FREE is on (owner's decision, Dec 28 2026) every account can save, export
 *   and master, with no card and no time limit. The AI tools are the one exception: they
 *   stay with founders and people who already have a Premium plan. The rules
 *   below describe the paid setup that returns if the switch is turned off, and they still
 *   decide what a person with an existing subscription sees in Settings → Account.
 * - Founder accounts: everything, free forever.
 * - Free Access: 14 days, no card. Save, export and master — no AI tools. Once per account,
 *   started on the server (free_access_trials), so the device clock can't extend it.
 * - Free Access never includes AI tools or mastering.
 * - Two paid plans, each monthly or yearly, each starting with a 14-day card trial
 *   (Paddle price trial; nothing is charged before the trial end date):
 *   - Pro ($9.95 / $119.40): everything except the AI tools and mastering.
 *   - Premium ($19.95 / $239.40): everything.
 * - Free: the studio works, but projects can't be saved (and no export / mastering / AI).
 */
/**
 * The one founder list in app code. The database keeps its own copy inside
 * public.has_premium_access (migrations); if this list ever changes, add a new
 * migration that updates that function too — never edit an old migration.
 */
export const FOUNDER_EMAILS = ["christophershivers@synclabsapp.com", "cbshivers@gmail.com"];

/** True for a founder login, ignoring letter case. */
export const isFounderEmail = (email: string | null | undefined) =>
  !!email && FOUNDER_EMAILS.includes(email.toLowerCase());

/**
 * The whole app is free: no plans are offered. Only the AI tools stay with founders and existing
 * Premium plans (can_use_ai_tools in the database). The database mirrors free saving in
 * can_save_projects, so turning this off needs a migration too.
 */
export const APP_IS_FREE: boolean = true;

export const TRIAL_DAYS = 14;
export const FREE_ACCESS_DAYS = 14;

export type PlanLevel = "pro" | "premium";
export type Billing = "monthly" | "yearly";

/** Every price that can be bought. `monthly` / `yearly` are the Pro plan (their ids never change). */
export const PLAN_PRICES = {
  monthly: { id: "synclab_monthly", label: "$9.95", cents: 995, per: "month", level: "pro" },
  yearly: { id: "synclab_yearly", label: "$119.40", cents: 11940, per: "year", level: "pro" },
  premium_monthly: {
    id: "synclab_premium_monthly",
    label: "$19.95",
    cents: 1995,
    per: "month",
    level: "premium",
  },
  premium_yearly: {
    id: "synclab_premium_yearly",
    label: "$239.40",
    cents: 23940,
    per: "year",
    level: "premium",
  },
} as const;

export type PlanId = keyof typeof PLAN_PRICES;

export const PLAN_NAMES: Record<PlanLevel, string> = { pro: "Pro", premium: "Premium" };

/** The price for a plan level and billing period. */
export const planIdFor = (level: PlanLevel, billing: Billing): PlanId =>
  level === "premium" ? `premium_${billing}` : billing;

export const levelOfPlan = (plan: PlanId): PlanLevel => PLAN_PRICES[plan].level;
export const billingOfPlan = (plan: PlanId): Billing =>
  PLAN_PRICES[plan].per === "year" ? "yearly" : "monthly";

/** "open" is an account with no subscription while the app is free: everything except the AI tools. */
export type Tier = "founder" | "pro" | "trial" | "free_access" | "free" | "open";

export interface SubscriptionRow {
  paddle_subscription_id: string;
  price_id: string;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
}

/** The account's no-card Free Access record (one per account, dates set by the server). */
export interface FreeAccessRow {
  started_at: string;
  ends_at: string;
}

const DAY = 86_400_000;

/** Active means usable now: trialing/paid and current, or canceled but still inside the period. */
export function subscriptionIsActive(sub: SubscriptionRow | null, now = Date.now()): boolean {
  if (!sub) return false;
  const periodEnd = sub.current_period_end ? new Date(sub.current_period_end).getTime() : null;
  const inPeriod = periodEnd === null || periodEnd > now;
  if (["active", "trialing", "past_due", "canceled"].includes(sub.status)) return inPeriod;
  return false;
}

/** Free Access is running right now. */
export function freeAccessIsActive(fa: FreeAccessRow | null, now = Date.now()): boolean {
  return !!fa && new Date(fa.ends_at).getTime() > now;
}

/** Whole calendar days (in the viewer's time zone) from `now` until `end`. */
export function calendarDaysUntil(end: number, now = Date.now()): number {
  const a = new Date(now);
  const b = new Date(end);
  const startA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const startB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((startB - startA) / DAY);
}

export interface PlanResult {
  tier: Tier;
  /** Days left in the Premium trial or Free Access (0 otherwise). */
  trialDaysLeft: number;
  /** When the running trial / Free Access ends (ms), or null. */
  trialEndsAt: number | null;
  /** Premium plan (or founder): the AI tools and mastering are included. */
  premium: boolean;
}

export function planTier(
  email: string | null,
  sub: SubscriptionRow | null,
  /** Checkout just finished on this device; the payment record hasn't arrived yet. */
  justCheckedOut: boolean,
  now = Date.now(),
  freeAccess: FreeAccessRow | null = null,
  /** The plan that checkout was opened for (only used while `justCheckedOut`). */
  checkedOutPlan: PlanId | null = null,
): PlanResult {
  if (isFounderEmail(email))
    return { tier: "founder", trialDaysLeft: 0, trialEndsAt: null, premium: true };
  if (subscriptionIsActive(sub, now)) {
    const premium = planLevelOf(sub) === "premium";
    if (sub!.status === "trialing") {
      const end = sub!.current_period_end
        ? new Date(sub!.current_period_end).getTime()
        : now + TRIAL_DAYS * DAY;
      return {
        tier: "trial",
        trialDaysLeft: Math.max(0, calendarDaysUntil(end, now)),
        trialEndsAt: end,
        premium,
      };
    }
    return { tier: "pro", trialDaysLeft: 0, trialEndsAt: null, premium };
  }
  if (APP_IS_FREE) return { tier: "open", trialDaysLeft: 0, trialEndsAt: null, premium: false };
  if (justCheckedOut)
    return {
      tier: "trial",
      trialDaysLeft: TRIAL_DAYS,
      trialEndsAt: now + TRIAL_DAYS * DAY,
      premium: !!checkedOutPlan && levelOfPlan(checkedOutPlan) === "premium",
    };
  if (freeAccess && freeAccessIsActive(freeAccess, now)) {
    const end = new Date(freeAccess.ends_at).getTime();
    return {
      tier: "free_access",
      trialDaysLeft: Math.max(0, calendarDaysUntil(end, now)),
      trialEndsAt: end,
      premium: false,
    };
  }
  return { tier: "free", trialDaysLeft: 0, trialEndsAt: null, premium: false };
}

/** Saving projects (and export / mastered files): everyone except the locked free version. */
export function canSave(tier: Tier): boolean {
  return tier !== "free";
}

/** AI tools: the Premium plan (paid or in its trial) or a founder. Never Pro or Free Access. */
export function canUseAi(plan: Pick<PlanResult, "premium">): boolean {
  return plan.premium;
}

/** Mastering (the Mastering tool and the Studio master on export): everyone while the app is free, otherwise Premium. */
export function canMaster(plan: Pick<PlanResult, "premium">): boolean {
  return APP_IS_FREE || plan.premium;
}

/** Brand-new accounts that have never started either option get the choice screen. */
export function needsStartChoice(
  tier: Tier,
  sub: SubscriptionRow | null,
  freeAccess: FreeAccessRow | null,
): boolean {
  return tier === "free" && !sub && !freeAccess;
}

/** Plain countdown wording; no urgency beyond the real date. */
export function trialStatusLabel(endsAt: number, now = Date.now()): string {
  if (endsAt <= now) return "Trial expired";
  const days = calendarDaysUntil(endsAt, now);
  if (days <= 0) return "Trial ends today";
  if (days === 1) return "Trial expires tomorrow";
  return `${days} days remaining`;
}

/** e.g. "Mon, Dec 7, 2026" in the viewer's language. */
export function formatPlanDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/** Which plan a subscription row is on. */
export function planIdOf(sub: SubscriptionRow | null): PlanId | null {
  if (!sub) return null;
  for (const id of Object.keys(PLAN_PRICES) as PlanId[])
    if (PLAN_PRICES[id].id === sub.price_id) return id;
  return null;
}

/** Pro or Premium for a subscription row; an unknown price counts as Pro (never unlocks more). */
export function planLevelOf(sub: SubscriptionRow | null): PlanLevel | null {
  if (!sub) return null;
  const id = planIdOf(sub);
  return id ? levelOfPlan(id) : "pro";
}
