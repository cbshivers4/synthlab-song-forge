import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** How many spoken-vocal uses the signed-in person has left today. */
export const aiUsesLeftFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { AI_DAILY_LIMIT } = await import("@/lib/ai-quota");
    const { data, error } = await (
      context.supabase as unknown as {
        rpc: (f: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>;
      }
    ).rpc("ai_uses_left", { _daily_limit: AI_DAILY_LIMIT });
    return error
      ? { ok: false as const }
      : { ok: true as const, left: Number(data), limit: AI_DAILY_LIMIT };
  });
