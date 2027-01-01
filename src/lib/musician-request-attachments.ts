import {
  readAttachments,
  safeFileName,
  type TicketAttachment,
} from "./synclab/support-attachments";

export const MUSICIAN_REQUEST_ATTACHMENT_ROOT = "musician-requests";

export function musicianRequestAttachmentFolder(requestId: string): string {
  return `${MUSICIAN_REQUEST_ATTACHMENT_ROOT}/${requestId}`;
}

/** Public uploads can only land in this new request's own private folder. */
export function musicianRequestAttachmentPath(
  requestId: string,
  index: number,
  name: string,
): string {
  return `${musicianRequestAttachmentFolder(requestId)}/${index + 1}-${safeFileName(name)}`;
}

export function isMusicianRequestAttachmentPath(path: unknown, requestId: string): path is string {
  return (
    typeof path === "string" &&
    !path.includes("..") &&
    path.split("/").length === 3 &&
    path.startsWith(`${musicianRequestAttachmentFolder(requestId)}/`)
  );
}

/** Reads only files belonging to this request, never another request with the same sender. */
export function readMusicianRequestAttachments(
  raw: unknown,
  requestId: string,
): TicketAttachment[] {
  const folder = musicianRequestAttachmentFolder(requestId);
  return readAttachments(raw, folder).filter((file) =>
    isMusicianRequestAttachmentPath(file.path, requestId),
  );
}
