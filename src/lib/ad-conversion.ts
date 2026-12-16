/** Pure rules for reporting a paid subscription to Google Ads. No browser or server APIs. */

/** Google keeps an ad click attributable for 90 days. */
export const AD_CLICK_MAX_AGE_MS = 90 * 24 * 60 * 60 * 1000;
/** A failed report is retried on later payment events, at most this many times. */
export const MAX_REPORT_ATTEMPTS = 5;

const GCLID_PATTERN = /^[A-Za-z0-9_-]{10,512}$/;

export function validGclid(value: unknown): value is string {
  return typeof value === "string" && GCLID_PATTERN.test(value);
}

/**
 * True only when money was actually taken for the first time: a subscription that starts
 * already active, or a trial that turns active. Starting a free trial is never a purchase.
 */
export function isFirstPayment(status: string, previousStatus: string | null): boolean {
  if (status !== "active") return false;
  return previousStatus === null || previousStatus === "trialing";
}

/** Paddle sends money as a whole number of minor units ("995" = 9.95). */
export function paidValue(amountMinor: unknown, quantity: unknown = 1): number | undefined {
  const amount = Number(amountMinor);
  const count = Number(quantity ?? 1);
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isFinite(count) || count <= 0) {
    return undefined;
  }
  return Math.round(amount * count) / 100;
}

export function clickStillAttributable(capturedAt: string, paidAt: number): boolean {
  const at = Date.parse(capturedAt);
  return Number.isFinite(at) && paidAt >= at && paidAt - at <= AD_CLICK_MAX_AGE_MS;
}
