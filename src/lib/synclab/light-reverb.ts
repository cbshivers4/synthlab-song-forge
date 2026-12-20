/**
 * Phone-only listening reverb. The studio reverb is a two-second stereo convolution, which alone
 * used about half of the sound-processing time of a playing song — more than many phones can
 * spare, and a phone that runs out plays silence and crackle. This one is built from a few short
 * echo loops instead, costs a small fraction, and is tuned to the same length and level.
 * Exports and computers keep the full studio reverb.
 */

/** Echo-loop lengths in seconds: spread out and unrelated, so the tail is smooth, not ringing. */
export const LIGHT_REVERB_LOOPS = [0.0297, 0.0371, 0.0411, 0.0437, 0.0487, 0.0533];
/** Seconds for the tail to fall by 60 dB, like the studio reverb's 2.2-second room. */
export const LIGHT_REVERB_SECONDS = 3;
/** Output level that matches the studio reverb's loudness for the same send. */
export const LIGHT_REVERB_LEVEL = 0.085;
const LEFT_SIGNS = [1, 1, 1, -1, -1, -1];
const RIGHT_SIGNS = [1, -1, 1, -1, 1, -1];
const DIFFUSERS = [0.0051, 0.0077];
const DIFFUSION = 0.6;

/** Feedback that makes a loop of `seconds` die away by 60 dB in `tail` seconds. */
export function loopFeedback(seconds: number, tail = LIGHT_REVERB_SECONDS): number {
  return Math.pow(10, (-3 * seconds) / tail);
}

export function lightReverb(ctx: BaseAudioContext): { input: GainNode; output: GainNode } {
  const input = ctx.createGain();
  // Reverb needs no stereo detail going in; one channel halves every loop's work.
  input.channelCount = 1;
  input.channelCountMode = "explicit";
  input.channelInterpretation = "speakers";
  const merge = ctx.createChannelMerger(2);
  const sides = [ctx.createGain(), ctx.createGain()] as const;
  LIGHT_REVERB_LOOPS.forEach((seconds, i) => {
    const delay = ctx.createDelay(0.1);
    delay.delayTime.value = seconds;
    const damp = ctx.createBiquadFilter();
    damp.type = "lowpass";
    damp.frequency.value = 5200;
    // Web Audio counts this in dB: −3 has no resonant peak, so a loop can never feed itself louder.
    damp.Q.value = -3;
    const feedback = ctx.createGain();
    feedback.gain.value = loopFeedback(seconds);
    input.connect(delay);
    delay.connect(damp);
    damp.connect(feedback);
    feedback.connect(delay);
    // Every loop reaches both sides at the same strength, but with a different mix of flipped
    // loops on each side: that difference is what gives the tail its width.
    [LEFT_SIGNS, RIGHT_SIGNS].forEach((signs, channel) => {
      const tap = ctx.createGain();
      tap.gain.value = signs[i] ?? 1;
      delay.connect(tap);
      tap.connect(channel ? sides[1] : sides[0]);
    });
  });
  const output = ctx.createGain();
  output.gain.value = LIGHT_REVERB_LEVEL;
  sides.forEach((side, channel) => {
    // Schroeder diffusers smear the separate echoes into one tail; slightly different per side.
    let node: AudioNode = side;
    for (const base of DIFFUSERS) {
      const sum = ctx.createGain();
      const delay = ctx.createDelay(0.05);
      delay.delayTime.value = base * (channel ? 1.13 : 1);
      const back = ctx.createGain();
      back.gain.value = DIFFUSION;
      const through = ctx.createGain();
      through.gain.value = -DIFFUSION;
      const out = ctx.createGain();
      node.connect(sum);
      sum.connect(delay);
      delay.connect(back);
      back.connect(sum);
      sum.connect(through);
      through.connect(out);
      delay.connect(out);
      node = out;
    }
    node.connect(merge, 0, channel);
  });
  merge.connect(output);
  return { input, output };
}
