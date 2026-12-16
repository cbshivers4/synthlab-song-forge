/**
 * Remembers on this device which promo page someone arrived through, so a later new account can
 * be credited to that campaign. Only a random code and the campaign link are kept: no name, no
 * position. Browser only.
 */
import { claimPromoSignup } from "@/utils/geo-marketing.functions";
import type { AudienceId } from "./campaigns";

const VISITOR_KEY = "synclab.promo.visitor";
const REF_KEY = "synclab.promo.ref";
/** A promo visit can be credited with a new account for 30 days. */
export const REF_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export interface PromoRef {
  slug: string;
  page: AudienceId;
  at: number;
}

export function visitorId(): string {
  try {
    const have = localStorage.getItem(VISITOR_KEY);
    if (have && /^[0-9a-f-]{36}$/.test(have)) return have;
    const id = crypto.randomUUID();
    localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return crypto.randomUUID();
  }
}

export function rememberRef(ref: Omit<PromoRef, "at">) {
  try {
    localStorage.setItem(REF_KEY, JSON.stringify({ ...ref, at: Date.now() }));
  } catch {
    /* storage unavailable: the visit is still counted, the account just isn't credited */
  }
}

export function readRef(now = Date.now()): PromoRef | null {
  try {
    const raw = JSON.parse(localStorage.getItem(REF_KEY) ?? "null") as Partial<PromoRef> | null;
    if (!raw || typeof raw.page !== "string" || typeof raw.at !== "number") return null;
    if (now - raw.at > REF_MAX_AGE_MS) return null;
    return { slug: typeof raw.slug === "string" ? raw.slug : "", page: raw.page, at: raw.at };
  } catch {
    return null;
  }
}

/** After sign-in: credit a remembered promo visit, once. Never blocks or surfaces an error. */
export async function claimPendingPromo(): Promise<void> {
  const ref = readRef();
  if (!ref) return;
  try {
    await claimPromoSignup({ data: { slug: ref.slug, page: ref.page, visitorId: visitorId() } });
    localStorage.removeItem(REF_KEY);
  } catch {
    /* try again at the next sign-in */
  }
}
