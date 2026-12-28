import { z } from "zod";
import { MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES } from "./synclab/support-attachments";

export const supportTicketSchema = z.object({
  id: z.string().uuid(),
  kind: z.enum(["support", "problem"]),
  name: z.string().trim().max(200),
  email: z.string().trim().email().max(320),
  category: z.string().trim().max(200),
  subject: z.string().trim().min(1).max(300),
  description: z.string().trim().min(1).max(20000),
  expected: z.string().max(10000).default(""),
  steps: z.string().max(10000).default(""),
  project_name: z.string().max(300).default(""),
  diagnostics: z.record(z.string(), z.unknown()).default({}),
  trap: z.string().max(300).default(""),
  attachments: z
    .array(
      z.object({
        path: z.string().max(500),
        name: z.string().max(300),
        size: z.number().int().positive().max(MAX_ATTACHMENT_BYTES),
        type: z.string().max(200),
      }),
    )
    .max(MAX_ATTACHMENTS)
    .default([]),
});
export type SupportTicketData = z.infer<typeof supportTicketSchema>;
