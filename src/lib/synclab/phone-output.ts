/** Device-only listening protection, never part of a saved mix or offline export. */
export function phoneOutputDevice(userAgent: string): boolean {
  return /iPhone|iPod|Android.*Mobile/i.test(userAgent);
}

/**
 * How much of the mix reaches the phone speaker. A busy kick-and-bass mix peaks near 1.7, so 0.55
 * lands it just at the ceiling's knee: as loud as it can go while the wave is still passed unchanged.
 */
export const PHONE_OUTPUT_HEADROOM = 0.55;
/**
 * Seconds of sound a phone keeps ready. The smallest buffer ("interactive") runs dry on many
 * Android phones when drums and bass play together, which is heard as crackle, hiss and short
 * silences; a slightly deeper buffer plays cleanly and pads still answer quickly.
 */
export const PHONE_AUDIO_BUFFER = 0.05;
/** Computers keep the fastest response; phones trade a few milliseconds for unbroken sound. */
export const audioLatencyHint = (phone: boolean): AudioContextLatencyCategory | number =>
  phone ? PHONE_AUDIO_BUFFER : "interactive";
/** Remove subsonic energy that wastes the small speaker's cone travel, not the saved bass. */
export const PHONE_OUTPUT_LOWCUT = 35;
/** Queue extra notes on phones; live faders/knobs still change existing audio immediately. */
export const playbackScheduleAhead = (phone: boolean) => phone ? 0.6 : 0.3;
/** Level the ceiling curve leaves untouched, and the most it ever lets through. */
export const PHONE_OUTPUT_KNEE = 0.8;
export const PHONE_OUTPUT_CEILING = 0.98;
/** The curve table spans this many times full scale, so even a very hot mix is rounded, not cut. */
export const PHONE_CURVE_RANGE = 2;

/**
 * Fixed level in, fixed level out: unchanged up to the knee, then rounded off towards the ceiling.
 * Nothing here follows the music over time, so a kick can never duck the rest of the song.
 */
export function phoneCeiling(level: number): number {
  const size = Math.abs(level);
  if (size <= PHONE_OUTPUT_KNEE) return level;
  const room = PHONE_OUTPUT_CEILING - PHONE_OUTPUT_KNEE;
  return Math.sign(level) * (PHONE_OUTPUT_KNEE + room * Math.tanh((size - PHONE_OUTPUT_KNEE) / room));
}

export function phoneCeilingCurve(points = 4097): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(points);
  for (let i = 0; i < points; i++) {
    curve[i] = phoneCeiling(((i / (points - 1)) * 2 - 1) * PHONE_CURVE_RANGE);
  }
  return curve;
}

/**
 * A ceiling with no memory: `level` scales what goes in, and only peaks past the knee are rounded.
 * Used wherever sound needs a safety ceiling, because a limiter that reacts over time pumps.
 */
export function ceilingStage(ctx: BaseAudioContext, level = 1) {
  const input = ctx.createGain();
  input.gain.value = level / PHONE_CURVE_RANGE;
  const output = ctx.createWaveShaper();
  output.curve = phoneCeilingCurve();
  input.connect(output);
  return { input, output };
}

/** Build once before playback; native audio nodes do the work without a visual timer. */
export function connectPhoneOutput(ctx: AudioContext, source: AudioNode) {
  const { input: headroom, output: ceiling } = ceilingStage(ctx, PHONE_OUTPUT_HEADROOM);
  const lowcut = ctx.createBiquadFilter();
  lowcut.type = "highpass";
  lowcut.frequency.value = PHONE_OUTPUT_LOWCUT;
  lowcut.Q.value = -3;
  ceiling.oversample = "2x";
  source.disconnect(ctx.destination);
  source.connect(lowcut);
  lowcut.connect(headroom);
  ceiling.connect(ctx.destination);
  return { headroom, ceiling, lowcut };
}

/**
 * Computers: what is heard goes through the same ceiling at full level. A mix below the knee is
 * passed exactly as it is; one that runs past full scale is rounded off instead of being chopped
 * flat by the sound card, which is the harsh distortion of a clipped master. Listening only:
 * meters, recordings and exports are taken before it.
 */
export function connectOutputCeiling(ctx: AudioContext, source: AudioNode) {
  const { input, output } = ceilingStage(ctx, 1);
  source.disconnect(ctx.destination);
  source.connect(input);
  output.connect(ctx.destination);
  return { input, output };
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