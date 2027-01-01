import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import {
  ATTACHMENT_BUCKET,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  readAttachments,
  readReplyAttachments,
  replyAttachmentPath,
} from "./support-attachments";
import { TEST_MODE, TEST_MODE_MESSAGE } from "./test-mode";
import { baseMime, isReplyAudioPath, replyAudioPath } from "./voice-message";

export type SupportMessage = Database["public"]["Tables"]["support_tickets"]["Row"];

export const replyQueryKey = (id: string) => ["support", "replies", id] as const;
export const myMessagesKey = (userId: string) => ["support", "messages", userId] as const;

export async function loadReplies(ticketId: string) {
  if (TEST_MODE) return [];
  const { data, error } = await supabase
    .from("support_ticket_replies")
    .select("id,body,created_at,audio_path,attachments,author_id")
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

export async function sendSupportReply(
  ticketId: string,
  text: string,
  audio?: File | null,
  files: readonly File[] = [],
) {
  if (TEST_MODE) throw new Error(TEST_MODE_MESSAGE);
  const body = text.trim();
  if (!body && !audio && files.length === 0)
    throw new Error("Write a reply, record a voice message or attach a file first.");
  if (body.length > 10000) throw new Error("Replies can contain up to 10,000 characters.");
  if (files.length + (audio ? 1 : 0) > MAX_ATTACHMENTS)
    throw new Error(`Up to ${MAX_ATTACHMENTS} attachments per reply, including a voice message.`);
  if (files.some((file) => file.size <= 0)) throw new Error("Empty files can't be attached.");
  if (
    files.some((file) => file.size > MAX_ATTACHMENT_BYTES) ||
    (audio && audio.size > MAX_ATTACHMENT_BYTES)
  )
    throw new Error("Each attachment must be 25 MB or smaller.");
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) throw new Error("Sign in again to send your reply.");

  const bucket = supabase.storage.from(ATTACHMENT_BUCKET);
  const groupId = crypto.randomUUID();
  const uploaded: string[] = [];
  const cleanup = async () => {
    if (uploaded.length) await bucket.remove(uploaded);
  };
  try {
    let audioPath: string | null = null;
    if (audio) {
      const type = baseMime(audio.type);
      audioPath = replyAudioPath(auth.user.id, ticketId, groupId, type);
      const { error } = await bucket.upload(audioPath, audio, { contentType: type });
      if (error) throw new Error(`Couldn't upload the voice message: ${error.message}`);
      uploaded.push(audioPath);
    }
    const attachments = [];
    for (const [index, file] of files.entries()) {
      const path = replyAttachmentPath(auth.user.id, ticketId, groupId, index, file.name);
      const { error } = await bucket.upload(path, file, {
        contentType: file.type || "application/octet-stream",
      });
      if (error) throw new Error(`Couldn't attach ${file.name}: ${error.message}`);
      uploaded.push(path);
      attachments.push({ path, name: file.name, size: file.size, type: file.type });
    }
    // RLS verifies the author and conversation, not the browser's UI state.
    const { error } = await supabase.from("support_ticket_replies").insert({
      ticket_id: ticketId,
      author_id: auth.user.id,
      body: body || (audio ? "Voice message" : "Attached files"),
      audio_path: audioPath,
      attachments: attachments as never,
    });
    if (error) throw error;
  } catch (error) {
    await cleanup();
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
    .select("audio_path,attachments,author_id")
    .eq("ticket_id", message.id);
  const replyFiles = (replyRows ?? []).flatMap((row) => {
    const audio = isReplyAudioPath(row.audio_path, message.id) ? [row.audio_path] : [];
    const attached = readReplyAttachments(row.attachments, row.author_id, message.id).map(
      (file) => file.path,
    );
    return [...audio, ...attached];
  });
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
    .concat(replyFiles);
  if (!paths.length) return null;
  const { error: cleanupError } = await supabase.storage.from(ATTACHMENT_BUCKET).remove(paths);
  return cleanupError ? "Message deleted, but its attached files could not be removed." : null;
}
