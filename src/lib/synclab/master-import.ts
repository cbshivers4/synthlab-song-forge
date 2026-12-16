import { decodeAudioFile } from "./aiff-decode";
import type { Capture } from "./bounce";

/** Longest outside song Mastering opens: the whole song sits in memory several times while it renders. */
export const MASTER_IMPORT_MAX_SECONDS = 12 * 60;
export const MASTER_IMPORT_ACCEPT =
  "audio/*,video/mp4,.wav,.mp3,.m4a,.aac,.flac,.ogg,.aif,.aiff,.mp4";

/** File name without its extension, safe to reuse for the mastered download. */
export const masterImportName = (filename: string) =>
  filename
    .replace(/\.[a-z0-9]{2,5}$/i, "")
    .replace(/[^\w\-. ]+/g, "")
    .trim() || "imported-song";

/** WAV files at 48 kHz keep their rate; everything else is opened at the release standard 44.1 kHz. */
export function masterImportRate(bytes: ArrayBuffer): 44100 | 48000 {
  if (bytes.byteLength < 28) return 44100;
  const v = new DataView(bytes);
  const riff = v.getUint32(0, false) === 0x52494646 && v.getUint32(8, false) === 0x57415645;
  return riff && v.getUint32(24, true) === 48000 ? 48000 : 44100;
}

/** Stereo capture from decoded channels: mono feeds both sides, extra channels are ignored. */
export function captureFromChannels(channels: Float32Array[], sampleRate: number): Capture {
  const left = channels[0];
  if (!left || left.length === 0) throw new Error("That file has no sound in it.");
  if (left.length / sampleRate > MASTER_IMPORT_MAX_SECONDS) {
    throw new Error(
      `Songs up to ${MASTER_IMPORT_MAX_SECONDS / 60} minutes can be mastered here. Trim this one first.`,
    );
  }
  return {
    left: Float32Array.from(left),
    right: Float32Array.from(channels[1] ?? left),
    sampleRate,
  };
}

/** Opens a finished song from the device for Mastering. Nothing is uploaded or sent anywhere. */
export async function decodeSongForMastering(file: Blob): Promise<Capture> {
  const bytes = await file.arrayBuffer();
  const ctx = new OfflineAudioContext(2, 1, masterImportRate(bytes));
  let buf: AudioBuffer;
  try {
    buf = await decodeAudioFile(ctx, bytes);
  } catch {
    throw new Error("This file could not be opened. Try a WAV, MP3, M4A, FLAC or AIFF file.");
  }
  return captureFromChannels(
    Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c)),
    buf.sampleRate,
  );
}
