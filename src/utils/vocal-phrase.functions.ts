import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { refundAiUse, reserveAiUse } from "@/lib/ai-quota";
import { PHRASE_ACCENTS, PHRASE_VOICE_IDS } from "@/lib/synclab/phrase-voices";

/** Speaks a short phrase for Melody Match's vocal sample. One AI use per phrase. */
export const speakPhraseFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) =>
    z
      .object({
        text: z
          .string()
          .trim()
          .min(1)
          .max(80)
          .regex(/^[\p{L}\p{N} .,!?'’-]+$/u, "Use letters, numbers and simple punctuation only."),
        voice: z.enum(PHRASE_VOICE_IDS),
        accent: z.enum(PHRASE_ACCENTS).nullish(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { speakPhrase } = await import("@/lib/vocal-phrase.server");
    const use = await reserveAiUse(context.supabase, "vocalphrase");
    if (!use.ok) return { ok: false as const, error: use.error };
    try {
      return {
        ok: true as const,
        mp3: await speakPhrase(data.text, data.voice, data.accent),
        remaining: use.remaining,
      };
    } catch (e) {
      await refundAiUse(context.supabase, use.id);
      console.error("vocal phrase failed", e);
      const status = (e as { httpStatus?: number })?.httpStatus;
      const error =
        status === 402
          ? "Out of AI credits — add credits to keep making voices."
          : status === 429
            ? "The voice maker is busy. Wait a moment, then try again."
            : "The voice couldn't be made. Try again in a moment.";
      return { ok: false as const, error };
    }
  });
