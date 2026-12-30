import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getFounderOverview } from "@/utils/founder.functions";
import { NO_BADGES, seenSince, type FounderBadges } from "@/lib/founder/badges";

export const FOUNDER_TABS = [
  "overview",
  "logins",
  "accounts",
  "messages",
  "requests",
  "campaign",
] as const;
export type FounderTab = (typeof FOUNDER_TABS)[number];

export const founderOverviewQuery = queryOptions({
  queryKey: ["founder", "overview"],
  queryFn: () => getFounderOverview({ data: { tzOffsetMinutes: new Date().getTimezoneOffset() } }),
  refetchInterval: 60_000,
});

/** Founder-only reads; the database only returns these rows to the admin account. */
export const loginHistoryQuery = queryOptions({
  queryKey: ["founder", "logins"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("login_events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    if (error) throw error;
    return data;
  },
  refetchInterval: 30_000,
});

export const supportMessagesQuery = queryOptions({
  queryKey: ["founder", "messages"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("support_tickets")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return data;
  },
  refetchInterval: 30_000,
});

/** Recording and collaboration requests are readable only by the founder's admin role. */
export const musicianRequestsQuery = queryOptions({
  queryKey: ["founder", "musician-requests"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("musician_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return data;
  },
  refetchInterval: 30_000,
});

/**
 * Number badges: messages waiting, plus sign-ins and new accounts/purchases since the founder
 * last opened those sections (remembered in the account, so phone and computer agree).
 */
export const founderBadgesQuery = queryOptions({
  queryKey: ["founder", "badges"],
  queryFn: async (): Promise<FounderBadges> => {
    const { data: auth } = await supabase.auth.getSession();
    const me = auth.session?.user.id;
    if (!me) return NO_BADGES;
    const { data: seen, error } = await supabase
      .from("founder_notification_prefs")
      .select("seen_logins_at,seen_accounts_at")
      .eq("user_id", me)
      .maybeSingle();
    if (error) throw error;
    const now = Date.now();
    const [messages, logins, accounts] = await Promise.all([
      supabase
        .from("support_tickets")
        .select("id", { count: "exact", head: true })
        .eq("status", "open"),
      supabase
        .from("login_events")
        .select("id", { count: "exact", head: true })
        .neq("user_id", me)
        .gt("created_at", seenSince(seen?.seen_logins_at, now)),
      supabase
        .from("founder_events")
        .select("id", { count: "exact", head: true })
        .gt("created_at", seenSince(seen?.seen_accounts_at, now)),
    ]);
    const failed = messages.error ?? logins.error ?? accounts.error;
    if (failed) throw failed;
    return {
      messages: messages.count ?? 0,
      logins: logins.count ?? 0,
      accounts: accounts.count ?? 0,
    };
  },
  refetchInterval: 60_000,
  refetchOnWindowFocus: true,
});

/** Opening Sign-ins or Accounts clears that badge everywhere the founder is signed in. */
export async function markFounderSeen(section: "logins" | "accounts") {
  const { data: auth } = await supabase.auth.getSession();
  const me = auth.session?.user.id;
  if (!me) return;
  const at = new Date().toISOString();
  const { error } = await supabase
    .from("founder_notification_prefs")
    .upsert(
      section === "logins"
        ? { user_id: me, seen_logins_at: at }
        : { user_id: me, seen_accounts_at: at },
      { onConflict: "user_id" },
    );
  if (error) throw error;
}
