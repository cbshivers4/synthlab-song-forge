import { generateMusic, GatewayError } from "@lovable.dev/ai-gateway";
import { refundAiUse, reserveAiUse } from "./ai-quota";

export interface StemBrief {
  prompt: string;
  instrument: string;
  bpm: number;
  key: string;
}

export async function generateStemAudio(brief: StemBrief, client: unknown) {
  const use = await reserveAiUse(client, "genstem");
  if (!use.ok) return { ok: false as const, error: use.error };
  const instrument = brief.instrument || "instrument";
  const text = [
    `Original solo ${instrument} part only, without accompaniment.`,
    `Tempo ${brief.bpm} BPM.${brief.key ? ` Key ${brief.key}.` : ""}`,
    /drum|percussion|hi-hat|hats/i.test(instrument)
      ? "No melodic instruments."
      : "No drums or percussion.",
    /vocal|voice|choir|humming|sing/i.test(instrument) ? "" : "No vocals or spoken words.",
    "Clean, dry, loop-friendly studio recording. Create original music, not an imitation of an existing artist or recording.",
    `Style and mood: ${brief.prompt}`,
  ].join(" ");
  try {
    const result = await generateMusic({
      model: "google/lyria-3-clip-preview",
      input: [{ type: "user_input", content: [{ type: "text", text }] }],
    });
    const bytes = new Uint8Array(await result.arrayBuffer());
    let binary = "";
    for (let i = 0; i < bytes.length; i += 0x8000)
      binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { ok: true as const, mp3: btoa(binary), remaining: use.remaining };
  } catch (error) {
    await refundAiUse(client, use.id);
    return {
      ok: false as const,
      error:
        error instanceof GatewayError && error.httpStatus === 402
          ? "Music generation needs more workspace credits."
          : error instanceof GatewayError && error.httpStatus === 403
            ? "Music generation isn't available for this workspace."
            : "Couldn't generate this part. Your daily use was returned; try again when ready.",
    };
  }
}
