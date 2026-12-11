/**
 * The founder's activity log (purchases, trial starts, new accounts), read live by FounderAlerts.
 * Best-effort by design: a failed write is logged and never fails a sign-in or a payment record.
 * dedupe_key makes repeats (webhook retries, a second sign-in) a no-op, so each event alerts once.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import { displayName } from "./insights";
import { NEW_ACCOUNT_WINDOW_MS, purchaseEvent } from "./founder-events";

interface FounderEventRow {
  kind: "purchase" | "trial" | "new_account";
  user_id: string;
  name: string;
  email: string;
  detail: string;
  dedupe_key: string;
}

async function write(admin: SupabaseClient, row: FounderEventRow) {
  try {
    const { error } = await admin
      .from("founder_events")
      .upsert(row as never, { onConflict: "dedupe_key", ignoreDuplicates: true });
    if (error) console.error("founder event not recorded", error.message);
  } catch (e) {
    console.error("founder event not recorded", e);
  }
}

/** Called on every recorded sign-in; only an account created in the last day counts as new. */
export async function recordNewAccount(
  admin: SupabaseClient,
  account: { id: string; email: string; name: string; createdAt: string | undefined },
  where: string,
) {
  const created = account.createdAt ? Date.parse(account.createdAt) : Number.NaN;
  if (!Number.isFinite(created) || Date.now() - created > NEW_ACCOUNT_WINDOW_MS) return;
  await write(admin, {
    kind: "new_account",
    user_id: account.id,
    name: account.name,
    email: account.email,
    detail: where,
    dedupe_key: `new_account:${account.id}`,
  });
}

/** Called by the Paddle webhook after the subscription row is written. */
export async function recordSubscriptionEvent(
  admin: SupabaseClient,
  input: {
    userId: string;
    subscriptionId: string;
    status: string;
    previousStatus: string | null;
    priceId: string;
    environment: string;
  },
) {
  try {
    const event = purchaseEvent(input.status, input.previousStatus, input.priceId);
    if (!event) return;
    const { data } = await admin.auth.admin.getUserById(input.userId);
    const email = data.user?.email?.toLowerCase() ?? "";
    await write(admin, {
      kind: event.kind,
      user_id: input.userId,
      name: displayName(data.user?.user_metadata, email),
      email,
      detail: input.environment === "live" ? event.detail : `${event.detail} · test payment`,
      dedupe_key: `${event.kind}:${input.subscriptionId}`,
    });
  } catch (e) {
    console.error("founder purchase event not recorded", e);
  }
}
