import { createFileRoute } from "@tanstack/react-router";
import { GeoMarketing } from "@/components/geo/GeoMarketing";
import { GEO_TABS, campaignsQuery, type GeoTab } from "@/components/geo/geo-queries";

export interface GeoSearch {
  tab?: GeoTab;
  /** Analytics date range: a number of days, or explicit dates. */
  days?: number;
  from?: string;
  to?: string;
}
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const Route = createFileRoute("/_authenticated/geo-marketing")({
  validateSearch: (s: Record<string, unknown>): GeoSearch => {
    const out: GeoSearch = {};
    const t = s["tab"];
    if (GEO_TABS.includes(t as GeoTab)) out.tab = t as GeoTab;
    const d = Number(s["days"]);
    if (Number.isInteger(d) && d > 0) out.days = d;
    const from = s["from"];
    const to = s["to"];
    if (typeof from === "string" && DATE.test(from)) out.from = from;
    if (typeof to === "string" && DATE.test(to)) out.to = to;
    return out;
  },
  head: () => ({
    meta: [
      { title: "Geo Marketing — SYNCLAB" },
      {
        name: "description",
        content: "Private SYNCLAB Geo Marketing dashboard: campaigns, QR codes and results.",
      },
      { property: "og:title", content: "Geo Marketing — SYNCLAB" },
      { property: "og:description", content: "Private SYNCLAB Geo Marketing dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  // The role is checked by the database for every read and write; this only decides what to show.
  loader: ({ context }) => context.queryClient.ensureQueryData(campaignsQuery),
  errorComponent: ({ error }) => (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-center">
      <div className="max-w-sm">
        <h1 className="font-display text-xl font-bold text-foreground">Founder only</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {error instanceof Error && error.message.includes("Forbidden")
            ? "Geo Marketing is only for the SYNCLAB founder account."
            : "Geo Marketing didn't load. Refresh to try again."}
        </p>
        <a href="/" className="mt-4 inline-block text-sm text-primary underline">
          Back to the studio
        </a>
      </div>
    </div>
  ),
  notFoundComponent: () => null,
  component: GeoRoute,
});

function GeoRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <GeoMarketing
      search={search}
      onSearch={(next) => void navigate({ search: next, replace: true })}
    />
  );
}
