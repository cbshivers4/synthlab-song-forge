import { generateSpeech } from "@lovable.dev/ai-gateway";
import {
  directedPhrase,
  type PhraseAccent,
  type PhraseVoiceId,
} from "@/lib/synclab/phrase-voices";

/** Speaks a short phrase with one of the licensed voices and returns the MP3 as base64. */
export async function speakPhrase(
  text: string,
  voice: PhraseVoiceId,
  accent?: PhraseAccent | null,
): Promise<string> {
  const audio = await generateSpeech({
    model: "elevenlabs/eleven_v3",
    text: directedPhrase(text, accent),
    voice_id: voice,
    output_format: "mp3_44100_128",
  });
  const bytes = new Uint8Array(await (await audio.blob()).arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
