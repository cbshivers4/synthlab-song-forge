import { describe, expect, it } from "vitest";
import {
  campaignUrl,
  isLive,
  milesBetween,
  parseZones,
  slugify,
  zonesContaining,
  zonesCsv,
} from "./campaigns";
import { dailySeries, groupRows, parseReport, rate, reportCsv, sumRows } from "./report";
import { beaconProblems, matchZones } from "./proximity";
import { creditsSignup } from "./promo.server";

const detroit = { lat: 42.3314, lng: -83.0458 };
const annArbor = { lat: 42.2808, lng: -83.743 };

describe("geo marketing campaigns", () => {
  it("makes a link code from the name and a QR address that marks scans", () => {
    expect(slugify("Detroit Music Stores — Spring!")).toBe("detroit-music-stores-spring");
    expect(campaignUrl("detroit-stores", "qr")).toBe(
      "https://synclabsapp.com/go/detroit-stores?s=qr",
    );
    expect(campaignUrl("detroit-stores", "direct")).toBe(
      "https://synclabsapp.com/go/detroit-stores",
    );
  });
  it("counts only while active and inside its start and end dates", () => {
    const c = { status: "active", starts_on: "2026-12-10", ends_on: "2026-12-20" };
    expect(isLive(c, "2026-12-16")).toBe(true);
    expect(isLive(c, "2026-12-09")).toBe(false);
    expect(isLive(c, "2026-12-21")).toBe(false);
    expect(isLive({ ...c, status: "paused" }, "2026-12-16")).toBe(false);
    expect(isLive({ status: "active", starts_on: null, ends_on: null }, "2026-12-16")).toBe(true);
  });
  it("measures zones in miles", () => {
    expect(milesBetween(detroit, annArbor)).toBeGreaterThan(35);
    expect(milesBetween(detroit, annArbor)).toBeLessThan(37);
    const zones = parseZones([
      { id: "a", label: "Downtown Detroit", lat: detroit.lat, lng: detroit.lng, radiusMiles: 5 },
      { id: "b", label: "Ann Arbor", lat: annArbor.lat, lng: annArbor.lng, radiusMiles: 1 },
      { label: "No coordinates", radiusMiles: 3 },
      { lat: 1, lng: 2 },
    ]);
    expect(zones).toHaveLength(3);
    expect(zonesContaining(zones, { lat: 42.35, lng: -83.06 }).map((z) => z.id)).toEqual(["a"]);
    expect(matchZones([{ name: "C", zones }], annArbor)[0]?.zones[0]?.label).toBe("Ann Arbor");
    expect(zonesCsv([{ name: "C", zones }]).split("\n")[1]).toBe(
      "C,Downtown Detroit,42.3314,-83.0458,5,8",
    );
  });
});

describe("geo marketing report", () => {
  const report = parseReport({
    rows: [
      {
        campaign_id: "c1",
        page: "producers",
        visits: 10,
        scans: 6,
        visitors: 8,
        cta: 4,
        signups: 2,
        trials: 1,
        paid: 1,
      },
      {
        campaign_id: "c2",
        page: "producers",
        visits: 5,
        scans: 0,
        visitors: 5,
        cta: 1,
        signups: 0,
        trials: 0,
        paid: 0,
      },
      {
        campaign_id: null,
        page: "djs",
        visits: 3,
        scans: 0,
        visitors: 3,
        cta: 0,
        signups: 1,
        trials: 0,
        paid: 0,
      },
    ],
    daily: [
      { day: "2026-12-02", campaign_id: "c1", visits: 4, scans: 2, signups: 1 },
      { day: "2026-12-01", campaign_id: "c1", visits: 6, scans: 4, signups: 1 },
      { day: "2026-12-01", campaign_id: "c2", visits: 5, scans: 0, signups: 0 },
    ],
  });
  it("totals visits, scans and conversions", () => {
    const t = sumRows(report.rows);
    expect(t.visits).toBe(18);
    expect(t.scans).toBe(6);
    expect(t.signups).toBe(3);
    expect(rate(t.signups, t.visitors)).toBe("18.8%");
    expect(rate(1, 0)).toBe("—");
  });
  it("compares by campaign and by promo page", () => {
    expect(groupRows(report.rows, (r) => r.page).get("producers")?.visits).toBe(15);
    expect(groupRows(report.rows, (r) => r.campaign_id ?? "").get("c1")?.paid).toBe(1);
    expect(dailySeries(report.daily, ["c1", "c2"])).toEqual([
      { day: "2026-12-01", c1: 6, c2: 5 },
      { day: "2026-12-02", c1: 4, c2: 0 },
    ]);
  });
  it("exports the same figures", () => {
    const csv = reportCsv(
      report,
      { campaign: (id) => id ?? "General promo pages", page: (p) => p },
      { from: "2026-12-01", to: "2026-12-16" },
    );
    expect(csv).toContain("c1,10,6,8,4,2,1,1,25%,50%");
    expect(csv).toContain("General promo pages,3,0,3,0,1,0,0,33.3%,0%");
  });
});

describe("promo sign-up credit and beacons", () => {
  const now = Date.parse("2026-12-16T12:00:00Z");
  it("credits only accounts created after the promo visit, within 30 days", () => {
    expect(creditsSignup("2026-12-15T10:00:00Z", "2026-12-15T10:05:00Z", now)).toBe(true);
    expect(creditsSignup("2026-12-15T10:00:00Z", "2026-11-01T10:00:00Z", now)).toBe(false);
    expect(creditsSignup("2026-11-01T10:00:00Z", "2026-11-02T10:00:00Z", now)).toBe(false);
  });
  it("checks beacon identifiers", () => {
    expect(
      beaconProblems({ beacon_uuid: "E2C56DB5-DFFB-48D2-B060-D0F5A71096E0", major: 1, minor: 7 }),
    ).toEqual([]);
    expect(beaconProblems({ beacon_uuid: "nope", major: 70000, minor: 0 })).toHaveLength(2);
  });
});
