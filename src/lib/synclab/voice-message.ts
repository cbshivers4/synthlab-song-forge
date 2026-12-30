/** Rules for voice messages recorded inside Help and the founder inbox (pure, tested). */
export const MAX_VOICE_SECONDS = 300;

const VOICE_MIMES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

/** First recording format this browser supports; "" lets the browser choose its own. */
export function pickVoiceMime(supports: (mime: string) => boolean): string {
  return VOICE_MIMES.find((m) => supports(m)) ?? "";
}

/** "audio/webm;codecs=opus" → "audio/webm". */
export const baseMime = (mime: string) => mime.split(";")[0]?.trim().toLowerCase() || "audio/webm";

export function voiceExtension(mime: string): string {
  const base = baseMime(mime);
  if (base.includes("mp4") || base.includes("aac")) return "m4a";
  if (base.includes("ogg")) return "ogg";
  if (base.includes("wav")) return "wav";
  if (base.includes("mpeg")) return "mp3";
  return "webm";
}

const two = (n: number) => String(n).padStart(2, "0");

export function voiceFileName(at: Date, mime: string): string {
  const stamp = `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}${two(at.getSeconds())}`;
  return `voice-message-${stamp}.${voiceExtension(mime)}`;
}

/** True for files the inbox should show with a player instead of only a link. */
export function isAudioFile(file: { type: string; name: string }): boolean {
  return file.type.startsWith("audio/") || /\.(webm|m4a|mp3|wav|ogg|aac|flac)$/i.test(file.name);
}

/** Voice replies sit in the founder's own folder, under the message they answer. */
export function replyAudioPath(authorId: string, ticketId: string, id: string, mime: string) {
  return `${authorId}/replies/${ticketId}/${id}.${voiceExtension(mime)}`;
}

/** Only paths shaped like a reply to this message are ever played or removed. */
export function isReplyAudioPath(path: unknown, ticketId: string): path is string {
  if (typeof path !== "string" || path.includes("..")) return false;
  const parts = path.split("/");
  return parts.length === 4 && parts[1] === "replies" && parts[2] === ticketId;
}

export function voiceClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${two(s % 60)}`;
}
