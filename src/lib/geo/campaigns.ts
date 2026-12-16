/**
 * Geo Marketing rules shared by the dashboard, the promo pages and the server.
 * Pure: no browser, server or database access here.
 */

/** QR codes and shared links always point at the published site. */
export const PROMO_ORIGIN = "https://synclabsapp.com";

export const AUDIENCE_IDS = ["producers", "studios", "electronic", "beatmakers", "djs"] as const;
export type AudienceId = (typeof AUDIENCE_IDS)[number];

export const AUDIENCE_LABELS: Record<AudienceId, string> = {
  producers: "Music Producers",
  studios: "Recording Studios",
  electronic: "Electronic Music Producers",
  beatmakers: "Beatmakers",
  djs: "DJs and Live Performers",
};

export function isAudience(v: unknown): v is AudienceId {
  return typeof v === "string" && (AUDIENCE_IDS as readonly string[]).includes(v);
}

export const PLACE_TYPES = [
  "Music stores",
  "Recording studios",
  "Music production schools",
  "Music festivals",
  "Concert venues",
  "Music equipment retailers",
  "Electronic music events",
  "Music production workshops",
] as const;

export const RADII_MILES = [1, 3, 5, 10] as const;

export const STATUSES = ["draft", "active", "paused", "ended"] as const;
export type CampaignStatus = (typeof STATUSES)[number];

export const GOAL_KINDS = ["visits", "signups", "trials", "paid"] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];
export const GOAL_LABELS: Record<GoalKind, string> = {
  visits: "Page visits",
  signups: "New accounts",
  trials: "Trials started",
  paid: "Paid plans",
};

/** One advertising zone: a place and a radius around it. Coordinates are optional. */
export interface Zone {
  id: string;
  label: string;
  lat: number | null;
  lng: number | null;
  radiusMiles: number;
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** Reads the saved zones, dropping anything malformed. */
export function parseZones(json: unknown): Zone[] {
  if (!Array.isArray(json)) return [];
  const out: Zone[] = [];
  for (const raw of json) {
    if (!raw || typeof raw !== "object") continue;
    const z = raw as Record<string, unknown>;
    const label = typeof z["label"] === "string" ? z["label"].trim() : "";
    if (!label) continue;
    const lat = num(z["lat"]);
    const lng = num(z["lng"]);
    const valid = lat !== null && lng !== null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
    out.push({
      id: typeof z["id"] === "string" && z["id"] ? z["id"] : `z${out.length + 1}`,
      label: label.slice(0, 160),
      lat: valid ? lat : null,
      lng: valid ? lng : null,
      radiusMiles: Math.min(50, Math.max(0.1, num(z["radiusMiles"]) ?? 3)),
    });
  }
  return out;
}

/** Link code made from the campaign name: lowercase letters, numbers and dashes. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/;

export type PromoSource = "qr" | "link" | "ad" | "direct";

/** The address a campaign's QR code or shared link opens. */
export function campaignUrl(slug: string, source: PromoSource, origin = PROMO_ORIGIN): string {
  return `${origin}/go/${slug}${source === "direct" ? "" : `?s=${source}`}`;
}

/** Running today: switched on and inside its dates (dates are plain YYYY-MM-DD). */
export function isLive(
  c: { status: string; starts_on: string | null; ends_on: string | null },
  today: string,
): boolean {
  if (c.status !== "active") return false;
  if (c.starts_on && today < c.starts_on) return false;
  if (c.ends_on && today > c.ends_on) return false;
  return true;
}

/** Why an active campaign is not counting visits right now, or "" when it is. */
export function liveNote(
  c: { status: string; starts_on: string | null; ends_on: string | null },
  today: string,
): string {
  if (c.status !== "active") return "";
  if (c.starts_on && today < c.starts_on) return `Starts ${c.starts_on}`;
  if (c.ends_on && today > c.ends_on) return `Ended ${c.ends_on}`;
  return "";
}

export const KM_PER_MILE = 1.609344;

/** Straight-line distance in miles between two points. */
export function milesBetween(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return (6371.0088 / KM_PER_MILE) * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Zones (with coordinates) that contain the point. */
export function zonesContaining(zones: Zone[], point: { lat: number; lng: number }): Zone[] {
  return zones.filter(
    (z) =>
      z.lat !== null &&
      z.lng !== null &&
      milesBetween({ lat: z.lat, lng: z.lng }, point) <= z.radiusMiles,
  );
}

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
export const csvLine = (cells: (string | number)[]) => cells.map(csvCell).join(",");

/** Zone list for pasting into an ad platform's location targeting. */
export function zonesCsv(campaigns: { name: string; zones: Zone[] }[]): string {
  const lines = [
    csvLine(["Campaign", "Zone", "Latitude", "Longitude", "Radius (mi)", "Radius (km)"]),
  ];
  for (const c of campaigns) {
    for (const z of c.zones) {
      lines.push(
        csvLine([
          c.name,
          z.label,
          z.lat ?? "",
          z.lng ?? "",
          z.radiusMiles,
          Math.round(z.radiusMiles * KM_PER_MILE * 10) / 10,
        ]),
      );
    }
  }
  return lines.join("\n");
}

export function dollars(cents: number): string {
  return `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
}
