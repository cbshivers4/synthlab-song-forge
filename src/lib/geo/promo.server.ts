/**
 * Server side of the promo pages: which page a campaign link shows, and counting visits, button
 * taps and new accounts. Writes use the admin client; nothing here returns private campaign data.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { isAudience, isLive, type AudienceId, type PromoSource } from "./campaigns";

type Admin = SupabaseClient<Database>;

const BOT =
  /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp|curl|wget/i;

export const todayUtc = () => new Date().toISOString().slice(0, 10);

export interface PromoPageData {
  found: boolean;
  audience: AudienceId;
  headline: string;
  subheadline: string;
}

async function findCampaign(admin: Admin, slug: string) {
  const { data } = await admin
    .from("geo_campaigns")
    .select("id,audience,headline,subheadline,status,starts_on,ends_on")
    .eq("slug", slug)
    .maybeSingle();
  return data;
}

export async function loadPromoPage(admin: Admin, slug: string): Promise<PromoPageData> {
  const c = await findCampaign(admin, slug);
  if (!c) return { found: false, audience: "producers", headline: "", subheadline: "" };
  return {
    found: true,
    audience: isAudience(c.audience) ? c.audience : "producers",
    headline: c.headline,
    subheadline: c.subheadline,
  };
}

/** Approximate place from the connection (city level). Never a GPS position. */
async function requestPlace() {
  const { getRequest } = await import("@tanstack/react-start/server");
  const request = getRequest();
  const cf = (request as unknown as { cf?: Record<string, unknown> }).cf ?? {};
  const header = (n: string) => request.headers.get(n) ?? "";
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  let city = str(cf["city"]);
  if (!city) {
    try {
      city = decodeURIComponent(header("cf-ipcity"));
    } catch {
      city = "";
    }
  }
  return {
    city: city.slice(0, 120),
    region: (str(cf["region"]) || header("cf-region")).slice(0, 120),
    country: (str(cf["country"]) || header("cf-ipcountry")).slice(0, 8),
    automated: BOT.test(header("user-agent")),
  };
}

export async function recordPromoEvent(
  admin: Admin,
  input: {
    slug: string;
    page: AudienceId;
    kind: "visit" | "cta";
    source: PromoSource;
    visitorId: string;
  },
): Promise<{ counted: boolean }> {
  const place = await requestPlace();
  if (place.automated) return { counted: false };
  let campaignId: string | null = null;
  if (input.slug) {
    const c = await findCampaign(admin, input.slug);
    // A paused, ended or not-yet-started campaign still shows its page but counts nothing.
    if (!c || !isLive(c, todayUtc())) return { counted: false };
    campaignId = c.id;
  }
  const { error } = await admin.from("geo_campaign_events").insert({
    campaign_id: campaignId,
    page: input.page,
    kind: input.kind,
    source: input.source,
    visitor_id: input.visitorId,
    city: place.city,
    region: place.region,
    country: place.country,
    // One visit (per way of arriving) and one button tap per visitor per day.
    dedupe_key: [
      input.kind,
      campaignId ?? input.page,
      input.visitorId,
      todayUtc(),
      input.source,
    ].join(":"),
  });
  if (error && error.code !== "23505") {
    console.error("promo event not recorded", error);
    return { counted: false };
  }
  return { counted: !error };
}

/** New accounts are credited when the account was created after the promo visit, within 30 days. */
export function creditsSignup(
  visitAt: string,
  accountCreatedAt: string,
  now = Date.now(),
): boolean {
  const visit = Date.parse(visitAt);
  const created = Date.parse(accountCreatedAt);
  if (!Number.isFinite(visit) || !Number.isFinite(created)) return false;
  return created >= visit - 60_000 && now - visit <= 30 * 24 * 60 * 60 * 1000;
}

export async function creditPromoSignup(
  admin: Admin,
  userId: string,
  input: { slug: string; page: AudienceId; visitorId: string },
): Promise<{ credited: boolean }> {
  let query = admin
    .from("geo_campaign_events")
    .select("campaign_id,page,city,region,country,created_at")
    .eq("visitor_id", input.visitorId)
    .eq("kind", "visit")
    .order("created_at", { ascending: true })
    .limit(1);
  if (input.slug) {
    const c = await findCampaign(admin, input.slug);
    if (!c) return { credited: false };
    query = query.eq("campaign_id", c.id);
  } else {
    query = query.is("campaign_id", null).eq("page", input.page);
  }
  const { data: visit } = await query.maybeSingle();
  if (!visit) return { credited: false };
  const { data: account } = await admin.auth.admin.getUserById(userId);
  if (!account.user || !creditsSignup(visit.created_at, account.user.created_at)) {
    return { credited: false };
  }
  const { error } = await admin.from("geo_campaign_events").insert({
    campaign_id: visit.campaign_id,
    page: visit.page,
    kind: "signup",
    source: "account",
    visitor_id: input.visitorId,
    user_id: userId,
    city: visit.city,
    region: visit.region,
    country: visit.country,
    dedupe_key: `signup:${userId}`,
  });
  if (error && error.code !== "23505") console.error("promo sign-up not credited", error);
  return { credited: !error };
}

export interface PlaceMatch {
  label: string;
  lat: number;
  lng: number;
}

/** Looks a place name up on OpenStreetMap. Only the typed search text is sent. */
export async function searchPlaces(query: string): Promise<PlaceMatch[]> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("limit", "6");
  url.searchParams.set("q", query);
  const res = await fetch(url, {
    headers: {
      "User-Agent": "SYNCLAB-GeoMarketing/1.0 (https://synclabsapp.com)",
      Accept: "application/json",
    },
  });
  if (!res.ok) throw new Error(`place search ${res.status}`);
  const rows = (await res.json()) as { display_name?: string; lat?: string; lon?: string }[];
  const out: PlaceMatch[] = [];
  for (const r of rows) {
    const lat = Number(r.lat);
    const lng = Number(r.lon);
    if (r.display_name && Number.isFinite(lat) && Number.isFinite(lng)) {
      out.push({
        label: r.display_name.slice(0, 160),
        lat: Math.round(lat * 1e5) / 1e5,
        lng: Math.round(lng * 1e5) / 1e5,
      });
    }
  }
  return out;
}
