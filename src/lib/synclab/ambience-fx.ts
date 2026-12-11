import type { PluginInstance, PluginParam } from "./types";
import type { FxHelpers } from "./fx-dsp";

const p = (
  id: string,
  name: string,
  value: number,
  min: number,
  max: number,
  unit?: string,
): PluginParam => ({ id, name, value, min, max, ...(unit ? { unit } : {}) });

export const AMBIENCE_PARAMS = () => [
  p("size", "Room Size", 1, 0.3, 2),
  p("decay", "Decay", 0.8, 0.12, 4, "s"),
  p("predelay", "Pre Delay", 8, 0, 100, "ms"),
  p("diffusion", "Diffusion", 0.7, 0, 1),
  p("damping", "Damping", 6500, 800, 18000, "Hz"),
  p("lowcut", "Low Cut", 120, 20, 1200, "Hz"),
  p("early", "Reflections", 0.7, 0, 1),
  p("tail", "Tail", 0.6, 0, 1),
  p("width", "Width", 1, 0, 1.5),
  p("mix", "Mix", 0.3, 0, 1),
  p("output", "Output", 0, -18, 6, "dB"),
];

export const AMBIENCE_RECIPES: [string, Record<string, number>][] = [
  [
    "Tight Vocal Booth",
    { size: 0.35, decay: 0.18, predelay: 3, damping: 4200, early: 0.8, tail: 0.25, mix: 0.16 },
  ],
  [
    "Drum Room",
    {
      size: 0.65,
      decay: 0.45,
      predelay: 5,
      diffusion: 0.55,
      damping: 8500,
      early: 1,
      tail: 0.5,
      mix: 0.26,
    },
  ],
  [
    "Hitsville Live Room",
    { size: 1.1, decay: 1.05, predelay: 12, damping: 5600, early: 0.8, tail: 0.8, mix: 0.3 },
  ],
  [
    "Dry Wood Room",
    { size: 0.5, decay: 0.28, diffusion: 0.4, damping: 2200, early: 0.9, tail: 0.35, mix: 0.2 },
  ],
  [
    "Bright Tile Room",
    { size: 0.8, decay: 1.3, damping: 15000, diffusion: 0.35, early: 0.95, tail: 0.7, mix: 0.3 },
  ],
  [
    "Piano Studio",
    { size: 1.2, decay: 1.5, predelay: 20, diffusion: 0.9, damping: 7800, width: 1.25, mix: 0.28 },
  ],
  [
    "Acoustic Air",
    { size: 0.7, decay: 0.65, predelay: 16, lowcut: 260, damping: 10000, tail: 0.4, mix: 0.18 },
  ],
  [
    "Short Snare Space",
    { size: 0.4, decay: 0.22, predelay: 2, diffusion: 0.9, early: 0.35, tail: 0.95, mix: 0.34 },
  ],
  [
    "Dark Chamber",
    {
      size: 1.5,
      decay: 2.4,
      predelay: 28,
      diffusion: 1,
      damping: 1600,
      early: 0.4,
      tail: 1,
      mix: 0.36,
    },
  ],
  [
    "Wide Synth Room",
    {
      size: 1.8,
      decay: 2,
      predelay: 35,
      damping: 9000,
      width: 1.5,
      early: 0.5,
      tail: 0.9,
      mix: 0.4,
    },
  ],
  [
    "Small Club",
    {
      size: 1.35,
      decay: 1.2,
      predelay: 10,
      diffusion: 0.5,
      damping: 3600,
      lowcut: 200,
      early: 1,
      mix: 0.32,
    },
  ],
  ["Reflection Only", { size: 1.6, predelay: 22, early: 1, tail: 0, width: 1.3, mix: 0.4 }],
  [
    "Soft Surround",
    {
      size: 2,
      decay: 3.5,
      predelay: 50,
      diffusion: 1,
      damping: 3000,
      early: 0.2,
      tail: 1,
      width: 1.4,
      mix: 0.45,
    },
  ],
  [
    "Mono Room",
    { size: 0.9, decay: 0.55, predelay: 7, diffusion: 0.6, damping: 5000, width: 0, mix: 0.25 },
  ],
];

/** Prime-ish, mutually incommensurate delays avoid a single ringing pitch. */
export const AMBIENCE_LINES = [
  0.0297, 0.0371, 0.0411, 0.0437, 0.0531, 0.0593, 0.0617, 0.0677,
] as const;
/** Gain needed to lose 60 dB over the selected decay, independently of room size. */
export const ambienceFeedback = (seconds: number, decay: number) =>
  Math.pow(0.001, seconds / Math.max(0.12, decay));
/** Drive into one line: loud enough that the room is clearly heard beside the dry sound, eased
 *  back as the feedback rises so long decays ring longer rather than overloading. */
export const ambienceFeed = (feedback: number) =>
  0.75 * Math.pow(Math.max(0.02, 1 - feedback * feedback), 0.25);
/** Diffusion thins the room out: at zero only half the lines sound (separate echoes),
 *  at full all eight blend into a smooth wash. */
export const ambienceDensity = (line: number, diffusion: number) =>
  line % 2 === 0 ? 1 : Math.min(1, Math.max(0, diffusion));
/** Equal-power blend, so turning Mix up brings the room in without the dry sound dropping away. */
export const ambienceMix = (mix: number) => {
  const m = Math.min(1, Math.max(0, mix));
  return { dry: Math.cos((m * Math.PI) / 2), wet: Math.sin((m * Math.PI) / 2) };
};

/** Eight-line stereo feedback delay network, with separate early reflections and diffuse tail.
 * All controls edit existing AudioParams; no buffer generation, chain rebuilds or tail resets.
 */
export function buildAmbienceFx(ctx: BaseAudioContext, _pl: PluginInstance, h: FxHelpers) {
  const values = new Map(AMBIENCE_PARAMS().map((p) => [p.id, h.val(p.id, p.value)]));
  const v = (id: string) => values.get(id) ?? 0;
  const gain = (value = 1) => {
    const g = ctx.createGain();
    g.gain.value = value;
    return g;
  };
  const input = gain(),
    output = gain(),
    dry = gain(),
    wet = gain();
  input.connect(dry);
  dry.connect(output);
  wet.connect(output);
  const set = (param: AudioParam, value: number, time?: number) => {
    if (time === undefined) param.value = value;
    else param.setTargetAtTime(value, time, 0.03);
  };
  const bind = (id: string, apply: (time?: number) => void) => {
    apply();
    h.live(id, (value, time) => {
      values.set(id, value);
      apply(time);
    });
  };
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.Q.value = -6;
  const pre = ctx.createDelay(0.2);
  input.connect(hp);
  hp.connect(pre);
  bind("lowcut", (t) => set(hp.frequency, v("lowcut"), t));
  bind("predelay", (t) => set(pre.delayTime, v("predelay") / 1000, t));

  const split = ctx.createChannelSplitter(2),
    up = gain();
  up.channelCount = 2;
  up.channelCountMode = "explicit";
  up.channelInterpretation = "speakers";
  pre.connect(up);
  up.connect(split);
  const left = gain(),
    right = gain(),
    earlyL = gain(),
    earlyR = gain(),
    tailL = gain(),
    tailR = gain();
  earlyL.connect(left);
  earlyR.connect(right);
  tailL.connect(left);
  tailR.connect(right);
  const earlyTimes = [0.007, 0.011, 0.017, 0.023, 0.031, 0.047];
  const taps = earlyTimes.map((time, i) => {
    const d = ctx.createDelay(0.2),
      g = gain((i % 3 === 1 ? -1 : 1) * 0.7 * Math.pow(0.85, i));
    split.connect(d, i % 2);
    d.connect(g);
    g.connect(i % 2 ? earlyR : earlyL);
    return { d, time };
  });
  const lines = AMBIENCE_LINES.map((time, i) => {
    const d = ctx.createDelay(0.2),
      lp = ctx.createBiquadFilter(),
      fb = gain();
    lp.type = "lowpass";
    // Web Audio low/high-pass Q is in dB, not linear Q. Nonresonant damping
    // must never boost any frequency inside the feedback loop.
    lp.Q.value = -6;
    d.connect(lp);
    lp.connect(fb);
    const feed = gain(0),
      allpass = ctx.createBiquadFilter();
    allpass.type = "allpass";
    allpass.frequency.value = 700 + i * 431;
    split.connect(feed, i % 2);
    feed.connect(allpass);
    allpass.connect(d);
    // Left and right take opposite signs on lines 2-3 and 6-7, so the tail is wide in stereo.
    const l = gain((i < 4 ? 1 : -1) / 2),
      r = gain((i % 4 < 2 ? 1 : -1) / 2);
    lp.connect(l);
    lp.connect(r);
    l.connect(tailL);
    r.connect(tailR);
    return { d, lp, fb, time, allpass, feed };
  });
  // Independent, damped Schroeder combs avoid browser-dependent cycle-breaking
  // across a multi-delay matrix. Allpass diffusers decorrelate their excitation.
  lines.forEach((line) => line.fb.connect(line.d));
  const size = (t?: number) => {
    for (const tap of taps) set(tap.d.delayTime, tap.time * v("size"), t);
    lines.forEach((line, i) => {
      const time = line.time * v("size");
      const feedback = ambienceFeedback(time, v("decay"));
      set(line.d.delayTime, time, t);
      set(line.fb.gain, feedback, t);
      set(line.feed.gain, ambienceFeed(feedback) * ambienceDensity(i, v("diffusion")), t);
    });
  };
  bind("size", size);
  bind("decay", size);
  bind("damping", (t) =>
    lines.forEach((line) =>
      set(line.lp.frequency, Math.min(v("damping"), ctx.sampleRate * 0.45), t),
    ),
  );
  bind("diffusion", (t) => {
    lines.forEach((line) => set(line.allpass.Q, 0.1 + v("diffusion") * 2.5, t));
    size(t);
  });
  bind("early", (t) => {
    set(earlyL.gain, v("early"), t);
    set(earlyR.gain, v("early"), t);
  });
  bind("tail", (t) => {
    set(tailL.gain, v("tail"), t);
    set(tailR.gain, v("tail"), t);
  });

  // M/S width on the wet signal only; dry stereo remains untouched.
  const merge = ctx.createChannelMerger(2);
  const ll = gain(),
    lr = gain(),
    rl = gain(),
    rr = gain();
  left.connect(ll);
  left.connect(lr);
  right.connect(rl);
  right.connect(rr);
  ll.connect(merge, 0, 0);
  rl.connect(merge, 0, 0);
  lr.connect(merge, 0, 1);
  rr.connect(merge, 0, 1);
  merge.connect(wet);
  bind("width", (t) => {
    set(ll.gain, (1 + v("width")) / 2, t);
    set(rr.gain, (1 + v("width")) / 2, t);
    set(lr.gain, (1 - v("width")) / 2, t);
    set(rl.gain, (1 - v("width")) / 2, t);
  });
  bind("mix", (t) => {
    const blend = ambienceMix(v("mix"));
    set(dry.gain, blend.dry, t);
    set(wet.gain, blend.wet, t);
  });
  bind("output", (t) => set(output.gain, Math.pow(10, v("output") / 20), t));
  return { input, output };
}
