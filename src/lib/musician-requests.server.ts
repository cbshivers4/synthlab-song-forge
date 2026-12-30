import { notifyOwner } from "@lovable.dev/email-js";
import type { MusicianRequestInput } from "./musician-requests";

export type MusicianRequestResult = { error: string | null };

/** Store the request first; a failed notification must never lose the musician's message. */
export async function saveMusicianRequest(
  data: MusicianRequestInput,
): Promise<MusicianRequestResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const id = crypto.randomUUID();
  const { error } = await supabaseAdmin.from("musician_requests").insert({
    id,
    name: data.name,
    email: data.email,
    request_type: data.requestType,
    project_name: data.projectName,
    message: data.message,
  });
  if (error) {
    console.error("musician request insert failed", error);
    return { error: "The request could not be saved. Please try again." };
  }

  if (!data.trap) {
    const kind = data.requestType === "recording" ? "recording" : "collaboration";
    try {
      await notifyOwner(
        {
          subject: `New SYNCLAB ${kind} request`,
          text: [
            `Request type: ${kind}`,
            `Name: ${data.name}`,
            `Email: ${data.email}`,
            `Project or song: ${data.projectName || "(not supplied)"}`,
            "",
            data.message,
            "",
            `Request ID: ${id}`,
            "Read and manage requests: https://synclabsapp.com/admin?tab=requests",
          ].join("\n"),
          replyTo: data.email,
        },
        {
          apiKey: process.env["LOVABLE_API_KEY"],
          idempotencyKey: `synclab-musician-request-${id}`,
        },
      );
    } catch (notifyError) {
      console.error("musician request owner notification failed", notifyError);
      return { error: "The request was saved, but the owner email could not be sent." };
    }
  }
  return { error: null };
}
