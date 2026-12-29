/** Daily AI allowance per signed-in person (UTC day). Shared by every AI server function. */
export const AI_DAILY_LIMIT = 25;

type Rpc = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

export type Reservation =
  { ok: true; id: string; remaining: number } | { ok: false; error: string };

export const limitMessage = () =>
  `You've used all ${AI_DAILY_LIMIT} AI uses for today. They reset at midnight UTC (7 PM Detroit time in winter, 8 PM in summer).`;

export const PREMIUM_AI_MESSAGE =
  "Generate Stem and spoken vocals aren't included in free SYNCLAB accounts. The remaining studio tools are free.";

/**
 * Reserves one use before calling a paid AI service. Who may use the AI tools is decided
 * in the database as the caller (can_use_ai_tools: founders and Premium plans; not the free
 * accounts), so the browser can't skip it.
 */
export async function reserveAiUse(supabase: unknown, tool: string): Promise<Reservation> {
  const premium = await (supabase as Rpc).rpc("can_use_ai_tools", {});
  if (premium.error)
    return { ok: false, error: "Couldn't check your plan. Try again in a moment." };
  if (premium.data !== true) return { ok: false, error: PREMIUM_AI_MESSAGE };
  const { data, error } = await (supabase as Rpc).rpc("consume_ai_use", {
    _tool: tool,
    _daily_limit: AI_DAILY_LIMIT,
  });
  if (error)
    return { ok: false, error: "Couldn't check your AI allowance. Try again in a moment." };
  const r = data as { id: string | null; remaining: number } | null;
  if (!r?.id) return { ok: false, error: limitMessage() };
  return { ok: true, id: r.id, remaining: r.remaining };
}

/**
 * Gives the use back when the AI service failed without producing anything.
 * Runs with the server's admin client on purpose: the database only lets the service role
 * refund, so a signed-in browser can't call it to dodge the daily limit.
 */
export async function refundAiUse(_supabase: unknown, id: string) {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (supabaseAdmin as unknown as Rpc).rpc("refund_ai_use", { _id: id });
  } catch (err) {
    console.error("ai quota: refund failed", err);
  }
}
