import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { AUDIENCE_IDS, SLUG_PATTERN } from "@/lib/geo/campaigns";

const Slug = z.string().max(48).regex(SLUG_PATTERN);
const Page = z.enum(AUDIENCE_IDS);
const Visitor = z.string().uuid();

/** Public: which promo page a campaign link shows. Returns only what the page displays. */
export const getPromoPage = createServerFn({ method: "GET" })
  .validator((input: unknown) => z.object({ slug: z.string().max(80) }).parse(input))
  .handler(async ({ data }) => {
    const { loadPromoPage } = await import("@/lib/geo/promo.server");
    if (!SLUG_PATTERN.test(data.slug)) {
      return { found: false, audience: "producers" as const, headline: "", subheadline: "" };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return loadPromoPage(supabaseAdmin, data.slug);
  });

/** Public: counts a promo-page visit or button tap. Stores no name and no precise position. */
export const trackPromoEvent = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        slug: z.union([Slug, z.literal("")]),
        page: Page,
        kind: z.enum(["visit", "cta"]),
        source: z.enum(["qr", "link", "ad", "direct"]),
        visitorId: Visitor,
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { recordPromoEvent } = await import("@/lib/geo/promo.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return recordPromoEvent(supabaseAdmin, data);
  });

/** Signed in: credits this account to the promo page it arrived through, once. */
export const claimPromoSignup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z.object({ slug: z.union([Slug, z.literal("")]), page: Page, visitorId: Visitor }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { creditPromoSignup } = await import("@/lib/geo/promo.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return creditPromoSignup(supabaseAdmin, context.userId, data);
  });

/** Founder only: finds a city, neighbourhood or address to centre a zone on. */
export const findPlace = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z.object({ query: z.string().trim().min(2).max(120) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: admin, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error || !admin) throw new Error("Forbidden");
    const { searchPlaces } = await import("@/lib/geo/promo.server");
    try {
      return { places: await searchPlaces(data.query), error: "" };
    } catch (err) {
      console.error("place search failed", err);
      return {
        places: [],
        error: "Place search is unavailable right now. Add the zone with coordinates instead.",
      };
    }
  });
