import { z } from "zod";

export const MUSICIAN_REQUEST_TYPES = ["recording", "collaboration"] as const;

/** Public musician requests: the browser never supplies a recipient or an email template. */
export const musicianRequestSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(320),
  requestType: z.enum(MUSICIAN_REQUEST_TYPES),
  projectName: z.string().trim().max(200).default(""),
  message: z.string().trim().min(1).max(10_000),
  /** Honeypot: a filled hidden field stores the request but sends no owner email. */
  trap: z.string().max(200).default(""),
});

export type MusicianRequestInput = z.infer<typeof musicianRequestSchema>;
