import { notifyOwner } from "@lovable.dev/email-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { SupportTicketData } from "./support-ticket";

/** RLS uses the authenticated caller, and a failed email never loses the stored message. */
export async function storeSupportTicket(
  client: Pick<SupabaseClient<Database>, "from">,
  userId: string,
  data: SupportTicketData,
) {
  if (
    data.attachments.some(
      (a) => !a.path.startsWith(`${userId}/${data.id}/`) || a.path.includes(".."),
    )
  ) {
    return { error: "An attachment does not belong to this message." };
  }
  const { data: existing, error: readError } = await client
    .from("support_tickets")
    .select("id")
    .eq("id", data.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (readError) return { error: "The message could not be checked. Please try again." };
  if (existing) return { error: null };
  if (!existing) {
    const {
      id,
      kind,
      name,
      email,
      category,
      subject,
      description,
      expected,
      steps,
      project_name,
      diagnostics,
      attachments,
    } = data;
    const { error } = await client.from("support_tickets").insert({
      id,
      user_id: userId,
      kind,
      name,
      email,
      category,
      subject,
      description,
      expected,
      steps,
      project_name,
      diagnostics: diagnostics as never,
      attachments: attachments as never,
    });
    if (error) return { error: "The message could not be stored. Please try again." };
  }
  if (!data.trap)
    await notifyOwner(
      {
        subject:
          data.kind === "problem"
            ? "New SYNCLAB problem report"
            : "New SYNCLAB support or contact message",
        text: `Name: ${data.name || "Not provided"}\nEmail: ${data.email}\nCategory: ${data.category}\nSubject: ${data.subject}\n\n${data.description}\n\nExpected: ${data.expected}\nSteps: ${data.steps}\nProject: ${data.project_name || "Not provided"}\nAttachments: ${data.attachments.length}\n\nRead and reply in SYNCLAB Analytics → Messages: https://synclabsapp.com/admin?tab=messages\nMessage ID: ${data.id}`,
        replyTo: data.email,
      },
      { apiKey: process.env["LOVABLE_API_KEY"], idempotencyKey: `synclab-support-${data.id}` },
    );
  return { error: null };
}
