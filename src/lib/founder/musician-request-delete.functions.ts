import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { ATTACHMENT_BUCKET } from "@/lib/synclab/support-attachments";
import { readMusicianRequestAttachments } from "@/lib/musician-request-attachments";

async function requireAdmin(supabase: SupabaseClient<Database>, userId: string) {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || !data) throw new Error("Forbidden");
}

/** Founder-only deletion: the request row and its private files are removed together. */
export const deleteMusicianRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ requestId: z.string().uuid() }).parse(input))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: request, error: readError } = await supabaseAdmin
      .from("musician_requests")
      .select("id,attachments")
      .eq("id", data.requestId)
      .maybeSingle();
    if (readError) throw new Error("The request could not be checked. Please try again.");
    if (!request) throw new Error("That request is no longer here.");

    const { data: deleted, error } = await supabaseAdmin
      .from("musician_requests")
      .delete()
      .eq("id", request.id)
      .select("id")
      .maybeSingle();
    if (error || !deleted) throw new Error("The request could not be deleted. Please try again.");

    const paths = readMusicianRequestAttachments(request.attachments, request.id).map(
      (file) => file.path,
    );
    if (!paths.length) return { warning: null };
    const { error: cleanupError } = await supabaseAdmin.storage
      .from(ATTACHMENT_BUCKET)
      .remove(paths);
    return {
      warning: cleanupError
        ? "Request deleted, but its attached files could not be removed."
        : null,
    };
  });
