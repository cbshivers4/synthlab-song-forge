import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  BarChart3,
  ExternalLink,
  FileText,
  MapPinned,
  Megaphone,
  Radio,
  Settings2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { AUDIENCES } from "@/lib/geo/audiences";
import { AUDIENCE_IDS } from "@/lib/geo/campaigns";
import type { GeoSearch } from "@/routes/_authenticated/geo-marketing";
import { AnalyticsTab } from "./AnalyticsTab";
import { BeaconsTab } from "./BeaconsTab";
import { CampaignsTab } from "./CampaignsTab";
import { SetupTab } from "./SetupTab";
import { campaignsQuery, type GeoTab } from "./geo-queries";

const TAB_LIST: { id: GeoTab; label: string; icon: React.ReactNode }[] = [
  { id: "campaigns", label: "Campaigns", icon: <Megaphone className="size-4" /> },
  { id: "analytics", label: "Analytics", icon: <BarChart3 className="size-4" /> },
  { id: "pages", label: "Promo pages", icon: <FileText className="size-4" /> },
  { id: "beacons", label: "Beacons", icon: <Radio className="size-4" /> },
  { id: "setup", label: "Setup", icon: <Settings2 className="size-4" /> },
];

interface Props {
  search: GeoSearch;
  onSearch: (next: GeoSearch) => void;
}

export function GeoMarketing({ search, onSearch }: Props) {
  const tab = search.tab ?? "campaigns";
  const { data: campaigns } = useSuspenseQuery(campaignsQuery);
  const setTab = (t: GeoTab) => {
    const { tab: _old, ...rest } = search;
    onSearch(t === "campaigns" ? rest : { ...rest, tab: t });
  };

  return (
    <div className="h-[100dvh] overflow-y-auto bg-background text-foreground">
      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <div className="mr-auto min-w-0">
            <h1 className="flex items-center gap-2 font-display text-lg font-extrabold tracking-tight">
              <MapPinned className="size-5 shrink-0 text-primary" />
              <span>
                SyncLab <span className="text-primary">Geo Marketing</span>
              </span>
            </h1>
            <p className="text-xs text-muted-foreground">
              Private — only your founder account can see this page.{" "}
              <Link to="/admin" className="text-primary underline">
                Founder Analytics
              </Link>
            </p>
          </div>
          <nav className="flex flex-wrap gap-1" aria-label="Geo Marketing sections">
            {TAB_LIST.map((t) => (
              <Button
                key={t.id}
                size="sm"
                variant={tab === t.id ? "default" : "ghost"}
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id ? "page" : undefined}
              >
                {t.icon}
                {t.label}
              </Button>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {tab === "campaigns" && <CampaignsTab campaigns={campaigns} />}
        {tab === "analytics" && (
          <AnalyticsTab campaigns={campaigns} search={search} onSearch={onSearch} />
        )}
        {tab === "pages" && <PagesTab />}
        {tab === "beacons" && <BeaconsTab campaigns={campaigns} />}
        {tab === "setup" && <SetupTab campaigns={campaigns} />}
      </main>
    </div>
  );
}

function PagesTab() {
  return (
    <section>
      <h2 className="font-display text-base font-bold">Promo pages</h2>
      <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
        One page per audience, each with real screenshots of the app. A campaign picks one of these
        and can replace its headline and intro. The general pages below are public and are counted
        under "General promo pages" in Analytics.
      </p>
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {AUDIENCE_IDS.map((id) => (
          <li key={id} className="flex flex-col rounded-lg border border-border bg-card p-4">
            <h3 className="text-sm font-bold">{AUDIENCES[id].title}</h3>
            <p className="mt-1 text-sm text-foreground">{AUDIENCES[id].headline}</p>
            <p className="mt-1 flex-1 text-xs text-muted-foreground">{AUDIENCES[id].subheadline}</p>
            <p className="mt-3 font-mono text-xs text-muted-foreground">/for/{id}</p>
            <Button asChild size="sm" variant="outline" className="mt-3 self-start">
              <a href={`/for/${id}`} target="_blank" rel="noreferrer">
                <ExternalLink className="size-4" />
                Open page
              </a>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
