/** Pure rules for the founder's activity log (shared by the server writers, the pop-ups and tests). */

/** A first sign-in this soon after the account was created counts as "created an account". */
export const NEW_ACCOUNT_WINDOW_MS = 24 * 60 * 60 * 1000;

export type FounderEventKind = "purchase" | "trial" | "new_account";

const planLabel = (priceId: string) => {
  const name = /premium/i.test(priceId) ? "Premium" : "Pro";
  return /year|annual/i.test(priceId)
    ? `${name} yearly`
    : /month/i.test(priceId)
      ? `${name} monthly`
      : name;
};

/**
 * What a subscription change means for the founder: a trial starting, or money arriving
 * (a subscription that becomes active, straight away or when its trial ends). Anything else,
 * including renewals and status changes of an already active plan, is not an event.
 */
export function purchaseEvent(
  status: string,
  previousStatus: string | null,
  priceId: string,
): { kind: "purchase" | "trial"; detail: string } | null {
  if (status === previousStatus) return null;
  if (status === "trialing" && previousStatus === null)
    return { kind: "trial", detail: `${planLabel(priceId)} trial started` };
  if (status === "active" && (previousStatus === null || previousStatus === "trialing"))
    return { kind: "purchase", detail: `${planLabel(priceId)} purchased` };
  return null;
}

/** Pop-up wording for one stored event. */
export function founderEventAlert(e: {
  kind: string;
  name: string;
  email: string;
  detail: string;
}): {
  title: string;
  description: string;
} {
  const who = e.name || e.email || "Someone";
  const title =
    e.kind === "purchase"
      ? `${who} made a purchase`
      : e.kind === "trial"
        ? `${who} started a trial`
        : `${who} created an account`;
  return { title, description: [e.email, e.detail].filter(Boolean).join(" · ") };
}

/** Events that happened while the app was closed: newest first in, oldest first out, capped. */
export function missedSince<T extends { created_at: string }>(
  rows: T[],
  lastSeen: string | null,
  cap = 8,
): T[] {
  if (!lastSeen) return [];
  const since = Date.parse(lastSeen);
  if (!Number.isFinite(since)) return [];
  return rows
    .filter((r) => Date.parse(r.created_at) > since)
    .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at))
    .slice(-cap);
}
