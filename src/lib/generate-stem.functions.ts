import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { generateStemAudio } from "./generate-stem.server";

export const generateStemFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({
      prompt: z.string().min(3).max(800),
      instrument: z.string().max(60),
      bpm: z.number().min(40).max(240),
      key: z.string().max(20),
    }).parse(data),
  )
  .handler(async ({ data, context }) => generateStemAudio(data, context.supabase));
