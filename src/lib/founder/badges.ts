/** Pure rules for the founder's number badges (shared by the studio button, the dashboard and tests). */

export interface FounderBadges {
  /** messages still waiting to be read or answered */
  messages: number;
  /** other people's sign-ins and app openings since Sign-ins was last opened */
  logins: number;
  /** new accounts, trial starts and purchases since Accounts was last opened */
  accounts: number;
}

export const NO_BADGES: FounderBadges = { messages: 0, logins: 0, accounts: 0 };

/** Never looked before: count the last day instead of the whole history. */
export const FIRST_LOOK_MS = 24 * 60 * 60 * 1000;

export const seenSince = (seenAt: string | null | undefined, now: number): string => {
  const t = seenAt ? Date.parse(seenAt) : NaN;
  return new Date(Number.isFinite(t) ? t : now - FIRST_LOOK_MS).toISOString();
};

export const badgeTotal = (b: FounderBadges) => b.messages + b.logins + b.accounts;

/** What the badge shows; nothing at zero, capped so it never stretches the button. */
export const badgeLabel = (n: number) => (n <= 0 ? "" : n > 99 ? "99+" : String(n));

const part = (n: number, one: string, many: string) =>
  n > 0 ? `${n} ${n === 1 ? one : many}` : "";

/** Spoken/hover summary, e.g. "2 messages to read · 5 new sign-ins". */
export const badgeSummary = (b: FounderBadges) =>
  [
    part(b.messages, "message to read", "messages to read"),
    part(b.logins, "new sign-in", "new sign-ins"),
    part(b.accounts, "new account or purchase", "new accounts or purchases"),
  ]
    .filter(Boolean)
    .join(" · ");
