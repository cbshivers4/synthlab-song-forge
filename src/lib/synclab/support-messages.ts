import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { ATTACHMENT_BUCKET, readAttachments } from "./support-attachments";
import { TEST_MODE, TEST_MODE_MESSAGE } from "./test-mode";
import { baseMime, isReplyAudioPath, replyAudioPath } from "./voice-message";
import { MAX_ATTACHMENT_BYTES } from "./support-attachments";

export type SupportMessage = Database["public"]["Tables"]["support_tickets"]["Row"];

export const replyQueryKey = (id: string) => ["support", "replies", id] as const;
export const myMessagesKey = (userId: string) => ["support", "messages", userId] as const;

export async function loadReplies(ticketId: string) {
  if (TEST_MODE) return [];
  const { data, error } = await supabase
    .from("support_ticket_replies")
    .select("id,body,created_at,audio_path")
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) throw error;
  return data;
}

export async function loadMyMessages(userId: string) {
  if (TEST_MODE) return [];
  const { data, error } = await supabase
    .from("support_tickets")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data;
}

export async function sendSupportReply(ticketId: string, text: string, audio?: File | null) {
  if (TEST_MODE) throw new Error(TEST_MODE_MESSAGE);
  const body = text.trim();
  if (!body && !audio) throw new Error("Write a reply or record a voice message first.");
  if (body.length > 10000) throw new Error("Replies can contain up to 10,000 characters.");
  if (audio && audio.size > MAX_ATTACHMENT_BYTES)
    throw new Error("The voice message is larger than 25 MB.");
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) throw new Error("Sign in again to send your reply.");
  if (!audio) {
    // RLS verifies the author's founder role, not the browser's UI state.
    const { error } = await supabase.from("support_ticket_replies").insert({
      ticket_id: ticketId,
      author_id: auth.user.id,
      body,
    });
    if (error) throw error;
    return;
  }
  const type = baseMime(audio.type);
  const path = replyAudioPath(auth.user.id, ticketId, crypto.randomUUID(), type);
  const bucket = supabase.storage.from(ATTACHMENT_BUCKET);
  const { error: uploadError } = await bucket.upload(path, audio, { contentType: type });
  if (uploadError) throw new Error(`Couldn't upload the voice message: ${uploadError.message}`);
  const { error } = await supabase.from("support_ticket_replies").insert({
    ticket_id: ticketId,
    author_id: auth.user.id,
    body: body || "Voice message",
    audio_path: path,
  });
  if (error) {
    await bucket.remove([path]);
    throw error;
  }
}

/** A short-lived listening link for one voice reply. */
export async function replyAudioUrl(path: string) {
  const { data, error } = await supabase.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUrl(path, 60 * 60);
  if (error) throw error;
  return data.signedUrl;
}

export async function deleteSupportMessage(
  message: Pick<SupportMessage, "id" | "user_id" | "attachments">,
) {
  if (TEST_MODE) throw new Error(TEST_MODE_MESSAGE);
  // Voice replies are read first: their rows disappear with the message.
  const { data: replyRows } = await supabase
    .from("support_ticket_replies")
    .select("audio_path")
    .eq("ticket_id", message.id);
  const replyAudio = (replyRows ?? [])
    .map((row) => row.audio_path)
    .filter((path): path is string => isReplyAudioPath(path, message.id));
  // Delete must read back the affected id: a denied RLS delete can otherwise look successful.
  const { data, error } = await supabase
    .from("support_tickets")
    .delete()
    .eq("id", message.id)
    .select("id")
    .single();
  if (error) throw error;
  if (!data) throw new Error("The message could not be deleted.");
  // Only this ticket's files, never another message's files in the same user folder.
  const paths = readAttachments(message.attachments, message.user_id)
    .filter((file) => file.path.startsWith(`${message.user_id}/${message.id}/`))
    .map((file) => file.path)
    .concat(replyAudio);
  if (!paths.length) return null;
  const { error: cleanupError } = await supabase.storage.from(ATTACHMENT_BUCKET).remove(paths);
  return cleanupError ? "Message deleted, but its attached files could not be removed." : null;
}
