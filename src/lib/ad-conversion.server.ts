/** Server only: reports a confirmed paid subscription to Google Ads for an allowed ad click. */
import type { SupabaseClient } from "@supabase/supabase-js";
import { MAX_REPORT_ATTEMPTS, clickStillAttributable, isFirstPayment } from "./ad-conversion";

const INGEST_URL = "https://connector-gateway.lovable.dev/google_ads/datamanager/v1/events:ingest";
/** "SYNCLAB paid subscription" conversion in the linked Google Ads account. */
const PAID_SUBSCRIPTION_ACTION_ID = "7948352593";

export interface PaidEvent {
  userId: string;
  subscriptionId: string;
  status: string;
  previousStatus: string | null;
  value?: number | undefined;
  currency?: string | undefined;
}

interface ClickRow {
  gclid: string;
  captured_at: string;
  reported_at: string | null;
  report_attempts: number;
}

/**
 * Best effort and never throws: the payment is already recorded. Sends nothing unless this
 * account arrived from a Google ad and allowed advertising tracking (the row exists only then).
 */
export async function reportPaidSubscription(
  db: SupabaseClient,
  event: PaidEvent,
): Promise<"sent" | "skipped" | "failed"> {
  try {
    if (event.status !== "active") return "skipped";
    const table = () => db.from("ad_click_attributions" as never);
    const { data } = await table()
      .select("gclid,captured_at,reported_at,report_attempts")
      .eq("user_id", event.userId)
      .maybeSingle();
    const row = data as ClickRow | null;
    if (!row || row.reported_at) return "skipped";
    const first = isFirstPayment(event.status, event.previousStatus);
    const retry = row.report_attempts > 0 && row.report_attempts < MAX_REPORT_ATTEMPTS;
    if (!first && !retry) return "skipped";
    const now = Date.now();
    if (!clickStillAttributable(row.captured_at, now)) return "skipped";

    const lovableKey = process.env["LOVABLE_API_KEY"];
    const connectionKey = process.env["GOOGLE_ADS_API_KEY"];
    const accountId = process.env["GOOGLE_ADS_CUSTOMER_ID"];
    const fail = async (message: string) => {
      console.error("Google Ads purchase report failed:", message);
      await table()
        .update({
          report_attempts: row.report_attempts + 1,
          last_error: message.slice(0, 500),
          updated_at: new Date().toISOString(),
        } as never)
        .eq("user_id", event.userId);
      return "failed" as const;
    };
    if (!lovableKey || !connectionKey || !accountId) {
      return await fail("Google Ads connection is not set up for this project");
    }

    const hasValue = event.value !== undefined && !!event.currency;
    const response = await fetch(INGEST_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${lovableKey}`,
        "X-Connection-Api-Key": connectionKey,
      },
      body: JSON.stringify({
        destinations: [
          {
            operatingAccount: { accountType: "GOOGLE_ADS", accountId },
            productDestinationId: PAID_SUBSCRIPTION_ACTION_ID,
          },
        ],
        events: [
          {
            // One conversion per subscription, however often Paddle repeats the event.
            transactionId: event.subscriptionId,
            eventTimestamp: new Date(now).toISOString(),
            eventSource: "WEB",
            adIdentifiers: { gclid: row.gclid },
            ...(hasValue ? { conversionValue: event.value, currency: event.currency } : {}),
            // The privacy notice does not name ad personalisation, so it is never granted here.
            consent: { adUserData: "CONSENT_GRANTED", adPersonalization: "CONSENT_DENIED" },
          },
        ],
        encoding: "HEX",
      }),
    });
    if (!response.ok) {
      return await fail(`[${response.status}] ${await response.text()}`);
    }
    await table()
      .update({
        reported_at: new Date().toISOString(),
        reported_transaction: event.subscriptionId,
        last_error: null,
        updated_at: new Date().toISOString(),
      } as never)
      .eq("user_id", event.userId);
    return "sent";
  } catch (e) {
    console.error("Google Ads purchase report failed (payment still recorded):", e);
    return "failed";
  }
}
