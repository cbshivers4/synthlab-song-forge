import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { supportTicketSchema } from "./support-ticket";

export const submitSupportTicket = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => supportTicketSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { storeSupportTicket } = await import("./support-ticket.server");
    return storeSupportTicket(context.supabase, context.userId, data);
  });
