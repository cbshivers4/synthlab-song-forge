import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { PromoPage } from "@/components/geo/PromoPage";
import { AUDIENCES } from "@/lib/geo/audiences";
import { isAudience, PROMO_ORIGIN } from "@/lib/geo/campaigns";

/** The general promo page for one audience, e.g. /for/beatmakers. */
export const Route = createFileRoute("/for/$audience")({
  loader: ({ params }) => {
    if (!isAudience(params.audience)) throw notFound();
    return { audience: params.audience };
  },
  head: ({ loaderData }) => {
    if (!loaderData)
      return { meta: [{ title: "SYNCLAB" }, { name: "robots", content: "noindex" }] };
    const copy = AUDIENCES[loaderData.audience];
    return {
      meta: [
        { title: `${copy.title} — SYNCLAB` },
        { name: "description", content: copy.metaDescription },
        { property: "og:title", content: copy.title },
        { property: "og:description", content: copy.metaDescription },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: `${PROMO_ORIGIN}/for/${loaderData.audience}` }],
    };
  },
  errorComponent: () => <Missing />,
  notFoundComponent: () => <Missing />,
  component: AudiencePromo,
});

function Missing() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-6 text-center text-foreground">
      <div>
        <h1 className="font-display text-xl font-bold">Page not found</h1>
        <Link to="/" className="mt-4 inline-block text-sm text-primary underline">
          Open the studio
        </Link>
      </div>
    </div>
  );
}

function AudiencePromo() {
  const { audience } = Route.useLoaderData();
  return <PromoPage audience={audience} slug="" source="direct" />;
}
