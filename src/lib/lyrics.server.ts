import { transcribeAudio } from "@lovable.dev/ai-gateway";
import { lyricLines, type LyricLine } from "@/lib/synclab/clip-tools";

/**
 * Writes down the words sung or spoken in a recording. Uses the transcription model
 * that returns word timings, so each line can be placed on the song.
 */
export async function transcribeLyrics(file: Blob): Promise<{ text: string; lines: LyricLine[] }> {
  const heard = await transcribeAudio({
    model: "google/gemini-3.5-transcribe",
    file,
    timestamp_granularities: ["word"],
  });
  const text = (typeof heard === "string" ? heard : heard.text).trim();
  const words = typeof heard === "string" ? [] : (heard.words ?? []);
  return { text, lines: lyricLines(words, text) };
}
