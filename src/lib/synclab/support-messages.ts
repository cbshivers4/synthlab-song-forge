import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { ATTACHMENT_BUCKET, readAttachments } from "./support-attachments";
import { TEST_MODE, TEST_MODE_MESSAGE } from "./test-mode";

export type SupportMessage = Database["public"]["Tables"]["support_tickets"]["Row"];

export const replyQueryKey = (id: string) => ["support", "replies", id] as const;
export const myMessagesKey = (userId: string) => ["support", "messages", userId] as const;

export async function loadReplies(ticketId: string) {
  if (TEST_MODE) return [];
  const { data, error } = await supabase
    .from("support_ticket_replies")
    .select("id,body,created_at")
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

export async function sendSupportReply(ticketId: string, text: string) {
  if (TEST_MODE) throw new Error(TEST_MODE_MESSAGE);
  const body = text.trim();
  if (!body) throw new Error("Write a reply first.");
  if (body.length > 10000) throw new Error("Replies can contain up to 10,000 characters.");
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) throw new Error("Sign in again to send your reply.");
  // RLS verifies the author's founder role, not the browser's UI state.
  const { error } = await supabase.from("support_ticket_replies").insert({
    ticket_id: ticketId,
    author_id: auth.user.id,
    body,
  });
  if (error) throw error;
}

export async function deleteSupportMessage(
  message: Pick<SupportMessage, "id" | "user_id" | "attachments">,
) {
  if (TEST_MODE) throw new Error(TEST_MODE_MESSAGE);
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
    .map((file) => file.path);
  if (!paths.length) return null;
  const { error: cleanupError } = await supabase.storage.from(ATTACHMENT_BUCKET).remove(paths);
  return cleanupError ? "Message deleted, but its attached files could not be removed." : null;
}
