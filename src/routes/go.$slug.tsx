import { createFileRoute, Link } from "@tanstack/react-router";
import { PromoPage } from "@/components/geo/PromoPage";
import { AUDIENCES } from "@/lib/geo/audiences";
import type { PromoSource } from "@/lib/geo/campaigns";
import { getPromoPage } from "@/utils/geo-marketing.functions";

const SOURCES: PromoSource[] = ["qr", "link", "ad"];

/** A campaign's own promo page: what its QR code and shared links open. */
export const Route = createFileRoute("/go/$slug")({
  validateSearch: (s: Record<string, unknown>): { s?: PromoSource } => {
    const v = s["s"];
    return SOURCES.includes(v as PromoSource) ? { s: v as PromoSource } : {};
  },
  loader: ({ params }) => getPromoPage({ data: { slug: params.slug } }),
  head: ({ loaderData }) => {
    const copy = AUDIENCES[loaderData?.audience ?? "producers"];
    return {
      meta: [
        { title: `${copy.title} — SYNCLAB` },
        { name: "description", content: copy.metaDescription },
        { property: "og:title", content: copy.title },
        { property: "og:description", content: copy.metaDescription },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "robots", content: "noindex" },
      ],
    };
  },
  errorComponent: () => <Fallback />,
  notFoundComponent: () => <Fallback />,
  component: CampaignPromo,
});

function Fallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-center text-foreground">
      <div>
        <h1 className="font-display text-xl font-bold">SYNCLAB</h1>
        <p className="mt-2 text-sm text-muted-foreground">This page didn't load.</p>
        <Link to="/" className="mt-4 inline-block text-sm text-primary underline">
          Open the studio
        </Link>
      </div>
    </div>
  );
}

function CampaignPromo() {
  const page = Route.useLoaderData();
  const { slug } = Route.useParams();
  const { s } = Route.useSearch();
  return (
    <PromoPage
      audience={page.audience}
      headline={page.headline}
      subheadline={page.subheadline}
      // An unknown link code still shows a page, but nothing is counted against a campaign.
      slug={page.found ? slug : ""}
      source={s ?? "direct"}
    />
  );
}
