/** Campaign report maths. Pure, so the dashboard figures and the exported file always agree. */
import { csvLine } from "./campaigns";

export interface ReportRow {
  campaign_id: string | null;
  page: string;
  visits: number;
  scans: number;
  visitors: number;
  cta: number;
  signups: number;
  trials: number;
  paid: number;
}
export interface PlaceRow {
  city: string;
  region: string;
  country: string;
  visits: number;
  scans: number;
  signups: number;
  trials: number;
  paid: number;
}
export interface DailyRow {
  day: string;
  campaign_id: string | null;
  visits: number;
  scans: number;
  signups: number;
}
export interface GeoReport {
  rows: ReportRow[];
  places: PlaceRow[];
  daily: DailyRow[];
}

export type Totals = Omit<ReportRow, "campaign_id" | "page">;
export const NO_TOTALS: Totals = {
  visits: 0,
  scans: 0,
  visitors: 0,
  cta: 0,
  signups: 0,
  trials: 0,
  paid: 0,
};
const KEYS = Object.keys(NO_TOTALS) as (keyof Totals)[];

const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const s = (v: unknown) => (typeof v === "string" ? v : "");

/** Reads the database report defensively: it arrives as loose JSON. */
export function parseReport(json: unknown): GeoReport {
  const o = (json && typeof json === "object" ? json : {}) as Record<string, unknown>;
  const list = (k: string) => (Array.isArray(o[k]) ? (o[k] as Record<string, unknown>[]) : []);
  return {
    rows: list("rows").map((r) => ({
      campaign_id: typeof r["campaign_id"] === "string" ? r["campaign_id"] : null,
      page: s(r["page"]),
      visits: n(r["visits"]),
      scans: n(r["scans"]),
      visitors: n(r["visitors"]),
      cta: n(r["cta"]),
      signups: n(r["signups"]),
      trials: n(r["trials"]),
      paid: n(r["paid"]),
    })),
    places: list("places").map((r) => ({
      city: s(r["city"]),
      region: s(r["region"]),
      country: s(r["country"]),
      visits: n(r["visits"]),
      scans: n(r["scans"]),
      signups: n(r["signups"]),
      trials: n(r["trials"]),
      paid: n(r["paid"]),
    })),
    daily: list("daily").map((r) => ({
      day: s(r["day"]),
      campaign_id: typeof r["campaign_id"] === "string" ? r["campaign_id"] : null,
      visits: n(r["visits"]),
      scans: n(r["scans"]),
      signups: n(r["signups"]),
    })),
  };
}

export function sumRows(rows: Totals[]): Totals {
  const t = { ...NO_TOTALS };
  for (const r of rows) for (const k of KEYS) t[k] += r[k];
  return t;
}

/** Adds rows together by a key (campaign or promo page). */
export function groupRows(rows: ReportRow[], key: (r: ReportRow) => string): Map<string, Totals> {
  const out = new Map<string, Totals>();
  for (const r of rows) {
    const k = key(r);
    out.set(k, sumRows([out.get(k) ?? NO_TOTALS, r]));
  }
  return out;
}

/** Percentage with one decimal; "—" when there is nothing to divide by. */
export function rate(part: number, whole: number): string {
  if (whole <= 0) return "—";
  return `${Math.round((part / whole) * 1000) / 10}%`;
}

export const REPORT_HEADINGS = [
  "Visits",
  "QR scans",
  "Visitors",
  "Button taps",
  "New accounts",
  "Trials",
  "Paid plans",
  "Visit to account",
  "Account to paid",
] as const;

export function totalsCells(t: Totals): (string | number)[] {
  return [
    t.visits,
    t.scans,
    t.visitors,
    t.cta,
    t.signups,
    t.trials,
    t.paid,
    rate(t.signups, t.visitors),
    rate(t.paid, t.signups),
  ];
}

/** The exported report: one section per table on the Analytics screen. */
export function reportCsv(
  report: GeoReport,
  names: { campaign: (id: string | null) => string; page: (id: string) => string },
  range: { from: string; to: string },
): string {
  const lines = [csvLine(["SyncLab Geo Marketing report", `${range.from} to ${range.to}`]), ""];
  lines.push(csvLine(["Campaign", ...REPORT_HEADINGS]));
  for (const [id, t] of groupRows(report.rows, (r) => r.campaign_id ?? "")) {
    lines.push(csvLine([names.campaign(id || null), ...totalsCells(t)]));
  }
  lines.push("", csvLine(["Promo page", ...REPORT_HEADINGS]));
  for (const [id, t] of groupRows(report.rows, (r) => r.page)) {
    lines.push(csvLine([names.page(id), ...totalsCells(t)]));
  }
  lines.push(
    "",
    csvLine(["City", "Region", "Country", "Visits", "QR scans", "New accounts", "Trials", "Paid"]),
  );
  for (const p of report.places) {
    lines.push(
      csvLine([
        p.city || "Unknown",
        p.region,
        p.country,
        p.visits,
        p.scans,
        p.signups,
        p.trials,
        p.paid,
      ]),
    );
  }
  lines.push("", csvLine(["Day", "Campaign", "Visits", "QR scans", "New accounts"]));
  for (const d of report.daily) {
    lines.push(csvLine([d.day, names.campaign(d.campaign_id), d.visits, d.scans, d.signups]));
  }
  return lines.join("\n");
}

/** Day-by-day visits with one column per campaign, for the chart. */
export function dailySeries(
  daily: DailyRow[],
  campaignIds: string[],
): Record<string, string | number>[] {
  const days = new Map<string, Record<string, string | number>>();
  for (const d of daily) {
    const id = d.campaign_id ?? "";
    if (!campaignIds.includes(id)) continue;
    const row = days.get(d.day) ?? { day: d.day };
    row[id] = n(row[id]) + d.visits;
    days.set(d.day, row);
  }
  return [...days.values()]
    .map((row) => {
      for (const id of campaignIds) row[id] ??= 0;
      return row;
    })
    .sort((a, b) => String(a["day"]).localeCompare(String(b["day"])));
}
