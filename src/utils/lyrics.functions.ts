import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { refundAiUse, reserveAiUse } from "@/lib/ai-quota";

/** Largest upload accepted: about ten minutes of 16 kHz one-channel audio. */
const MAX_BYTES = 20 * 1024 * 1024;

/** Writes down the lyrics heard in one audio clip. One AI use per clip. */
export const transcribeLyricsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) => {
    if (!(d instanceof FormData)) throw new Error("Send the clip audio as a file.");
    const file = d.get("file");
    if (!(file instanceof Blob)) throw new Error("Send the clip audio as a file.");
    if (file.size < 1024) throw new Error("This clip is too short to hear any words.");
    if (file.size > MAX_BYTES)
      throw new Error("This clip is too long. Trim it to ten minutes or less.");
    return { file };
  })
  .handler(async ({ data, context }) => {
    const { transcribeLyrics } = await import("@/lib/lyrics.server");
    const use = await reserveAiUse(context.supabase, "lyrics");
    if (!use.ok) return { ok: false as const, error: use.error };
    try {
      const heard = await transcribeLyrics(
        new File([data.file], "clip.wav", { type: "audio/wav" }),
      );
      return { ok: true as const, ...heard, remaining: use.remaining };
    } catch (e) {
      await refundAiUse(context.supabase, use.id);
      console.error("lyrics transcription failed", e);
      const status = (e as { httpStatus?: number })?.httpStatus;
      const error =
        status === 402
          ? "Out of AI credits — add credits to keep writing down lyrics."
          : status === 429
            ? "The lyric writer is busy. Wait a moment, then try again."
            : "The lyrics couldn't be written down. Try again in a moment.";
      return { ok: false as const, error };
    }
  });
