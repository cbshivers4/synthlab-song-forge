import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const startDropboxConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ origin: z.string().max(300) }))
  .handler(async ({ data, context }) =>
    (await import("./dropbox/api.server")).startDropbox(context.userId, data.origin),
  );
export const getDropboxStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) =>
    (await import("./dropbox/api.server")).connectionStatus(context.userId),
  );
export const getDropboxFiles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({ path: z.string().max(2000), cursor: z.string().max(10000).optional() }),
  )
  .handler(async ({ data, context }) =>
    (await import("./dropbox/api.server")).listDropbox(context.userId, data.path, data.cursor),
  );
export const removeDropboxConnection = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) =>
    (await import("./dropbox/api.server")).disconnectDropbox(context.userId),
  );
