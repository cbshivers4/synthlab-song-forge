/** Rules for files people attach to a message to SYNCLAB (pure, tested). */
export const ATTACHMENT_BUCKET = "support-attachments";
export const MAX_ATTACHMENTS = 5;
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;

export type TicketAttachment = { path: string; name: string; size: number; type: string };
type FileLike = { name: string; size: number };

/** Adds picked files to the current list; returns what was kept and why others were refused. */
export function addAttachments<T extends FileLike>(
  current: readonly T[],
  picked: readonly T[],
  reserved = 0,
): { files: T[]; rejected: string[] } {
  const files = [...current];
  const rejected: string[] = [];
  const limit = Math.max(0, MAX_ATTACHMENTS - Math.max(0, Math.floor(reserved)));
  for (const f of picked) {
    if (f.size <= 0) rejected.push(`${f.name} is empty`);
    else if (f.size > MAX_ATTACHMENT_BYTES) rejected.push(`${f.name} is larger than 25 MB`);
    else if (files.some((x) => x.name === f.name && x.size === f.size)) continue;
    else if (files.length >= limit)
      rejected.push(`${f.name} was left out (up to ${MAX_ATTACHMENTS} files per message)`);
    else files.push(f);
  }
  return { files, rejected };
}

/** Storage-safe file name that keeps the extension. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFKD")
    .replace(/[^\w.\- ]+/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/^\.+/, "")
    .slice(-80);
  return cleaned || "file";
}

export function attachmentPath(userId: string, ticketId: string, index: number, name: string) {
  return `${userId}/${ticketId}/${index + 1}-${safeFileName(name)}`;
}

/** Reply files live beside voice replies, under the message they answer. */
export function replyAttachmentPath(
  authorId: string,
  ticketId: string,
  groupId: string,
  index: number,
  name: string,
) {
  return `${authorId}/replies/${ticketId}/${groupId}-${index + 1}-${safeFileName(name)}`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Reads the saved list defensively; only files inside the sender's own folder count. */
export function readAttachments(raw: unknown, userId: string | null): TicketAttachment[] {
  if (!Array.isArray(raw) || !userId) return [];
  const out: TicketAttachment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const path = r["path"];
    if (typeof path !== "string" || !path.startsWith(`${userId}/`) || path.includes("..")) continue;
    out.push({
      path,
      name: typeof r["name"] === "string" ? r["name"] : "file",
      size: typeof r["size"] === "number" ? r["size"] : 0,
      type: typeof r["type"] === "string" ? r["type"] : "",
    });
  }
  return out.slice(0, MAX_ATTACHMENTS);
}

/** Only files belonging to this reply's author and conversation are shown. */
export function readReplyAttachments(
  raw: unknown,
  authorId: string,
  ticketId: string,
): TicketAttachment[] {
  const prefix = `${authorId}/replies/${ticketId}/`;
  return readAttachments(raw, authorId).filter((file) => file.path.startsWith(prefix));
}
