import { z } from "zod";
import { MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES } from "./synclab/support-attachments";
import { isMusicianRequestAttachmentPath } from "./musician-request-attachments";

export const MUSICIAN_REQUEST_TYPES = ["recording", "collaboration"] as const;

/** Public musician requests: the browser never supplies a recipient or an email template. */
const attachmentSchema = z.object({
  path: z.string().max(500),
  name: z.string().max(300),
  size: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
  type: z.string().max(200),
});

export const musicianRequestSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(320),
    requestType: z.enum(MUSICIAN_REQUEST_TYPES),
    projectName: z.string().trim().max(200).default(""),
    message: z.string().trim().min(1).max(10_000),
    /** Honeypot: a filled hidden field stores the request but sends no owner email. */
    trap: z.string().max(200).default(""),
    attachments: z.array(attachmentSchema).max(MAX_ATTACHMENTS).default([]),
  })
  .superRefine((data, ctx) => {
    data.attachments.forEach((file, index) => {
      if (!isMusicianRequestAttachmentPath(file.path, data.id)) {
        ctx.addIssue({
          code: "custom",
          message: "An attachment does not belong to this request.",
          path: ["attachments", index, "path"],
        });
      }
    });
  });

export type MusicianRequestInput = z.infer<typeof musicianRequestSchema>;
export type MusicianRequestForm = Omit<MusicianRequestInput, "id" | "attachments">;
