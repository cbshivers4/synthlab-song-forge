/** Files a pad can take: sound files, plus phone screen recordings and videos (their sound is used). */
const PAD_AUDIO_RE = /\.(mp3|wav|wave|aif|aiff|m4a|aac|ogg|flac|webm)$/i;
const PAD_VIDEO_RE = /\.(mp4|mov|m4v)$/i;

export const PAD_FILE_ACCEPT =
  "audio/*,video/mp4,video/quicktime,.mp3,.wav,.aiff,.aif,.m4a,.ogg,.flac,.mp4,.mov,.m4v";

export const isPadVideo = (file: { type: string; name: string }) =>
  file.type.startsWith("video") || PAD_VIDEO_RE.test(file.name);

export const isPadFile = (file: { type: string; name: string }) =>
  file.type.startsWith("audio") || PAD_AUDIO_RE.test(file.name) || isPadVideo(file);

/** Below this peak (about -50 dB) a take holds nothing a listener would hear. */
export const SILENT_TAKE_PEAK = 0.003;

/** True when a recorded take is silence: the source wasn't playing or the phone paused it. */
export const takeIsSilent = (peaks: readonly number[]) =>
  peaks.every((p) => !(Math.abs(p) >= SILENT_TAKE_PEAK));
