/** Accepted by the File → Import Audio and IMPORT buttons. */
export const AUDIO_IMPORT_ACCEPT = "audio/*,.mp3,.wav,.wave,.aif,.aiff,.m4a,.aac,.ogg,.flac,.webm";

interface ImportActions<C extends { name: string }> {
  /** decodes the file into a waveform clip at the song start; throws when it can't be read */
  makeClip: (file: File) => Promise<C>;
  addTrack: (kind: "audio", name: string) => string;
  addClip: (trackId: string, clip: C) => void;
}

/**
 * Imports an audio file as a waveform clip on a new audio channel. The file is decoded first, so
 * one that can't be read leaves no empty channel behind.
 */
export async function importAudioToTimeline<C extends { name: string }>(
  a: ImportActions<C>,
  file: File,
): Promise<boolean> {
  let clip: C;
  try {
    clip = await a.makeClip(file);
  } catch {
    return false;
  }
  const id = a.addTrack("audio", clip.name);
  if (!id) return false;
  a.addClip(id, clip);
  return true;
}
