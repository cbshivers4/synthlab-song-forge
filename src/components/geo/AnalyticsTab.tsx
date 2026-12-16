import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { AUDIENCES } from "@/lib/geo/audiences";
import { isAudience } from "@/lib/geo/campaigns";
import { countryName } from "@/lib/founder/links";
import {
  REPORT_HEADINGS,
  dailySeries,
  groupRows,
  rate,
  reportCsv,
  sumRows,
  totalsCells,
  type Totals,
} from "@/lib/geo/report";
import type { GeoSearch } from "@/routes/_authenticated/geo-marketing";
import { reportQuery, saveFile, type Campaign } from "./geo-queries";

const PRESETS = [7, 30, 90] as const;
const LINE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];
const GENERAL = "General promo pages";

const localDay = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

/** The chosen dates as local days, plus the exact instants the database is asked for. */
function rangeOf(search: GeoSearch) {
  const now = new Date();
  let from: string;
  let to: string;
  if (search.from && search.to && search.from <= search.to) {
    from = search.from;
    to = search.to;
  } else {
    const days = search.days ?? 30;
    to = localDay(now);
    from = localDay(new Date(now.getTime() - (days - 1) * 86_400_000));
  }
  const start = new Date(`${from}T00:00:00`);
  const end = new Date(`${to}T00:00:00`);
  end.setDate(end.getDate() + 1);
  return { from, to, fromIso: start.toISOString(), toIso: end.toISOString() };
}

interface Props {
  campaigns: Campaign[];
  search: GeoSearch;
  onSearch: (next: GeoSearch) => void;
}

export function AnalyticsTab({ campaigns, search, onSearch }: Props) {
  const range = rangeOf(search);
  const custom = !!(search.from && search.to);
  const { data: report, isLoading, isError } = useQuery(reportQuery(range.fromIso, range.toIso));
  /** Campaigns left out of the comparison ("" is the general pages). */
  const [hidden, setHidden] = useState<string[]>([]);

  const campaignName = (id: string | null) =>
    campaigns.find((c) => c.id === id)?.name ?? (id ? "Deleted campaign" : GENERAL);
  const pageName = (p: string) => (isAudience(p) ? AUDIENCES[p].title : p || "Unknown page");

  const rows = useMemo(
    () => (report?.rows ?? []).filter((r) => !hidden.includes(r.campaign_id ?? "")),
    [report, hidden],
  );
  const totals = sumRows(rows);
  const byCampaign = [...groupRows(rows, (r) => r.campaign_id ?? "")].sort(
    (a, b) => b[1].visits - a[1].visits,
  );
  const byPage = [...groupRows(rows, (r) => r.page)].sort((a, b) => b[1].visits - a[1].visits);
  const compared = [
    ...campaigns.map((c) => c.id),
    ...((report?.rows ?? []).some((r) => r.campaign_id === null) ? [""] : []),
  ];
  const charted = compared.filter((id) => !hidden.includes(id)).slice(0, LINE_COLORS.length);
  const series = dailySeries(report?.daily ?? [], charted);

  const setDays = (days: number) => {
    const { from: _f, to: _t, days: _d, ...rest } = search;
    onSearch(days === 30 ? rest : { ...rest, days });
  };
  const setDate = (key: "from" | "to", value: string) => {
    if (!value) return;
    const { days: _d, ...rest } = search;
    onSearch({ ...rest, from: range.from, to: range.to, [key]: value });
  };

  const kpis: { label: string; value: string | number; hint: string }[] = [
    { label: "Campaign visits", value: totals.visits, hint: "Promo page openings" },
    { label: "QR code scans", value: totals.scans, hint: "Visits that came from a QR code" },
    { label: "Landing page visitors", value: totals.visitors, hint: "Different devices" },
    { label: "New registrations", value: totals.signups, hint: "Accounts created after a visit" },
    { label: "Trial registrations", value: totals.trials, hint: "Free Access or card trial" },
    { label: "Paid subscriptions", value: totals.paid, hint: "Pro or Premium" },
    {
      label: "Visitor to account",
      value: rate(totals.signups, totals.visitors),
      hint: "Conversion",
    },
    { label: "Account to paid", value: rate(totals.paid, totals.signups), hint: "Conversion" },
  ];

  return (
    <section>
      <div className="flex flex-wrap items-end gap-2">
        <div className="mr-auto">
          <h2 className="font-display text-base font-bold">Analytics</h2>
          <p className="text-sm text-muted-foreground">
            {range.from} to {range.to}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Date range">
          {PRESETS.map((d) => (
            <Button
              key={d}
              size="sm"
              variant={!custom && (search.days ?? 30) === d ? "default" : "outline"}
              onClick={() => setDays(d)}
            >
              {d} days
            </Button>
          ))}
          <Input
            aria-label="From date"
            type="date"
            className="h-8 w-36"
            value={range.from}
            max={range.to}
            onChange={(e) => setDate("from", e.target.value)}
          />
          <Input
            aria-label="To date"
            type="date"
            className="h-8 w-36"
            value={range.to}
            min={range.from}
            onChange={(e) => setDate("to", e.target.value)}
          />
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={!report}
          onClick={() =>
            report &&
            saveFile(
              `synclab-geo-report-${range.from}-to-${range.to}.csv`,
              new Blob([reportCsv(report, { campaign: campaignName, page: pageName }, range)], {
                type: "text/csv",
              }),
            )
          }
        >
          <Download className="size-4" />
          Export report
        </Button>
      </div>

      {isError && (
        <p className="mt-4 rounded-md border border-destructive/50 p-3 text-sm text-destructive">
          The report didn't load. Refresh to try again.
        </p>
      )}

      <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4" aria-busy={isLoading}>
        {kpis.map((k) => (
          <div key={k.label} className="rounded-lg border border-border bg-card p-4">
            <dt className="text-xs text-muted-foreground">{k.label}</dt>
            <dd
              className="mt-1 font-display text-2xl font-extrabold tabular-nums"
              data-testid={`kpi-${k.label}`}
            >
              {isLoading ? "…" : k.value}
            </dd>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{k.hint}</p>
          </div>
        ))}
      </dl>

      {compared.length > 0 && (
        <fieldset className="mt-6 rounded-lg border border-border p-3">
          <legend className="px-1 text-xs font-semibold">Compare campaigns</legend>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {compared.map((id) => (
              <label key={id || "general"} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={!hidden.includes(id)}
                  onCheckedChange={(on) =>
                    setHidden(on ? hidden.filter((h) => h !== id) : [...hidden, id])
                  }
                />
                {campaignName(id || null)}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="mt-6 rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-bold">Visits per day</h3>
        {series.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No visits in these dates yet. Activate a campaign and share its link or QR code.
          </p>
        ) : (
          <div className="mt-3 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 8, right: 12, bottom: 0, left: -16 }}>
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickFormatter={(d: string) => d.slice(5)}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--popover)",
                    border: "1px solid var(--border)",
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  labelStyle={{ color: "var(--foreground)" }}
                />
                {charted.map((id, i) => (
                  <Line
                    key={id || "general"}
                    type="monotone"
                    dataKey={id}
                    name={campaignName(id || null)}
                    stroke={LINE_COLORS[i] ?? "var(--primary)"}
                    strokeWidth={2}
                    dot={series.length < 3}
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        {charted.length < compared.filter((id) => !hidden.includes(id)).length && (
          <p className="mt-2 text-[11px] text-muted-foreground">
            The chart shows the first {LINE_COLORS.length} ticked campaigns.
          </p>
        )}
      </div>

      <TotalsTable
        title="By campaign"
        first="Campaign"
        rows={byCampaign.map(([id, t]) => {
          const c = campaigns.find((x) => x.id === id);
          return {
            key: id || "general",
            name: campaignName(id || null),
            sub: c?.zones.length
              ? c.zones.map((z) => `${z.label.split(",")[0]} (${z.radiusMiles} mi)`).join("; ")
              : "",
            totals: t,
          };
        })}
      />
      <TotalsTable
        title="By promo page"
        first="Promo page"
        rows={byPage.map(([p, t]) => ({ key: p || "none", name: pageName(p), sub: "", totals: t }))}
      />

      <div className="mt-6 rounded-lg border border-border bg-card">
        <div className="p-4 pb-2">
          <h3 className="text-sm font-bold">By visitor location</h3>
          <p className="text-[11px] text-muted-foreground">
            Approximate city from the internet connection, for every campaign in these dates. No GPS
            positions are collected or stored.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="border-y border-border text-muted-foreground">
              <tr>
                {["Place", "Visits", "QR scans", "New accounts", "Trials", "Paid plans"].map(
                  (h) => (
                    <th key={h} className="px-4 py-2 font-semibold">
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {(report?.places ?? []).length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground">
                    No visits in these dates.
                  </td>
                </tr>
              )}
              {(report?.places ?? []).map((p) => (
                <tr
                  key={`${p.city}|${p.region}|${p.country}`}
                  className="border-b border-border/50"
                >
                  <td className="px-4 py-2">
                    {[p.city, p.region, p.country ? countryName(p.country) : ""]
                      .filter(Boolean)
                      .join(", ") || "Unknown"}
                  </td>
                  {[p.visits, p.scans, p.signups, p.trials, p.paid].map((v, i) => (
                    <td key={i} className="px-4 py-2 tabular-nums">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

function TotalsTable({
  title,
  first,
  rows,
}: {
  title: string;
  first: string;
  rows: { key: string; name: string; sub: string; totals: Totals }[];
}) {
  return (
    <div className="mt-6 rounded-lg border border-border bg-card">
      <h3 className="p-4 pb-2 text-sm font-bold">{title}</h3>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] text-left text-xs">
          <thead className="border-y border-border text-muted-foreground">
            <tr>
              {[first, ...REPORT_HEADINGS].map((h) => (
                <th key={h} className="px-4 py-2 font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={REPORT_HEADINGS.length + 1}
                  className="px-4 py-6 text-center text-muted-foreground"
                >
                  Nothing recorded in these dates.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.key} className="border-b border-border/50">
                <td className="px-4 py-2">
                  <span className="font-semibold">{r.name}</span>
                  {r.sub && (
                    <span className="block text-[11px] text-muted-foreground">{r.sub}</span>
                  )}
                </td>
                {totalsCells(r.totals).map((v, i) => (
                  <td key={i} className="px-4 py-2 tabular-nums">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
