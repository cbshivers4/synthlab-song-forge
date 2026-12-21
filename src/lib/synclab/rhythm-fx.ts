import type { PluginInstance, PluginParam } from "./types";
import { onDispose, rideInput, type FxClock, type FxHelpers } from "./fx-dsp";

/**
 * Replicator (beat repeat), Tape Cassette and Filterstep. Each builds a real Web Audio path
 * between one input and one output node (insert size 2). Replicator and Filterstep run their
 * patterns from a looping control buffer on the audio clock, lined up with the song position
 * the engine reports (FxClock), so live playback and exports repeat and step on the same beats.
 */
export const RHYTHM_KINDS = ["replicator", "tapecassette", "filterstep"] as const;
export type RhythmKind = (typeof RHYTHM_KINDS)[number];
export const isRhythmKind = (kind: string): kind is RhythmKind =>
  (RHYTHM_KINDS as readonly string[]).includes(kind);

export const RHYTHM_DEVICES: [name: string, kind: RhythmKind][] = [
  ["Replicator", "replicator"],
  ["Tape Cassette", "tapecassette"],
  ["Filterstep", "filterstep"],
];

/** Replicator: how often a repeat section comes round, in 16th steps. */
export const REPLICATOR_INTERVALS = [8, 16, 32, 64] as const;
/** Replicator: length of the repeated slice, in 16th steps. */
export const REPLICATOR_GRIDS = [4, 2, 4 / 3, 1, 2 / 3, 0.5, 0.25] as const;
/** Filterstep: length of one step, in 16th steps. */
export const FILTERSTEP_RATES = [4, 2, 4 / 3, 1, 2 / 3, 0.5] as const;
export const CASSETTE_TYPES = ["I Normal", "II Chrome", "IV Metal"] as const;
/** Per tape type: top of the frequency range, how hard it saturates, hiss level, low bump. */
const CASSETTE_TAPE = [
  { top: 10500, hard: 1, hiss: 1, bump: 3 },
  { top: 14000, hard: 0.8, hiss: 0.62, bump: 2 },
  { top: 17000, hard: 0.6, hiss: 0.45, bump: 1.2 },
] as const;
const SYNC = ["Song", "Own"] as const;

export const RHYTHM_CHOICES: Record<string, readonly string[]> = {
  "replicator:sync": SYNC,
  "replicator:interval": ["2 Beats", "4 Beats", "8 Beats", "16 Beats"],
  "replicator:grid": ["1/4", "1/8", "1/8T", "1/16", "1/16T", "1/32", "1/64"],
  "replicator:mode": ["Mix", "Insert", "Gate"],
  "replicator:hold": ["Pattern", "Freeze"],
  "tapecassette:type": CASSETTE_TYPES,
  "filterstep:sync": SYNC,
  "filterstep:rate": ["1/4", "1/8", "1/8T", "1/16", "1/16T", "1/32"],
  "filterstep:mode": ["Low Pass", "Band Pass", "High Pass", "Notch"],
};
export const RHYTHM_WHOLE = [
  "replicator:start",
  "replicator:length",
  "filterstep:steps",
  "filterstep:stereo",
];

const p = (
  id: string,
  name: string,
  value: number,
  min: number,
  max: number,
  unit?: string,
): PluginParam => ({ id, name, value, min, max, ...(unit ? { unit } : {}) });

const STEP_DEFAULTS = [
  1, 0.25, 0.6, 0.15, 0.85, 0.3, 0.5, 0.1, 0.95, 0.4, 0.7, 0.2, 0.8, 0.35, 0.55, 0,
];

export const RHYTHM_PARAMS: Record<RhythmKind, () => PluginParam[]> = {
  replicator: () => [
    p("interval", "Interval", 1, 0, 3),
    p("start", "Start", 13, 1, 16),
    p("length", "Length", 4, 1, 16),
    p("grid", "Repeat Size", 3, 0, 6),
    p("decay", "Decay", 0.15, 0, 1),
    p("color", "Color", 0, -1, 1),
    p("mode", "Output Mode", 1, 0, 2),
    p("hold", "Hold", 0, 0, 1),
    p("sync", "Sync", 0, 0, 1),
    p("tempo", "Own Tempo", 120, 60, 200, "BPM"),
    p("mix", "Repeat Level", 1, 0, 1),
    p("output", "Output", 0, -18, 6, "dB"),
  ],
  tapecassette: () => [
    p("type", "Tape Type", 0, 0, 2),
    p("drive", "Saturation", 0.35, 0, 1),
    p("wow", "Wow", 0.25, 0, 1),
    p("flutter", "Flutter", 0.2, 0, 1),
    p("hiss", "Hiss", 0.1, 0, 1),
    p("wear", "Dropouts", 0.1, 0, 1),
    p("highcut", "High Cut", 12000, 1500, 20000, "Hz"),
    p("lowcut", "Low Cut", 40, 20, 400, "Hz"),
    p("width", "Width", 0.85, 0, 1),
    p("mix", "Mix", 1, 0, 1),
    p("output", "Output", 0, -18, 6, "dB"),
  ],
  filterstep: () => [
    p("rate", "Step Length", 3, 0, 5),
    p("steps", "Steps", 16, 2, 16),
    p("mode", "Filter Type", 0, 0, 3),
    p("cutoff", "Cutoff", 900, 40, 12000, "Hz"),
    p("resonance", "Resonance", 6, 0.5, 20, "Q"),
    p("range", "Range", 5, 0, 8, "oct"),
    p("glide", "Glide", 0.1, 0, 1),
    p("swing", "Swing", 0, 0, 0.6),
    p("stereo", "Right Offset", 0, 0, 8, "steps"),
    p("drive", "Drive", 0.2, 0, 1),
    p("sync", "Sync", 0, 0, 1),
    p("tempo", "Own Tempo", 120, 60, 200, "BPM"),
    p("mix", "Mix", 1, 0, 1),
    p("output", "Output", 0, -18, 6, "dB"),
    ...STEP_DEFAULTS.map((v, i) => p(`s${i + 1}`, `Step ${i + 1}`, v, 0, 1)),
  ],
};

const steps = (...v: number[]) => Object.fromEntries(v.map((x, i) => [`s${i + 1}`, x]));

type R = [string, Record<string, number>];
export const RHYTHM_RECIPES: Record<RhythmKind, R[]> = {
  replicator: [
    ["Bar End Roll", { start: 13, length: 4, grid: 3, decay: 0.1 }],
    ["Half Bar Stutter", { start: 9, length: 8, grid: 1, decay: 0.25, mode: 1 }],
    ["32nd Buzz Fill", { start: 15, length: 2, grid: 5, decay: 0 }],
    ["Triplet Turnaround", { start: 13, length: 4, grid: 4, decay: 0.2, color: -0.3 }],
    ["Every Two Beats Chop", { interval: 0, start: 13, length: 4, grid: 3, decay: 0.05 }],
    ["Long Phrase Echo", { interval: 3, start: 13, length: 4, grid: 0, decay: 0.45, mode: 0 }],
    ["Dub Fade Repeats", { start: 9, length: 8, grid: 1, decay: 0.7, color: -0.7, mode: 0 }],
    ["Thin Radio Repeats", { start: 11, length: 6, grid: 3, decay: 0.3, color: 0.8 }],
    ["Machine Gun 64ths", { start: 15, length: 2, grid: 6, decay: 0, mix: 0.8 }],
    ["Gate Only Slices", { start: 5, length: 12, grid: 3, mode: 2, decay: 0.1 }],
    ["Downbeat Glitch", { start: 1, length: 2, grid: 5, decay: 0.2, mode: 1 }],
    [
      "Slow Eight Beat Build",
      { interval: 2, start: 9, length: 8, grid: 3, decay: 0.35, color: 0.4 },
    ],
    ["Frozen Loop", { hold: 1, grid: 1, decay: 0, mode: 2 }],
    ["Frozen Grain", { hold: 1, grid: 6, decay: 0, mode: 2, color: -0.2, mix: 0.7 }],
  ],
  tapecassette: [
    [
      "Fresh Chrome",
      { type: 1, drive: 0.2, wow: 0.08, flutter: 0.06, hiss: 0.04, wear: 0, highcut: 16000 },
    ],
    [
      "Car Stereo Mixtape",
      { drive: 0.55, wow: 0.35, flutter: 0.3, hiss: 0.2, wear: 0.2, highcut: 8500, lowcut: 90 },
    ],
    [
      "Worn Walkman",
      { drive: 0.45, wow: 0.7, flutter: 0.55, hiss: 0.3, wear: 0.45, highcut: 6000, width: 0.5 },
    ],
    [
      "Metal Master",
      {
        type: 2,
        drive: 0.3,
        wow: 0.05,
        flutter: 0.05,
        hiss: 0.02,
        wear: 0,
        highcut: 19000,
        width: 1,
      },
    ],
    [
      "Pushed To Red",
      { drive: 1, wow: 0.15, flutter: 0.15, hiss: 0.12, highcut: 9000, output: -5 },
    ],
    ["Seasick Wobble", { wow: 1, flutter: 0.2, drive: 0.25, hiss: 0.08, wear: 0.1 }],
    ["Nervous Flutter", { wow: 0.1, flutter: 1, drive: 0.3, hiss: 0.1 }],
    [
      "Dusty Lo-Fi Beat",
      {
        drive: 0.6,
        wow: 0.45,
        flutter: 0.35,
        hiss: 0.35,
        wear: 0.3,
        highcut: 4500,
        lowcut: 120,
        width: 0.6,
      },
    ],
    [
      "Answering Machine",
      {
        drive: 0.8,
        wow: 0.3,
        flutter: 0.5,
        hiss: 0.4,
        wear: 0.5,
        highcut: 2800,
        lowcut: 350,
        width: 0,
      },
    ],
    [
      "Warm Glue",
      { type: 1, drive: 0.5, wow: 0.05, flutter: 0.03, hiss: 0, wear: 0, highcut: 13000, mix: 0.7 },
    ],
    [
      "Chewed Tape",
      { drive: 0.5, wow: 0.85, flutter: 0.8, hiss: 0.25, wear: 1, highcut: 5000, width: 0.4 },
    ],
    [
      "Hiss Only Character",
      { drive: 0.05, wow: 0, flutter: 0, hiss: 0.6, wear: 0, highcut: 20000, type: 2 },
    ],
    [
      "Mono Boombox",
      {
        drive: 0.65,
        wow: 0.3,
        flutter: 0.25,
        hiss: 0.18,
        wear: 0.15,
        highcut: 7000,
        lowcut: 150,
        width: 0,
      },
    ],
    [
      "Dark Demo Tape",
      { drive: 0.4, wow: 0.5, flutter: 0.15, hiss: 0.15, wear: 0.25, highcut: 3200, lowcut: 60 },
    ],
  ],
  filterstep: [
    ["Sixteenth Acid", { resonance: 12, cutoff: 600, range: 6, glide: 0.05, drive: 0.4 }],
    [
      "Rising Stairs",
      {
        ...steps(
          0,
          0.07,
          0.13,
          0.2,
          0.27,
          0.33,
          0.4,
          0.47,
          0.53,
          0.6,
          0.67,
          0.73,
          0.8,
          0.87,
          0.93,
          1,
        ),
        glide: 0,
        resonance: 8,
      },
    ],
    [
      "Falling Stairs",
      {
        ...steps(
          1,
          0.93,
          0.87,
          0.8,
          0.73,
          0.67,
          0.6,
          0.53,
          0.47,
          0.4,
          0.33,
          0.27,
          0.2,
          0.13,
          0.07,
          0,
        ),
        glide: 0,
        resonance: 8,
      },
    ],
    [
      "Offbeat Open",
      {
        ...steps(0.1, 0.1, 1, 0.1, 0.1, 0.1, 1, 0.1, 0.1, 0.1, 1, 0.1, 0.1, 0.1, 1, 0.1),
        cutoff: 1200,
        range: 6,
        glide: 0.2,
      },
    ],
    [
      "Smooth Wave",
      {
        ...steps(
          0.5,
          0.69,
          0.85,
          0.96,
          1,
          0.96,
          0.85,
          0.69,
          0.5,
          0.31,
          0.15,
          0.04,
          0,
          0.04,
          0.15,
          0.31,
        ),
        glide: 1,
        resonance: 3,
        rate: 1,
      },
    ],
    [
      "Eighth Note Pump",
      { rate: 1, steps: 8, ...steps(1, 0.2, 0.8, 0.2, 1, 0.2, 0.6, 0.4), glide: 0.3, cutoff: 700 },
    ],
    ["Triplet Shuffle", { rate: 4, steps: 12, glide: 0.15, resonance: 9, cutoff: 800 }],
    ["Swung House", { swing: 0.45, resonance: 5, cutoff: 1100, range: 4, drive: 0.3 }],
    [
      "High Pass Chop",
      {
        mode: 2,
        cutoff: 500,
        range: 6,
        glide: 0,
        resonance: 4,
        ...steps(0, 1, 0, 0.6, 0, 1, 0.3, 0.6, 0, 1, 0, 0.6, 0, 1, 0.8, 0.4),
      },
    ],
    ["Band Pass Talker", { mode: 1, cutoff: 1000, resonance: 14, range: 4, glide: 0.45 }],
    ["Notch Sweep Steps", { mode: 3, cutoff: 1500, resonance: 2, range: 5, glide: 0.6, rate: 1 }],
    ["Wide Stereo Steps", { stereo: 4, resonance: 7, glide: 0.1, cutoff: 1000 }],
    [
      "Five Step Polyrhythm",
      { steps: 5, ...steps(1, 0.2, 0.7, 0, 0.5), resonance: 10, glide: 0.05 },
    ],
    [
      "Slow Quarter Notes",
      {
        rate: 0,
        steps: 8,
        ...steps(0.9, 0.3, 0.6, 0.1, 1, 0.4, 0.7, 0.2),
        glide: 0.5,
        resonance: 4,
        mix: 0.8,
      },
    ],
  ],
};

// ── Pure helpers (tested) ───────────────────────────────────────────────────────
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const frac = (x: number) => x - Math.floor(x);
const pick = <T>(list: readonly T[], v: number): T =>
  list[clamp(Math.round(v), 0, list.length - 1)] as T;

/** Whether the Replicator is repeating at a position 0..1 of its interval (16 slots, wrapping). */
export function replicatorHolds(pos01: number, start: number, length: number): boolean {
  const slot = frac(pos01) * 16;
  const from = clamp(Math.round(start), 1, 16) - 1;
  const len = clamp(Math.round(length), 1, 16);
  return frac((slot - from) / 16) * 16 < len;
}

/** Volume kept by each repeat after the first. */
export const replicatorKeep = (decay: number) => 1 - 0.6 * clamp(decay, 0, 1);

/** Where the song is inside a cycle (0..1) at an audio-clock time. */
export function songPhase(clock: FxClock, time: number, cycleSteps: number): number {
  const stepSeconds = 60 / Math.max(1, clock.bpm) / 4;
  return frac((clock.step + (time - clock.time) / stepSeconds) / Math.max(1e-6, cycleSteps));
}

/** Step heights (0..1) written over one cycle; swing delays every second step. */
export function fillStepCycle(
  out: Float32Array,
  values: readonly number[],
  count: number,
  swing: number,
  rotate = 0,
) {
  const n = clamp(Math.round(count), 1, values.length);
  const late = clamp(swing, 0, 0.6) * 0.5;
  for (let i = 0; i < out.length; i++) {
    const pos = (i / out.length) * n;
    let k = Math.floor(pos);
    // An off-beat step starts late, so its early part still belongs to the step before it.
    if (k % 2 === 1 && pos - k < late) k -= 1;
    out[i] = (values[(((k + Math.round(rotate)) % n) + n) % n] ?? 0.5) - 0.5;
  }
}

/** Highest frequency a tape type lets through at a given High Cut and Saturation. */
export function cassetteTop(type: number, highcut: number, drive: number): number {
  return Math.min(highcut, pick(CASSETTE_TAPE, type).top) * (1 - 0.25 * clamp(drive, 0, 1));
}
export const cassetteBump = (type: number) => pick(CASSETTE_TAPE, type).bump;

// ── DSP ─────────────────────────────────────────────────────────────────────────
const BW = -3.0103;
const db = (d: number) => Math.pow(10, d / 20);
const glide = (param: AudioParam, v: number, t: number, tc = 0.015) =>
  param.setTargetAtTime(v, t, tc);
const curve = (fn: (x: number) => number, n = 2048) => {
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = fn((i / (n - 1)) * 2 - 1);
  return c;
};
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed / 2147483647) * 2 - 1;
};
const CYCLE = 4096;

export function buildRhythmFx(
  ctx: BaseAudioContext,
  pl: PluginInstance,
  h: FxHelpers,
): { input: GainNode; output: GainNode } {
  const kind = pl.kind as RhythmKind;
  const input = ctx.createGain(),
    output = ctx.createGain(),
    wet = ctx.createGain(),
    dry = ctx.createGain();
  input.connect(dry);
  dry.connect(output);
  wet.connect(output);

  // Newest knob values, so one control's update can read its neighbours.
  const now = new Map<string, number>();
  const val = (id: string, fallback: number) => now.get(id) ?? h.val(id, fallback);
  const handlers = new Map<string, ((v: number, t: number) => void)[]>();
  const on = (ids: string | string[], fn: (v: number, t: number) => void) => {
    for (const id of typeof ids === "string" ? [ids] : ids) {
      const list = handlers.get(id) ?? [];
      list.push(fn);
      handlers.set(id, list);
    }
  };
  const wire = () => {
    for (const [id, list] of handlers)
      h.live(id, (v, t) => {
        now.set(id, v);
        for (const fn of list) fn(v, t);
      });
  };

  const sources: AudioScheduledSourceNode[] = [];
  const cleanups: (() => void)[] = [];
  onDispose(output, () => {
    for (const s of sources) {
      try {
        s.stop();
      } catch {
        /* not started */
      }
    }
    for (const c of cleanups) c();
  });
  const t0 = ctx.currentTime + 0.005;
  const gain = (v = 1) => {
    const g = ctx.createGain();
    g.gain.value = v;
    return g;
  };
  const nyq = ctx.sampleRate / 2 - 100;
  const bq = (type: BiquadFilterType, f: number, q = BW) => {
    const b = ctx.createBiquadFilter();
    b.type = type;
    b.frequency.value = clamp(f, 10, nyq);
    b.Q.value = q;
    return b;
  };
  const stereoUp = (src: AudioNode) => {
    const g = ctx.createGain();
    g.channelCount = 2;
    g.channelCountMode = "explicit";
    g.channelInterpretation = "speakers";
    src.connect(g);
    return g;
  };
  const level = () => {
    output.gain.value = db(val("output", 0));
    on("output", (v, t) => glide(output.gain, db(v), t));
  };

  /**
   * One cycle of a control signal, looped on the audio clock. In Song Tempo it restarts at the
   * song's own position whenever the engine reports a tempo change or a jump (play, seek, loop).
   */
  const cycle = (
    channels: number,
    target: AudioNode,
    fill: (ch: number, data: Float32Array) => void,
    cycleSteps: () => number,
  ) => {
    let src: AudioBufferSourceNode | null = null;
    let anchor = { t: t0, phase: 0, seconds: 1 };
    const synced = () => Math.round(val("sync", 0)) === 0 && !!h.clock;
    const bpm = () => (synced() ? h.clock!().bpm : val("tempo", 120));
    const restart = (at: number) => {
      const t = Math.max(at, ctx.currentTime + 0.003);
      const seconds = Math.max(0.02, (cycleSteps() * 60) / Math.max(1, bpm()) / 4);
      const phase = synced()
        ? songPhase(h.clock!(), t, cycleSteps())
        : frac(anchor.phase + Math.max(0, t - anchor.t) / anchor.seconds);
      const buf = ctx.createBuffer(channels, CYCLE, ctx.sampleRate);
      for (let ch = 0; ch < channels; ch++) fill(ch, buf.getChannelData(ch));
      const next = ctx.createBufferSource();
      next.buffer = buf;
      next.loop = true;
      next.playbackRate.value = buf.duration / seconds;
      next.connect(target);
      next.start(t, phase * buf.duration);
      sources.push(next);
      const old = src;
      if (old) {
        old.onended = () => {
          old.disconnect();
          const i = sources.indexOf(old);
          if (i >= 0) sources.splice(i, 1);
        };
        try {
          old.stop(t);
        } catch {
          /* not started */
        }
      }
      src = next;
      anchor = { t, phase, seconds };
    };
    restart(t0);
    on(["sync", "tempo"], (_v, t) => restart(t));
    if (h.onClock) {
      cleanups.push(
        h.onClock(() => {
          if (synced()) restart(h.clock!().time);
        }),
      );
    }
    return restart;
  };

  switch (kind) {
    case "replicator": {
      // The line always holds the last slice. While the hold signal is up the input is shut,
      // the slice feeds itself and is sent to the output: that is the repeat.
      const hold = ctx.createWaveShaper();
      hold.curve = curve((x) => clamp(x, 0, 1));
      const freeze = ctx.createConstantSource();
      freeze.offset.value = Math.round(val("hold", 0));
      freeze.connect(hold);
      freeze.start(t0);
      sources.push(freeze);
      const bpm = () =>
        Math.round(val("sync", 0)) === 0 && h.clock ? h.clock().bpm : val("tempo", 120);
      const slice = () =>
        clamp((pick(REPLICATOR_GRIDS, val("grid", 3)) * 60) / Math.max(1, bpm()) / 4, 0.004, 2);
      const line = ctx.createDelay(2.05);
      line.delayTime.value = slice();
      const inGate = gain(1),
        wetGate = gain(0),
        fb = gain(0),
        dryGate = gain(1);
      const lp = bq("lowpass", 18000),
        hp = bq("highpass", 20);
      const color = (c: number, t?: number) => {
        const lo = c < 0 ? 18000 * Math.pow(800 / 18000, -c) : 18000;
        const hi = c > 0 ? 20 * Math.pow(1500 / 20, c) : 20;
        if (t === undefined) {
          lp.frequency.value = clamp(lo, 10, nyq);
          hp.frequency.value = hi;
        } else {
          glide(lp.frequency, clamp(lo, 10, nyq), t);
          glide(hp.frequency, hi, t);
        }
      };
      color(val("color", 0));
      const shut = gain(-1),
        keep = gain(replicatorKeep(val("decay", 0.15))),
        duck = gain(0);
      hold.connect(wetGate.gain);
      hold.connect(shut);
      shut.connect(inGate.gain);
      hold.connect(keep);
      keep.connect(fb.gain);
      hold.connect(duck);
      duck.connect(dryGate.gain);
      input.connect(inGate);
      inGate.connect(line);
      line.connect(lp);
      lp.connect(hp);
      hp.connect(fb);
      fb.connect(line);
      line.connect(wetGate);
      wetGate.connect(wet);
      // The dry path is switched by the output mode, so the shared dry gain stays shut.
      dry.gain.value = 0;
      input.connect(dryGate);
      dryGate.connect(output);
      const mode = (t?: number) => {
        const m = Math.round(val("mode", 1));
        const base = m === 2 ? 0 : 1,
          cut = m === 1 ? -1 : 0;
        if (t === undefined) {
          dryGate.gain.value = base;
          duck.gain.value = cut;
        } else {
          glide(dryGate.gain, base, t);
          glide(duck.gain, cut, t);
        }
      };
      mode();
      wet.gain.value = val("mix", 1);
      const restart = cycle(
        1,
        hold,
        (_ch, data) => {
          for (let i = 0; i < data.length; i++)
            data[i] = replicatorHolds(i / data.length, val("start", 13), val("length", 4)) ? 1 : 0;
        },
        () => pick(REPLICATOR_INTERVALS, val("interval", 1)),
      );
      const retime = (t: number) => glide(line.delayTime, slice(), t, 0.004);
      on(["start", "length", "interval"], (_v, t) => restart(t));
      on(["grid", "sync", "tempo"], (_v, t) => retime(t));
      if (h.onClock) cleanups.push(h.onClock((c) => retime(Math.max(c.time, ctx.currentTime))));
      on("hold", (v, t) => glide(freeze.offset, Math.round(v), t, 0.003));
      on("decay", (v, t) => glide(keep.gain, replicatorKeep(v), t));
      on("color", (v, t) => color(v, t));
      on("mode", (_v, t) => mode(t));
      on("mix", (v, t) => glide(wet.gain, v, t));
      level();
      break;
    }
    case "tapecassette": {
      const tape = () => pick(CASSETTE_TAPE, val("type", 0));
      const sat = ctx.createWaveShaper();
      sat.oversample = "2x";
      const shape = () => {
        const k = 1 + val("drive", 0.35) * 6 * tape().hard;
        // A little asymmetry gives the even harmonics tape adds; the low cut removes the offset.
        // Saturation adds grit, not volume: most of the level it adds is taken back out.
        const even = 0.95 / Math.pow(k, 0.7);
        sat.curve = curve((x) => (Math.tanh((x + 0.08 * x * x) * k) / Math.tanh(k)) * even);
      };
      shape();
      const bump = ctx.createBiquadFilter();
      bump.type = "peaking";
      bump.frequency.value = 90;
      bump.Q.value = 0.8;
      bump.gain.value = tape().bump;
      // Wow and flutter: the playback speed drifts because the read point of a short line moves.
      const line = ctx.createDelay(0.05);
      line.delayTime.value = 0.007;
      const wobble = (hz: number, depth: number) => {
        const o = ctx.createOscillator();
        o.frequency.value = hz;
        const g = gain(depth);
        o.connect(g);
        g.connect(line.delayTime);
        o.start(t0);
        sources.push(o);
        return g;
      };
      const WOW = [0.003, 0.0018],
        FLUTTER = [0.00012, 0.00004];
      const wows = [wobble(0.55, 0), wobble(0.23, 0)],
        flutters = [wobble(6.1, 0), wobble(13.7, 0)];
      const setWobble = (list: GainNode[], depth: number[], amount: number, t?: number) =>
        list.forEach((g, i) => {
          if (t === undefined) g.gain.value = depth[i]! * amount;
          else glide(g.gain, depth[i]! * amount, t, 0.05);
        });
      setWobble(wows, WOW, val("wow", 0.25));
      setWobble(flutters, FLUTTER, val("flutter", 0.2));
      const top = () =>
        clamp(cassetteTop(val("type", 0), val("highcut", 12000), val("drive", 0.35)), 200, nyq);
      const hp = bq("highpass", val("lowcut", 40)),
        lp = bq("lowpass", top()),
        lp2 = bq("lowpass", top() * 1.4);
      // Dropouts: a fixed, seeded run of short dips in level, like worn oxide passing the head.
      const drop = gain(1);
      const dipRate = 8000;
      const dips = ctx.createBuffer(1, dipRate * 11, dipRate);
      {
        const d = dips.getChannelData(0),
          r = rng(90210);
        let at = 0.4;
        while (at < 10.5) {
          const len = 0.04 + Math.abs(r()) * 0.2,
            deep = 0.3 + Math.abs(r()) * 0.7;
          const a = Math.floor(at * dipRate),
            n = Math.floor(len * dipRate);
          for (let i = 0; i < n && a + i < d.length; i++)
            d[a + i] = deep * 0.5 * (1 - Math.cos((2 * Math.PI * i) / n));
          at += len + 0.15 + Math.abs(r()) * 1.3;
        }
      }
      const dipSrc = ctx.createBufferSource();
      dipSrc.buffer = dips;
      dipSrc.loop = true;
      const dipDepth = gain(-0.75 * val("wear", 0.1));
      dipSrc.connect(dipDepth);
      dipDepth.connect(drop.gain);
      dipSrc.start(t0);
      sources.push(dipSrc);
      // Width: full stereo down to mono, like a narrow cassette head.
      const split = ctx.createChannelSplitter(2),
        merge = ctx.createChannelMerger(2);
      const same = [gain(), gain()],
        cross = [gain(), gain()];
      const setWidth = (w: number, t?: number) => {
        const a = (1 + clamp(w, 0, 1)) / 2,
          b = 1 - a;
        for (const g of same) {
          if (t === undefined) g.gain.value = a;
          else glide(g.gain, a, t);
        }
        for (const g of cross) {
          if (t === undefined) g.gain.value = b;
          else glide(g.gain, b, t);
        }
      };
      setWidth(val("width", 0.85));
      const up = stereoUp(input);
      up.connect(sat);
      sat.connect(bump);
      bump.connect(line);
      line.connect(hp);
      hp.connect(lp);
      lp.connect(lp2);
      lp2.connect(drop);
      drop.connect(split);
      for (const ch of [0, 1]) {
        split.connect(same[ch]!, ch);
        split.connect(cross[ch]!, ch);
        same[ch]!.connect(merge, 0, ch);
        cross[ch]!.connect(merge, 0, 1 - ch);
      }
      merge.connect(wet);
      // Hiss: seeded stereo noise, brighter at the top like real tape noise.
      const noise = ctx.createBuffer(2, Math.round(ctx.sampleRate * 3.7), ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const d = noise.getChannelData(ch),
          r = rng(1717 + ch * 7919);
        for (let i = 0; i < d.length; i++) d[i] = r();
      }
      const hissSrc = ctx.createBufferSource();
      hissSrc.buffer = noise;
      hissSrc.loop = true;
      const hissHp = bq("highpass", 300);
      const hissShelf = ctx.createBiquadFilter();
      hissShelf.type = "highshelf";
      hissShelf.frequency.value = 4000;
      hissShelf.gain.value = 6;
      const hissLevel = () => 0.012 * Math.pow(val("hiss", 0.1), 1.5) * tape().hiss;
      const hiss = gain(hissLevel());
      hissSrc.connect(hissHp);
      hissHp.connect(hissShelf);
      hissShelf.connect(hiss);
      // Tape noise rides the sound coming in, so the deck is silent while nothing plays.
      const hissRide = rideInput(ctx, input);
      hiss.connect(hissRide);
      hissRide.connect(wet);
      hissSrc.start(t0);
      sources.push(hissSrc);
      const setMix = (m: number, t?: number) => {
        const w = Math.sin((m * Math.PI) / 2),
          d = Math.cos((m * Math.PI) / 2);
        if (t === undefined) {
          wet.gain.value = w;
          dry.gain.value = d;
        } else {
          glide(wet.gain, w, t);
          glide(dry.gain, d, t);
        }
      };
      setMix(val("mix", 1));
      const band = (t: number) => {
        glide(lp.frequency, top(), t);
        glide(lp2.frequency, clamp(top() * 1.4, 200, nyq), t);
      };
      on(["type", "drive"], (_v, t) => {
        shape();
        band(t);
      });
      on("type", (_v, t) => {
        glide(bump.gain, tape().bump, t);
        glide(hiss.gain, hissLevel(), t);
      });
      on("highcut", (_v, t) => band(t));
      on("lowcut", (v, t) => glide(hp.frequency, v, t));
      on("wow", (v, t) => setWobble(wows, WOW, v, t));
      on("flutter", (v, t) => setWobble(flutters, FLUTTER, v, t));
      on("hiss", (_v, t) => glide(hiss.gain, hissLevel(), t));
      on("wear", (v, t) => glide(dipDepth.gain, -0.75 * v, t));
      on("width", (v, t) => setWidth(v, t));
      on("mix", (v, t) => setMix(v, t));
      level();
      break;
    }
    case "filterstep": {
      const types: BiquadFilterType[] = ["lowpass", "bandpass", "highpass", "notch"];
      const drive = ctx.createWaveShaper();
      drive.oversample = "2x";
      const setDrive = (d: number) => {
        const k = 1 + d * 8;
        drive.curve = curve((x) => (Math.tanh(x * k) / Math.tanh(k)) * (1 - d * 0.25));
      };
      setDrive(val("drive", 0.2));
      input.connect(drive);
      const split = ctx.createChannelSplitter(2),
        merge = ctx.createChannelMerger(2);
      stereoUp(drive).connect(split);
      const mode = () => pick(types, val("mode", 0));
      const filters = [0, 1].map((ch) => {
        const f = bq(mode(), val("cutoff", 900), val("resonance", 6));
        split.connect(f, ch);
        f.connect(merge, 0, ch);
        return f;
      });
      merge.connect(wet);
      // Steps → smoothing (Glide) → cents on each filter's cutoff (left and right can differ).
      const smooth = ctx.createBiquadFilter();
      smooth.type = "lowpass";
      smooth.Q.value = -6.02;
      smooth.channelCount = 2;
      smooth.channelCountMode = "explicit";
      const cents = gain(val("range", 5) * 1200);
      const seqSplit = ctx.createChannelSplitter(2);
      smooth.connect(cents);
      cents.connect(seqSplit);
      filters.forEach((f, ch) => seqSplit.connect(f.detune, ch));
      const stepLen = () => pick(FILTERSTEP_RATES, val("rate", 3));
      const count = () => clamp(Math.round(val("steps", 16)), 2, 16);
      const bpm = () =>
        Math.round(val("sync", 0)) === 0 && h.clock ? h.clock().bpm : val("tempo", 120);
      const setGlide = (t?: number) => {
        const stepSeconds = (stepLen() * 60) / Math.max(1, bpm()) / 4;
        const tau = val("glide", 0.1) * stepSeconds * 0.5;
        const hz = tau < 0.0005 ? 4000 : clamp(1 / (2 * Math.PI * tau), 0.2, 4000);
        if (t === undefined) smooth.frequency.value = hz;
        else glide(smooth.frequency, hz, t);
      };
      setGlide();
      const restart = cycle(
        2,
        smooth,
        (ch, data) =>
          fillStepCycle(
            data,
            Array.from({ length: 16 }, (_, i) => val(`s${i + 1}`, 0.5)),
            count(),
            val("swing", 0),
            ch === 1 ? val("stereo", 0) : 0,
          ),
        () => count() * stepLen(),
      );
      on(
        ["steps", "swing", "stereo", "rate", ...Array.from({ length: 16 }, (_, i) => `s${i + 1}`)],
        (_v, t) => restart(t),
      );
      on(["glide", "rate", "sync", "tempo"], (_v, t) => setGlide(t));
      if (h.onClock) cleanups.push(h.onClock((c) => setGlide(Math.max(c.time, ctx.currentTime))));
      on("mode", () => {
        for (const f of filters) f.type = mode();
      });
      on("cutoff", (v, t) => {
        for (const f of filters) glide(f.frequency, clamp(v, 20, nyq), t);
      });
      on("resonance", (v, t) => {
        for (const f of filters) glide(f.Q, v, t);
      });
      on("range", (v, t) => glide(cents.gain, v * 1200, t));
      on("drive", (v) => setDrive(v));
      const setMix = (m: number, t?: number) => {
        const w = Math.sin((m * Math.PI) / 2),
          d = Math.cos((m * Math.PI) / 2);
        if (t === undefined) {
          wet.gain.value = w;
          dry.gain.value = d;
        } else {
          glide(wet.gain, w, t);
          glide(dry.gain, d, t);
        }
      };
      setMix(val("mix", 1));
      on("mix", (v, t) => setMix(v, t));
      level();
      break;
    }
  }
  wire();
  return { input, output };
}
