import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { AD_CLICK_MAX_AGE_MS, validGclid } from "./ad-conversion";

/** Signed in: remembers the Google ad click this account arrived through. Sent only with ad permission. */
export const saveAdClick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        gclid: z.string().refine(validGclid),
        capturedAt: z.number().int().positive(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const now = Date.now();
    const at = Math.min(data.capturedAt, now);
    if (now - at > AD_CLICK_MAX_AGE_MS) return { saved: false };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const table = supabaseAdmin.from("ad_click_attributions");
    const { data: existing } = await table
      .select("reported_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    // A purchase already reported keeps its record, so it can never be reported twice.
    if (existing?.reported_at) return { saved: false };
    const { error } = await supabaseAdmin.from("ad_click_attributions").upsert({
      user_id: context.userId,
      gclid: data.gclid,
      captured_at: new Date(at).toISOString(),
      report_attempts: 0,
      last_error: null,
      updated_at: new Date(now).toISOString(),
    });
    return { saved: !error };
  });

/** Signed in: advertising permission was withdrawn, so forget an unreported ad click. */
export const clearAdClick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("ad_click_attributions")
      .delete()
      .eq("user_id", context.userId)
      .is("reported_at", null);
    return { cleared: !error };
  });
