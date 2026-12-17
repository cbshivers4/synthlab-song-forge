import type { PluginInstance, PluginParam } from "./types";
import { onDispose, shifter, type FxHelpers } from "./fx-dsp";

/**
 * Six FX: six effect slots in a row, each with one effect and one Amount knob. Every effect has
 * its own real signal path between the slot's input and output; an empty slot is a plain wire.
 * Choosing a different effect for a slot rebuilds the unit (no live setter on purpose); Amount,
 * Mix and Output move the running nodes.
 */
export const SIX_SLOTS = 6;

export const SIX_EFFECTS = [
  ["Off", ""],
  ["Low Pass", "Filter"],
  ["High Pass", "Filter"],
  ["Telephone", "Filter"],
  ["Auto Wah", "Filter"],
  ["Chorus", "Modulation"],
  ["Flanger", "Modulation"],
  ["Phaser", "Modulation"],
  ["Tremolo", "Modulation"],
  ["Auto Pan", "Modulation"],
  ["Vibrato", "Modulation"],
  ["Overdrive", "Distortion"],
  ["Fuzz", "Distortion"],
  ["Bit Crush", "Distortion"],
  ["Tape", "Distortion"],
  ["Lo-Fi Radio", "Distortion"],
  ["Room", "Reverb"],
  ["Plate", "Reverb"],
  ["Hall", "Reverb"],
  ["Echo 1/4", "Delay"],
  ["Echo 1/8 Dotted", "Delay"],
  ["Ping Pong", "Delay"],
  ["Slapback", "Delay"],
  ["Dub Echo", "Delay"],
  ["Octave Down", "Pitch"],
  ["Octave Up", "Pitch"],
  ["Fifth Up", "Pitch"],
  ["Thicken", "Pitch"],
  ["Pump", "Rhythm"],
  ["Gate Chop", "Rhythm"],
  ["Widen", "Stereo"],
] as const;
export type SixEffect = (typeof SIX_EFFECTS)[number][0];
export const SIX_EFFECT_NAMES: readonly string[] = SIX_EFFECTS.map(([name]) => name);
const fx = (name: SixEffect) => SIX_EFFECT_NAMES.indexOf(name);

const p = (
  id: string,
  name: string,
  value: number,
  min: number,
  max: number,
  unit?: string,
): PluginParam => ({ id, name, value, min, max, ...(unit ? { unit } : {}) });

export const SIX_PARAMS = () => [
  ...Array.from({ length: SIX_SLOTS }, (_, i) => [
    p(
      `fx${i + 1}`,
      `Effect ${i + 1}`,
      i === 0 ? fx("Echo 1/4") : i === 1 ? fx("Room") : 0,
      0,
      SIX_EFFECTS.length - 1,
    ),
    p(`amt${i + 1}`, `Amount ${i + 1}`, i === 0 ? 0.3 : i === 1 ? 0.25 : 0.5, 0, 1),
  ]).flat(),
  p("mix", "Mix", 1, 0, 1),
  p("output", "Output", 0, -18, 6, "dB"),
];

export const SIX_CHOICES: Record<string, readonly string[]> = Object.fromEntries(
  Array.from({ length: SIX_SLOTS }, (_, i) => [`sixfx:fx${i + 1}`, SIX_EFFECT_NAMES]),
);

/** A preset: the effects in order with their amounts; unused slots are switched off. */
const chain = (...slots: [SixEffect, number][]) => {
  const out: Record<string, number> = { mix: 1, output: 0 };
  for (let i = 0; i < SIX_SLOTS; i++) {
    out[`fx${i + 1}`] = slots[i] ? fx(slots[i]![0]) : 0;
    out[`amt${i + 1}`] = slots[i]?.[1] ?? 0.5;
  }
  return out;
};
export const SIX_RECIPES: [string, Record<string, number>][] = [
  ["Big Echo Room", chain(["Echo 1/4", 0.5], ["Room", 0.45], ["Widen", 0.3])],
  ["Filter Drop", chain(["Low Pass", 0.75], ["Dub Echo", 0.35], ["Hall", 0.3])],
  ["Radio Voice", chain(["Lo-Fi Radio", 0.8], ["Slapback", 0.35], ["Overdrive", 0.3])],
  ["Dusty Tape Loop", chain(["Tape", 0.7], ["Bit Crush", 0.35], ["Chorus", 0.3], ["Room", 0.2])],
  ["Electro Pump", chain(["Pump", 0.8], ["Overdrive", 0.35], ["Widen", 0.5])],
  [
    "Ghetto Tech Chop",
    chain(["Gate Chop", 0.9], ["Fuzz", 0.2], ["Ping Pong", 0.3], ["High Pass", 0.3]),
  ],
  ["Space Phaser", chain(["Phaser", 0.7], ["Echo 1/8 Dotted", 0.4], ["Plate", 0.45])],
  ["Sub Octave Bass", chain(["Octave Down", 0.7], ["Overdrive", 0.4], ["Low Pass", 0.35])],
  ["Shimmer Up", chain(["Octave Up", 0.45], ["Hall", 0.6], ["Chorus", 0.4], ["Widen", 0.4])],
  ["Jet Sweep", chain(["Flanger", 0.8], ["Auto Pan", 0.6], ["Plate", 0.25])],
  ["Wah Funk", chain(["Auto Wah", 0.8], ["Overdrive", 0.3], ["Slapback", 0.25])],
  ["Dub Chamber", chain(["High Pass", 0.25], ["Dub Echo", 0.6], ["Tape", 0.4], ["Hall", 0.35])],
  ["Broken Speaker", chain(["Fuzz", 0.7], ["Telephone", 0.6], ["Tremolo", 0.4])],
  ["Wide Thick Pad", chain(["Thicken", 0.7], ["Chorus", 0.5], ["Widen", 0.6], ["Plate", 0.4])],
];

// Amount → value curves, shared with the tests so the knob ranges stay honest.
export const lowPassHz = (amt: number) => 20000 * Math.pow(0.01, amt);
export const highPassHz = (amt: number) => 20 * Math.pow(200, amt);
export const crushLevels = (amt: number) => Math.max(2, Math.round(Math.pow(2, 8 - 6.5 * amt)));
/** Seconds until the next start of a cycle that is `steps` 16th-steps long. */
export function nextCycle(
  clock: { bpm: number; step: number; time: number },
  steps: number,
  now: number,
) {
  const step = 15 / Math.max(20, clock.bpm);
  const cycle = steps * step;
  let when = clock.time + ((steps - (clock.step % steps)) % steps) * step;
  if (when < now) when += Math.ceil((now - when) / cycle) * cycle;
  return when;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Reverb tail: seeded noise (the same in every render) fading over `seconds`, darker with a lower `tone`. */
export function sixImpulse(ctx: BaseAudioContext, seconds: number, tone: number) {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  let seed = 1234567 + Math.round(seconds * 1000);
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const a = Math.exp((-2 * Math.PI * tone) / ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      lp = a * lp + (1 - a) * rnd();
      // −60 dB at the end of the tail
      data[i] = lp * Math.pow(10, (-3 * i) / length);
    }
  }
  return buffer;
}

type Set = (amt: number, time?: number) => void;

export function buildSixFx(ctx: BaseAudioContext, _pl: PluginInstance, h: FxHelpers) {
  const g = (value = 1) => {
    const node = ctx.createGain();
    node.gain.value = value;
    return node;
  };
  const put = (param: AudioParam, value: number, time?: number) => {
    if (time === undefined) param.value = value;
    else param.setTargetAtTime(value, time, 0.02);
  };
  const bq = (type: BiquadFilterType, freq: number, q = 0.7) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = freq;
    b.Q.value = q;
    return b;
  };
  const sources: AudioScheduledSourceNode[] = [];
  const cleanups: (() => void)[] = [];
  const osc = (type: OscillatorType, freq: number) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    o.start(ctx.currentTime + 0.005);
    sources.push(o);
    return o;
  };
  const clock = () => h.clock?.() ?? { bpm: 120, step: 0, time: ctx.currentTime };
  const beat = () => 60 / Math.max(20, clock().bpm);
  /** Runs `fn` now and whenever the tempo changes or the song jumps. */
  const onTempo = (fn: (time?: number) => void) => {
    fn();
    if (h.onClock) cleanups.push(h.onClock((c) => fn(Math.max(c.time, ctx.currentTime))));
  };
  /** An LFO locked to the song: `steps` 16ths per cycle, restarted on the grid when the song jumps. */
  const songLfo = (type: OscillatorType, steps: number) => {
    const out = g(0);
    let current: OscillatorNode | null = null;
    onTempo(() => {
      const c = clock();
      const cycle = steps * (15 / Math.max(20, c.bpm));
      // a saw starts mid-ramp, so it begins half a cycle early to drop exactly on the grid
      const lead = type === "sawtooth" ? cycle / 2 : 0;
      let when = nextCycle(c, steps, ctx.currentTime + 0.005 + lead) - lead;
      if (when < ctx.currentTime + 0.005) when += cycle;
      const next = ctx.createOscillator();
      next.type = type;
      next.frequency.value = 1 / cycle;
      next.connect(out);
      next.start(when);
      sources.push(next);
      if (current) {
        try {
          current.stop(when);
        } catch {
          /* already stopped */
        }
      }
      current = next;
    });
    return out;
  };
  const shaper = (fn: (x: number) => number, n = 2049) => {
    const ws = ctx.createWaveShaper();
    const c = new Float32Array(n);
    for (let i = 0; i < n; i++) c[i] = fn((i / (n - 1)) * 2 - 1);
    ws.curve = c;
    ws.oversample = "2x";
    return ws;
  };
  const stereo = () => {
    const up = g();
    up.channelCount = 2;
    up.channelCountMode = "explicit";
    up.channelInterpretation = "speakers";
    return up;
  };
  /** Drive into a fixed curve: the input is scaled so `drive` 1 is clean and the level stays even. */
  const driven = (
    input: AudioNode,
    out: AudioNode,
    k: number,
    fn: (x: number) => number,
    makeup = 0.55,
  ) => {
    const pre = g(),
      post = g();
    input.connect(pre);
    pre.connect(shaper((x) => fn(x * k))).connect(post);
    post.connect(out);
    return (drive: number, time?: number) => {
      put(pre.gain, drive / k, time);
      put(post.gain, 1 / Math.pow(drive, makeup), time);
    };
  };
  const reverb = (input: AudioNode, out: AudioNode, seconds: number, tone: number): Set => {
    const conv = ctx.createConvolver();
    conv.buffer = sixImpulse(ctx, seconds, tone);
    const wet = g(0);
    input.connect(out);
    input.connect(conv);
    conv.connect(wet);
    wet.connect(out);
    return (amt, time) => put(wet.gain, amt * amt * 1.6, time);
  };
  /** Feedback echo timed in beats; `colour` shapes every repeat. */
  const echo = (
    input: AudioNode,
    out: AudioNode,
    beats: number | null,
    feedback: (amt: number) => number,
    colour: BiquadFilterNode,
    seconds = 0.11,
  ): Set => {
    const send = g(0),
      delay = ctx.createDelay(4),
      fb = g(0);
    input.connect(out);
    input.connect(send);
    send.connect(delay);
    delay.connect(colour);
    colour.connect(fb);
    fb.connect(delay);
    colour.connect(out);
    if (beats === null) delay.delayTime.value = seconds;
    else onTempo((time) => put(delay.delayTime, clamp(beat() * beats, 0.01, 3.9), time));
    return (amt, time) => {
      put(send.gain, amt, time);
      put(fb.gain, feedback(amt), time);
    };
  };
  const pitched = (input: AudioNode, out: AudioNode, semis: number[], level: number): Set => {
    const wet = g(0);
    input.connect(out);
    for (const s of semis) shifter(ctx, input, wet, s, (o) => sources.push(o));
    wet.connect(out);
    return (amt, time) => put(wet.gain, amt * level, time);
  };

  const make: Record<SixEffect, (input: AudioNode, out: AudioNode) => Set> = {
    Off: (input, out) => {
      input.connect(out);
      return () => {};
    },
    "Low Pass": (input, out) => {
      const f = bq("lowpass", 20000, 1.2);
      input.connect(f).connect(out);
      return (amt, time) => put(f.frequency, lowPassHz(amt), time);
    },
    "High Pass": (input, out) => {
      const f = bq("highpass", 20, 1.2);
      input.connect(f).connect(out);
      return (amt, time) => put(f.frequency, highPassHz(amt), time);
    },
    Telephone: (input, out) => {
      const dry = g(),
        wet = g(0);
      input.connect(dry).connect(out);
      input
        .connect(bq("highpass", 400))
        .connect(bq("lowpass", 2800))
        .connect(bq("peaking", 1400, 1.5))
        .connect(wet);
      wet.connect(out);
      return (amt, time) => {
        put(dry.gain, 1 - amt, time);
        put(wet.gain, amt * 1.6, time);
      };
    },
    "Auto Wah": (input, out) => {
      const dry = g(),
        wet = g(0),
        f = bq("bandpass", 900, 4),
        depth = songLfo("sine", 4);
      depth.gain.value = 1500;
      depth.connect(f.detune);
      input.connect(dry).connect(out);
      input.connect(f).connect(wet);
      wet.connect(out);
      return (amt, time) => {
        put(dry.gain, 1 - amt, time);
        put(wet.gain, amt * 2.2, time);
      };
    },
    Chorus: (input, out) => {
      const d = ctx.createDelay(0.1),
        depth = g(0.004),
        wet = g(0);
      d.delayTime.value = 0.018;
      osc("sine", 0.7).connect(depth);
      depth.connect(d.delayTime);
      input.connect(out);
      input.connect(d).connect(wet);
      wet.connect(out);
      return (amt, time) => put(wet.gain, amt * 0.9, time);
    },
    Flanger: (input, out) => {
      const d = ctx.createDelay(0.05),
        depth = g(0.0022),
        fb = g(0),
        wet = g(0);
      d.delayTime.value = 0.003;
      osc("sine", 0.2).connect(depth);
      depth.connect(d.delayTime);
      input.connect(out);
      input.connect(d).connect(wet);
      d.connect(fb).connect(d);
      wet.connect(out);
      return (amt, time) => {
        put(wet.gain, amt, time);
        put(fb.gain, amt * 0.78, time);
      };
    },
    Phaser: (input, out) => {
      const wet = g(0),
        depth = g(1800),
        lfo = osc("sine", 0.35);
      lfo.connect(depth);
      let node: AudioNode = input;
      for (const freq of [400, 800, 1600, 3200]) {
        const ap = bq("allpass", freq, 0.8);
        depth.connect(ap.detune);
        node.connect(ap);
        node = ap;
      }
      input.connect(out);
      node.connect(wet);
      wet.connect(out);
      return (amt, time) => put(wet.gain, amt, time);
    },
    Tremolo: (input, out) => {
      const amp = g(),
        depth = songLfo("sine", 2);
      depth.connect(amp.gain);
      input.connect(amp).connect(out);
      return (amt, time) => {
        put(amp.gain, 1 - amt / 2, time);
        put(depth.gain, amt / 2, time);
      };
    },
    "Auto Pan": (input, out) => {
      const pan = ctx.createStereoPanner(),
        depth = songLfo("sine", 8);
      depth.connect(pan.pan);
      // a stereo feed keeps the level unchanged in the centre (a mono feed would drop 3 dB)
      input.connect(stereo()).connect(pan).connect(out);
      return (amt, time) => put(depth.gain, amt, time);
    },
    Vibrato: (input, out) => {
      const d = ctx.createDelay(0.05),
        depth = g(0);
      d.delayTime.value = 0.008;
      osc("sine", 5.5).connect(depth);
      depth.connect(d.delayTime);
      input.connect(d).connect(out);
      return (amt, time) => put(depth.gain, amt * 0.003, time);
    },
    Overdrive: (input, out) => {
      const set = driven(input, out, 20, Math.tanh);
      return (amt, time) => set(1 + amt * 19, time);
    },
    Fuzz: (input, out) => {
      const set = driven(input, out, 80, (x) => Math.sign(x) * (1 - Math.exp(-Math.abs(x))), 0.3);
      return (amt, time) => set(1 + amt * 79, time);
    },
    "Bit Crush": (input, out) => {
      const ws = ctx.createWaveShaper();
      const n = 4097;
      input.connect(ws).connect(out);
      let levels = 0;
      return (amt) => {
        const next = crushLevels(amt);
        if (next === levels) return;
        levels = next;
        const c = new Float32Array(n);
        for (let i = 0; i < n; i++) c[i] = Math.round(((i / (n - 1)) * 2 - 1) * levels) / levels;
        ws.curve = c;
      };
    },
    Tape: (input, out) => {
      const sat = g(),
        lp = bq("lowpass", 18000),
        d = ctx.createDelay(0.05),
        depth = g(0);
      d.delayTime.value = 0.004;
      osc("sine", 0.6).connect(depth);
      depth.connect(d.delayTime);
      const set = driven(input, sat, 4, Math.tanh);
      sat.connect(lp).connect(d).connect(out);
      return (amt, time) => {
        set(1 + amt * 3, time);
        put(lp.frequency, 18000 * Math.pow(0.3, amt), time);
        put(depth.gain, amt * 0.0012, time);
      };
    },
    "Lo-Fi Radio": (input, out) => {
      const hp = bq("highpass", 20),
        lp = bq("lowpass", 20000);
      input.connect(hp).connect(lp);
      const set = driven(lp, out, 6, Math.tanh);
      return (amt, time) => {
        put(hp.frequency, 20 * Math.pow(25, amt), time);
        put(lp.frequency, 20000 * Math.pow(0.12, amt), time);
        set(1 + amt * 5, time);
      };
    },
    Room: (input, out) => reverb(input, out, 0.5, 7000),
    Plate: (input, out) => reverb(input, out, 1.4, 12000),
    Hall: (input, out) => reverb(input, out, 3, 5000),
    "Echo 1/4": (input, out) => echo(input, out, 1, (a) => 0.25 + a * 0.4, bq("lowpass", 5000)),
    "Echo 1/8 Dotted": (input, out) =>
      echo(input, out, 0.75, (a) => 0.25 + a * 0.4, bq("lowpass", 6000)),
    "Ping Pong": (input, out) => {
      const send = g(0),
        left = ctx.createDelay(4),
        right = ctx.createDelay(4),
        fb = g(0),
        merge = ctx.createChannelMerger(2);
      input.connect(out);
      input.connect(send).connect(left);
      left.connect(right);
      right.connect(fb).connect(left);
      left.connect(merge, 0, 0);
      right.connect(merge, 0, 1);
      merge.connect(out);
      onTempo((time) => {
        const t = clamp(beat() / 2, 0.01, 3.9);
        put(left.delayTime, t, time);
        put(right.delayTime, t, time);
      });
      return (amt, time) => {
        put(send.gain, amt, time);
        put(fb.gain, 0.2 + amt * 0.4, time);
      };
    },
    Slapback: (input, out) => echo(input, out, null, () => 0.12, bq("lowpass", 7000)),
    "Dub Echo": (input, out) =>
      echo(input, out, 0.75, (a) => 0.45 + a * 0.4, bq("bandpass", 1100, 0.6)),
    "Octave Down": (input, out) => pitched(input, out, [-12], 1),
    "Octave Up": (input, out) => pitched(input, out, [12], 0.9),
    "Fifth Up": (input, out) => pitched(input, out, [7], 0.9),
    Thicken: (input, out) => pitched(input, out, [-0.14, 0.14], 0.7),
    Pump: (input, out) => {
      const amp = g(),
        depth = songLfo("sawtooth", 4);
      depth.connect(amp.gain);
      input.connect(amp).connect(out);
      return (amt, time) => {
        put(amp.gain, 1 - amt / 2, time);
        put(depth.gain, amt / 2, time);
      };
    },
    "Gate Chop": (input, out) => {
      const amp = g(),
        depth = songLfo("square", 2);
      depth.connect(amp.gain);
      input.connect(amp).connect(out);
      return (amt, time) => {
        put(amp.gain, 1 - amt / 2, time);
        put(depth.gain, amt / 2, time);
      };
    },
    Widen: (input, out) => {
      const up = stereo(),
        split = ctx.createChannelSplitter(2),
        merge = ctx.createChannelMerger(2),
        d = ctx.createDelay(0.05);
      input.connect(up).connect(split);
      split.connect(merge, 0, 0);
      split.connect(d, 1);
      d.connect(merge, 0, 1);
      merge.connect(out);
      return (amt, time) => put(d.delayTime, amt * 0.018, time);
    },
  };

  const input = g(),
    output = g(),
    dry = g(),
    wet = g(),
    level = g();
  input.connect(dry).connect(level);
  wet.connect(level);
  level.connect(output);
  let node: AudioNode = input;
  for (let i = 1; i <= SIX_SLOTS; i++) {
    const choice = clamp(Math.round(h.val(`fx${i}`, 0)), 0, SIX_EFFECTS.length - 1);
    const next = i === SIX_SLOTS ? wet : g();
    const set = make[SIX_EFFECT_NAMES[choice] as SixEffect](node, next);
    set(clamp(h.val(`amt${i}`, 0.5), 0, 1));
    h.live(`amt${i}`, (v, t) => set(clamp(v, 0, 1), t));
    node = next;
  }
  const mix = (v: number, time?: number) => {
    put(wet.gain, clamp(v, 0, 1), time);
    put(dry.gain, 1 - clamp(v, 0, 1), time);
  };
  mix(h.val("mix", 1));
  h.live("mix", mix);
  const out = (v: number, time?: number) => put(level.gain, Math.pow(10, v / 20), time);
  out(h.val("output", 0));
  h.live("output", out);
  onDispose(output, () => {
    for (const fn of cleanups) fn();
    for (const s of sources) {
      try {
        s.stop();
      } catch {
        /* never started or already stopped */
      }
    }
  });
  return { input, output };
}
