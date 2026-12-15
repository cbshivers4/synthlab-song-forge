import { generateSpeech } from "@lovable.dev/ai-gateway";

/** Licensed ElevenLabs voices offered for spoken phrases. */
const VOICES = {
  woman: "g7LVvkPWALzPxOQbF6OE",
  man: "7QN34D2r3hCNwbOYIeK0",
} as const;
export type PhraseVoice = keyof typeof VOICES;

/** Speaks a short phrase and returns the MP3 as base64. */
export async function speakPhrase(text: string, voice: PhraseVoice): Promise<string> {
  const audio = await generateSpeech({
    model: "elevenlabs/eleven_v3",
    text,
    voice_id: VOICES[voice],
    output_format: "mp3_44100_128",
  });
  const bytes = new Uint8Array(await (await audio.blob()).arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
