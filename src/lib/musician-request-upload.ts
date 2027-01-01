import { supabase } from "@/integrations/supabase/client";
import { ATTACHMENT_BUCKET, type TicketAttachment } from "./synclab/support-attachments";
import { musicianRequestAttachmentPath } from "./musician-request-attachments";

/** Uploads directly to private storage, keeping large files out of the app server. */
export async function uploadMusicianRequestAttachments(
  requestId: string,
  files: readonly File[],
): Promise<TicketAttachment[]> {
  const bucket = supabase.storage.from(ATTACHMENT_BUCKET);
  const attachments: TicketAttachment[] = [];
  for (const [index, file] of files.entries()) {
    const path = musicianRequestAttachmentPath(requestId, index, file.name);
    const { error } = await bucket.upload(path, file, {
      contentType: file.type || "application/octet-stream",
    });
    if (error) throw new Error(`Couldn't attach ${file.name}: ${error.message}`);
    attachments.push({ path, name: file.name, size: file.size, type: file.type });
  }
  return attachments;
}
