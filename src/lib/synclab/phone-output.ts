/** Device-only listening protection, never part of a saved mix or offline export. */
export function phoneOutputDevice(userAgent: string): boolean {
  return /iPhone|iPod|Android.*Mobile/i.test(userAgent);
}

export const PHONE_OUTPUT_HEADROOM = 0.5;

/** Build once before playback; native audio nodes do the work without a visual timer. */
export function connectPhoneOutput(ctx: AudioContext, source: AudioNode) {
  const headroom = ctx.createGain();
  headroom.gain.value = PHONE_OUTPUT_HEADROOM;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -6;
  compressor.knee.value = 6;
  compressor.ratio.value = 20;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.15;
  source.disconnect(ctx.destination);
  source.connect(headroom);
  headroom.connect(compressor);
  compressor.connect(ctx.destination);
  return { headroom, compressor };
}

/** A brief OS interruption must not change the song's transport or recreate its audio graph. */
export function watchPhoneAudio(ctx: AudioContext, visible: () => boolean) {
  let resuming = false;
  const recover = () => {
    if (resuming || !visible() || !["suspended", "interrupted"].includes(ctx.state)) return;
    resuming = true;
    void ctx.resume().catch(() => undefined).finally(() => { resuming = false; });
  };
  ctx.addEventListener("statechange", recover);
  return () => ctx.removeEventListener("statechange", recover);
}