import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Founder check — the same role the dashboard's own read policies use.
 * Verified on the server from the caller's token, never from the browser.
 */
async function requireAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || !data) throw new Error("Forbidden");
}

/**
 * Sends the founder's written reply to the musician who asked.
 * The recipient comes from the stored request, never from the browser.
 */
export const sendMusicianReply = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) =>
    z
      .object({
        requestId: z.string().uuid(),
        /** Dedupes a double-pressed Send; a fresh reply gets a fresh id. */
        replyId: z.string().uuid(),
        body: z.string().trim().min(1).max(8000),
      })
      .parse(input),
  )
  .handler(async ({ context, data }) => {
    await requireAdmin(context.supabase, context.userId);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: request, error } = await supabaseAdmin
      .from("musician_requests")
      .select("id, name, email, request_type, project_name, message")
      .eq("id", data.requestId)
      .single();
    if (error || !request) throw new Error("That request is no longer here.");

    const claims = context.claims as Record<string, unknown> | undefined;
    const founderEmail = typeof claims?.["email"] === "string" ? (claims["email"] as string) : "";

    const { sendTemplateEmail } = await import("@/lib/email-templates/send-email");
    const result = await sendTemplateEmail("musician-reply", request.email, {
      templateData: {
        name: request.name,
        reply: data.body,
        originalMessage: request.message,
        requestType: request.request_type,
        projectName: request.project_name,
      },
      idempotencyKey: `musician-reply-${data.replyId}`,
      ...(founderEmail ? { replyTo: founderEmail } : {}),
    });

    // A blocked address is a normal outcome, not a failure: nothing left, so nothing is recorded.
    if (!result.sent) {
      return { sent: false as const, reason: result.reason };
    }

    const { error: saveError } = await supabaseAdmin
      .from("musician_requests")
      .update({ reply_body: data.body, replied_at: new Date().toISOString() })
      .eq("id", request.id);
    if (saveError) throw new Error("The reply sent, but SYNCLAB couldn't record it.");

    return { sent: true as const, reason: null };
  });
