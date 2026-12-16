import { saveChoices, type Choice } from "./consent";

export const CONSENT_NOTICE_VERSION = "2026-12-16";
export const CONSENT_NOTICE =
  "We count visits without identifying you. If you accept analytics, we also measure clicks. Advertising cookies help measure our advertising and improve which ads are shown. This helps us improve the site and measure our advertising.";

/** Keep a resolvable notice and per-purpose history, including withdrawals, on this device. */
export function saveNoticeChoices(
  analytics: Choice,
  advertising: Choice,
  /** The notice exactly as the visitor read it (their language). */
  shown: string = CONSENT_NOTICE,
): void {
  const at = Date.now();
  try {
    const prior: unknown = JSON.parse(localStorage.getItem("synclab-consent-evidence") ?? "[]");
    const history = Array.isArray(prior) ? prior.slice(-19) : [];
    history.push({
      at,
      version: CONSENT_NOTICE_VERSION,
      notice: shown,
      analytics,
      advertising,
      recipients: { analytics: "Lovable and SaaS Toolkit", advertising: "Google Ads" },
    });
    localStorage.setItem("synclab-consent-evidence", JSON.stringify(history));
  } catch {
    /* Shared consent also keeps the answer in memory when storage is unavailable. */
  }
  saveChoices({ analytics, advertising });
}
