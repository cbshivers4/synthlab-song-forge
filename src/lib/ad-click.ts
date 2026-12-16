/**
 * Remembers the Google ad click a visitor arrived through, only while they allow advertising
 * tracking, so a later paid subscription can be credited to that ad. Browser only.
 */
import { supabase } from "@/integrations/supabase/client";
import { permitsOrdinaryAds } from "./ad-consent";
import { AD_CLICK_MAX_AGE_MS, validGclid } from "./ad-conversion";
import { clearAdClick, saveAdClick } from "./ad-click.functions";
import { readChoice } from "./consent";
import { TEST_MODE } from "./synclab/test-mode";

const CLICK_KEY = "synclab.adclick";
const SYNCED_KEY = "synclab.adclick.synced";

/** Read once from the landing address and held in memory until permission is known. */
let landed: { gclid: string; at: number } | null = null;
if (typeof window !== "undefined" && !TEST_MODE) {
  const value = new URLSearchParams(window.location.search).get("gclid");
  if (validGclid(value)) landed = { gclid: value, at: Date.now() };
}

function stored(): { gclid: string; at: number } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(CLICK_KEY) ?? "null") as {
      gclid?: unknown;
      at?: unknown;
    } | null;
    if (!raw || !validGclid(raw.gclid) || typeof raw.at !== "number") return null;
    if (Date.now() - raw.at > AD_CLICK_MAX_AGE_MS) return null;
    return { gclid: raw.gclid, at: raw.at };
  } catch {
    return null;
  }
}

/** Call when the privacy choice changes and after sign-in. Never blocks or surfaces an error. */
export async function syncAdClick(): Promise<void> {
  if (TEST_MODE || typeof window === "undefined") return;
  try {
    const allowed = await permitsOrdinaryAds();
    const { data } = await supabase.auth.getSession();
    const userId = data.session?.user.id;
    if (!allowed) {
      const had = localStorage.getItem(SYNCED_KEY);
      localStorage.removeItem(CLICK_KEY);
      localStorage.removeItem(SYNCED_KEY);
      landed = null;
      // Withdrawal also removes the copy kept with the account.
      if (userId && (had || readChoice("advertising") === "denied")) await clearAdClick();
      return;
    }
    if (landed) localStorage.setItem(CLICK_KEY, JSON.stringify(landed));
    const click = landed ?? stored();
    if (!click || !userId) return;
    const marker = `${userId}:${click.gclid}`;
    if (localStorage.getItem(SYNCED_KEY) === marker) return;
    const result = await saveAdClick({ data: { gclid: click.gclid, capturedAt: click.at } });
    if (result.saved) localStorage.setItem(SYNCED_KEY, marker);
  } catch {
    /* storage or network unavailable: try again at the next sign-in or choice change */
  }
}
