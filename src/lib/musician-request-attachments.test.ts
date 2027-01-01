import { describe, expect, it } from "vitest";
import {
  isMusicianRequestAttachmentPath,
  musicianRequestAttachmentPath,
  readMusicianRequestAttachments,
} from "./musician-request-attachments";

const requestId = "11111111-1111-4111-8111-111111111111";
const otherId = "22222222-2222-4222-8222-222222222222";

const file = (path: string) => ({ path, name: "voice.webm", size: 1200, type: "audio/webm" });

describe("musician request attachments", () => {
  it("builds a safe file name inside the request's own folder", () => {
    expect(musicianRequestAttachmentPath(requestId, 0, "My voice: take 1.webm")).toBe(
      `musician-requests/${requestId}/1-My-voice-take-1.webm`,
    );
  });

  it("accepts only the request's own three-part paths", () => {
    expect(
      isMusicianRequestAttachmentPath(`musician-requests/${requestId}/1-a.webm`, requestId),
    ).toBe(true);
    expect(
      isMusicianRequestAttachmentPath(`musician-requests/${otherId}/1-a.webm`, requestId),
    ).toBe(false);
    expect(
      isMusicianRequestAttachmentPath(`musician-requests/${requestId}/nested/1-a.webm`, requestId),
    ).toBe(false);
    expect(
      isMusicianRequestAttachmentPath(`musician-requests/${requestId}/../a.webm`, requestId),
    ).toBe(false);
  });

  it("reads and deletes only files belonging to that request", () => {
    const own = file(`musician-requests/${requestId}/1-voice.webm`);
    const other = file(`musician-requests/${otherId}/1-voice.webm`);
    const traversal = file(`musician-requests/${requestId}/../voice.webm`);
    expect(readMusicianRequestAttachments([own, other, traversal], requestId)).toEqual([own]);
  });
});
