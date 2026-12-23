/**
 * Advanced Modular Tech devices. Each one is a real signal path built from the browser's own
 * audio nodes per note, like the basic rack devices in modular.ts; the pure helpers at the top
 * (tables, rhythms, scales, envelopes) are what the tests check.
 */
import type { ModModule, ModuleDef } from "./modular";

export type ProType =
  | "complex"
  | "wavetable"
  | "swarm"
  | "pluck"
  | "ladder"
  | "function"
  | "euclid"
  | "quant"
  | "crush"
  | "resbank"
  | "xfade"
  | "tape";

/* ---------------- pure helpers ---------------- */

/** Harmonic levels (1st, 2nd, …) of each wavetable frame. */
export const WAVETABLES: Record<string, number[]> = {
  "Saw Stack": Array.from({ length: 32 }, (_, i) => 1 / (i + 1)),
  "Square Stack": Array.from({ length: 32 }, (_, i) => (i % 2 === 0 ? 1 / (i + 1) : 0)),
  Organ: [1, 0.8, 0, 0.6, 0, 0, 0, 0.45, 0, 0, 0, 0, 0, 0, 0, 0.3],
  "Vocal Ah": [0.5, 0.7, 1, 0.9, 0.35, 0.2, 0.15, 0.3, 0.4, 0.2, 0.08, 0.05],
  "Vocal Ee": [1, 0.5, 0.12, 0.08, 0.06, 0.1, 0.3, 0.6, 0.7, 0.4, 0.2, 0.1],
  Bell: [1, 0, 0, 0.6, 0, 0, 0.45, 0, 0, 0, 0.5, 0, 0, 0, 0, 0, 0.3],
  Glass: [0.6, 0, 1, 0, 0, 0.5, 0, 0, 0, 0.35, 0, 0, 0, 0, 0.25],
  Digital: Array.from({ length: 24 }, (_, i) => ((i * 7) % 5 === 0 ? 0.9 / (1 + i * 0.15) : 0.08)),
  Hollow: [1, 0, 0.45, 0, 0.3, 0, 0.2, 0, 0.14, 0, 0.1],
  Reed: [1, 0.9, 0.75, 0.2, 0.55, 0.15, 0.35, 0.1, 0.2, 0.06, 0.1],
};
export const WAVETABLE_NAMES = Object.keys(WAVETABLES);

/** Euclidean rhythm: PULSES hits spread as evenly as possible over STEPS, turned by ROTATE. */
export function euclidPattern(steps: number, pulses: number, rotate = 0): boolean[] {
  const n = Math.max(1, Math.round(steps));
  const k = Math.max(0, Math.min(n, Math.round(pulses)));
  const base = Array.from({ length: n }, (_, i) => (i * k) % n < k);
  const r = ((Math.round(rotate) % n) + n) % n;
  return base.map((_, i) => base[(i + n - r) % n] ?? false);
}

export const QUANT_SCALES: Record<string, number[]> = {
  Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
  Pentatonic: [0, 3, 5, 7, 10],
  Blues: [0, 3, 5, 6, 7, 10],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Phrygian: [0, 1, 3, 5, 7, 8, 10],
  "Whole Tone": [0, 2, 4, 6, 8, 10],
  Octaves: [0],
  Fifths: [0, 7],
};
export const QUANT_SCALE_NAMES = Object.keys(QUANT_SCALES);

/** Nearest note of the scale (in semitones, any octave) to a free pitch offset. */
export function quantizeSemitone(st: number, scale: string, root = 0): number {
  const notes = QUANT_SCALES[scale] ?? QUANT_SCALES["Chromatic"] ?? [0];
  const x = st - root;
  const oct = Math.floor(x / 12);
  let best = 0;
  let dist = Infinity;
  for (const o of [oct - 1, oct, oct + 1])
    for (const nte of notes) {
      const cand = o * 12 + nte;
      const d = Math.abs(cand - x);
      if (d < dist - 1e-9) {
        dist = d;
        best = cand;
      }
    }
  return best + root;
}

/** Octaves the quantizer covers each way; a CV of 1 is one octave, like the sequencer's pitch. */
export const QUANT_RANGE = 4;
export function quantCurve(scale: string, root: number): Float32Array {
  const c = new Float32Array(8192);
  for (let i = 0; i < c.length; i++) {
    const volts = ((i / (c.length - 1)) * 2 - 1) * QUANT_RANGE;
    c[i] = quantizeSemitone(volts * 12, scale, root) / 12 / QUANT_RANGE;
  }
  return c;
}

/** Stair curve that leaves 2^bits levels. */
export function crushCurve(bits: number): Float32Array {
  const half = Math.pow(2, Math.max(1, Math.min(12, bits))) / 2;
  const c = new Float32Array(16384);
  for (let i = 0; i < c.length; i++) {
    const x = (i / (c.length - 1)) * 2 - 1;
    c[i] = Math.max(-1, Math.min(1, Math.round(x * half) / half));
  }
  return c;
}

export type FnMode = "once" | "cycle" | "hold";
/** Rise/fall points for the function generator: [time, level] pairs, starting at 0. */
export function functionPoints(
  rise: number,
  fall: number,
  mode: FnMode,
  t0: number,
  noteEnd: number,
  stopAt: number,
): [number, number][] {
  const r = Math.max(0.005, rise);
  const f = Math.max(0.005, fall);
  const pts: [number, number][] = [[t0, 0]];
  if (mode === "hold") {
    const top = t0 + r;
    const down = Math.max(top, noteEnd);
    pts.push([top, 1]);
    if (down > top) pts.push([down, 1]);
    pts.push([down + f, 0]);
    return pts;
  }
  let t = t0;
  do {
    pts.push([t + r, 1], [t + r + f, 0]);
    t += r + f;
  } while (mode === "cycle" && t < stopAt && pts.length < 4000);
  return pts;
}

/** Partials (as multiples of the note) each resonator model rings at. */
export const RESONATOR_MODELS: Record<string, number[]> = {
  Harmonic: [1, 2, 3, 4, 5],
  Bell: [1, 2.4, 3.9, 5.4, 6.8],
  Bar: [1, 2.76, 5.4, 8.93, 13.34],
  Glass: [1, 1.5, 2.3, 3.4, 4.7],
  Drum: [1, 1.59, 2.14, 2.3, 2.65],
};

/* ---------------- device definitions ---------------- */

const range = (
  id: string,
  label: string,
  min: number,
  max: number,
  def: number,
  step = 0.01,
  unit?: string,
) => ({ id, label, min, max, step, def, ...(unit ? { unit } : {}) });
const pick = (id: string, label: string, options: string[], def: string) => ({
  id,
  label,
  options,
  def,
});
const AUDIO_IN = { id: "in", label: "IN", kind: "audio" as const };
const OUT = [{ id: "out", label: "OUT" }];
const PITCH = { id: "pitch", label: "PITCH", kind: "param" as const, scale: 1200 };

export const PRO_DEFS: Record<ProType, ModuleDef> = {
  complex: {
    type: "complex",
    label: "COMPLEX OSC",
    hp: 2,
    params: [
      pick("wave", "WAVE", ["sine", "triangle"], "sine"),
      range("ratio", "MOD RATIO", 0.25, 8, 2, 0.01, "×"),
      range("index", "FM INDEX", 0, 1, 0.3),
      range("fold", "FOLD", 0, 1, 0.2),
      range("octave", "OCT", -3, 3, 0, 1),
      range("level", "LEVEL", 0, 1, 0.8),
    ],
    inputs: [
      PITCH,
      { id: "index", label: "INDEX CV", kind: "param", scale: 1500 },
      { id: "fold", label: "FOLD CV", kind: "param", scale: 0.8 },
    ],
    outputs: [...OUT, { id: "mod", label: "MOD OSC" }],
  },
  wavetable: {
    type: "wavetable",
    label: "WAVETABLE VCO",
    hp: 2,
    params: [
      pick("waveA", "TABLE A", WAVETABLE_NAMES, "Saw Stack"),
      pick("waveB", "TABLE B", WAVETABLE_NAMES, "Vocal Ah"),
      range("morph", "MORPH", 0, 1, 0.3),
      range("octave", "OCT", -3, 3, 0, 1),
      range("fine", "FINE", -100, 100, 0, 1, "c"),
      range("level", "LEVEL", 0, 1, 0.8),
    ],
    inputs: [PITCH, { id: "morph", label: "MORPH CV", kind: "param", scale: 1 }],
    outputs: OUT,
  },
  swarm: {
    type: "swarm",
    label: "SWARM OSC",
    hp: 2,
    params: [
      pick("wave", "WAVE", ["sawtooth", "square"], "sawtooth"),
      pick("voices", "VOICES", ["3", "5", "7"], "7"),
      range("detune", "DETUNE", 0, 60, 18, 1, "c"),
      range("spread", "STEREO", 0, 1, 0.7),
      range("mix", "SIDES", 0, 1, 0.8),
      range("octave", "OCT", -3, 3, 0, 1),
      range("level", "LEVEL", 0, 1, 0.8),
    ],
    inputs: [PITCH, { id: "level", label: "LEVEL CV", kind: "param", scale: 1 }],
    outputs: OUT,
  },
  pluck: {
    type: "pluck",
    label: "PLUCKED STRING",
    hp: 2,
    params: [
      range("decay", "DECAY", 0.5, 0.998, 0.985, 0.001),
      range("damp", "DAMP", 500, 16000, 5000, 10, "Hz"),
      range("bright", "PICK TONE", 300, 16000, 6000, 10, "Hz"),
      range("pick", "PICK LENGTH", 1, 40, 8, 1, "ms"),
      range("octave", "OCT", -3, 3, 0, 1),
      range("level", "LEVEL", 0, 1.5, 0.9),
    ],
    inputs: [{ id: "in", label: "EXCITE IN", kind: "audio" }],
    outputs: OUT,
  },
  ladder: {
    type: "ladder",
    label: "LADDER FILTER",
    hp: 2,
    params: [
      pick("mode", "MODE", ["lowpass", "highpass", "bandpass"], "lowpass"),
      range("cutoff", "CUTOFF", 40, 18000, 1200, 10, "Hz"),
      range("resonance", "RES", 0, 1, 0.4),
      range("drive", "DRIVE", 0, 1, 0.2),
      range("tracking", "KEY TRACK", 0, 1, 0),
      range("level", "OUTPUT", 0, 2, 1),
    ],
    inputs: [AUDIO_IN, { id: "cutoff", label: "CUTOFF CV", kind: "param", scale: 4800 }],
    outputs: OUT,
  },
  function: {
    type: "function",
    label: "FUNCTION GEN",
    hp: 1,
    params: [
      pick("mode", "MODE", ["once", "cycle", "hold"], "cycle"),
      range("rise", "RISE", 0.005, 4, 0.2, 0.005, "s"),
      range("fall", "FALL", 0.005, 4, 0.4, 0.005, "s"),
      pick("shape", "SHAPE", ["linear", "curved"], "linear"),
      range("amount", "AMOUNT", 0, 2, 1),
    ],
    inputs: [],
    outputs: [...OUT, { id: "inv", label: "INV" }],
  },
  euclid: {
    type: "euclid",
    label: "EUCLID GATES",
    hp: 1,
    params: [
      range("steps", "STEPS", 2, 16, 8, 1),
      range("pulses", "PULSES", 1, 16, 3, 1),
      range("rotate", "ROTATE", 0, 15, 0, 1),
      range("rate", "RATE", 0.5, 24, 8, 0.5, "Hz"),
      range("gate", "GATE", 0.05, 1, 0.5),
    ],
    inputs: [],
    outputs: [...OUT, { id: "inv", label: "OFF BEATS" }],
  },
  quant: {
    type: "quant",
    label: "QUANTIZER",
    hp: 1,
    params: [
      pick("scale", "SCALE", QUANT_SCALE_NAMES, "Minor"),
      range("root", "ROOT", 0, 11, 0, 1, "st"),
      range("spread", "RANGE", 0, 4, 1),
    ],
    inputs: [{ id: "in", label: "CV IN", kind: "audio" }],
    outputs: [{ id: "out", label: "PITCH" }],
  },
  crush: {
    type: "crush",
    label: "BIT CRUSHER",
    hp: 1,
    params: [
      range("bits", "BITS", 1, 12, 5, 1),
      range("drive", "DRIVE", 0.2, 4, 1),
      range("tone", "TONE", 200, 20000, 12000, 10, "Hz"),
      range("mix", "BLEND", 0, 1, 1),
    ],
    inputs: [AUDIO_IN],
    outputs: OUT,
  },
  resbank: {
    type: "resbank",
    label: "RESONATOR BANK",
    hp: 2,
    params: [
      pick("model", "MODEL", Object.keys(RESONATOR_MODELS), "Bell"),
      range("strike", "STRIKE", 0, 1, 0.6),
      range("decay", "RING", 4, 90, 40, 1),
      range("bright", "BRIGHT", 0, 1, 0.5),
      range("tune", "TUNE", 0.25, 4, 1, 0.01, "×"),
      range("mix", "BLEND", 0, 1, 0.9),
      range("level", "OUTPUT", 0, 2, 1),
    ],
    inputs: [AUDIO_IN, { id: "pitch", label: "TUNE CV", kind: "param", scale: 1200 }],
    outputs: OUT,
  },
  xfade: {
    type: "xfade",
    label: "CROSSFADER",
    hp: 1,
    params: [range("position", "A ↔ B", 0, 1, 0.5), range("level", "OUTPUT", 0, 2, 1)],
    inputs: [
      { id: "a", label: "IN A", kind: "audio" },
      { id: "b", label: "IN B", kind: "audio" },
      { id: "position", label: "FADE CV", kind: "param", scale: 1 },
    ],
    outputs: OUT,
  },
  tape: {
    type: "tape",
    label: "TAPE ECHO",
    hp: 2,
    params: [
      range("time", "TIME", 0.03, 1.2, 0.32, 0.005, "s"),
      range("feedback", "REPEATS", 0, 0.95, 0.5),
      range("wow", "WOW", 0, 1, 0.25),
      range("tone", "TONE", 400, 12000, 3200, 10, "Hz"),
      range("drive", "SATURATE", 0, 1, 0.3),
      range("mix", "BLEND", 0, 1, 0.4),
    ],
    inputs: [AUDIO_IN, { id: "time", label: "TIME CV", kind: "param", scale: 0.05 }],
    outputs: OUT,
  },
};
export const PRO_TYPES = Object.keys(PRO_DEFS) as ProType[];
/** Devices whose sound keeps ringing after the note, so the voice must live a little longer. */
export const PRO_TAILS: readonly string[] = ["tape", "pluck", "resbank"];

/* ---------------- builders ---------------- */

export interface ProBuild {
  ctx: BaseAudioContext;
  mod: ModModule;
  num: (k: string) => number;
  str: (k: string) => string;
  freq: number;
  t0: number;
  duration: number;
  stopAt: number;
  pitchBus?: AudioNode | undefined;
  sources: AudioScheduledSourceNode[];
  setIn: (port: string, target: AudioNode | AudioParam) => void;
  setOut: (port: string, node: AudioNode) => void;
  noise: () => AudioBuffer;
}

const waveCache = new WeakMap<BaseAudioContext, Map<string, PeriodicWave>>();
function tableWave(ctx: BaseAudioContext, name: string): PeriodicWave {
  let m = waveCache.get(ctx);
  if (!m) waveCache.set(ctx, (m = new Map()));
  const hit = m.get(name);
  if (hit) return hit;
  const amps = WAVETABLES[name] ?? WAVETABLES["Saw Stack"] ?? [1];
  const real = new Float32Array(amps.length + 1);
  const imag = new Float32Array(amps.length + 1);
  amps.forEach((a, i) => (imag[i + 1] = a));
  const wave = ctx.createPeriodicWave(real, imag);
  m.set(name, wave);
  return wave;
}
const curveCache = new Map<string, Float32Array>();
const cached = (k: string, make: () => Float32Array) => {
  let c = curveCache.get(k);
  if (!c) curveCache.set(k, (c = make()));
  return c;
};
const foldTable = () =>
  cached("fold", () => {
    const c = new Float32Array(4096);
    for (let i = 0; i < c.length; i++)
      c[i] = Math.sin(((i / (c.length - 1)) * 2 - 1) * 6 * (Math.PI / 2));
    return c;
  });
const softClip = (amount: number) =>
  cached(`soft${Math.round(amount * 50)}`, () => {
    const a = 1 + amount * 12;
    const c = new Float32Array(2048);
    for (let i = 0; i < c.length; i++)
      c[i] = Math.tanh(a * ((i / (c.length - 1)) * 2 - 1)) / Math.tanh(a);
    return c;
  });
const shaper = (ctx: BaseAudioContext, curve: Float32Array, over: OverSampleType = "none") => {
  const w = ctx.createWaveShaper();
  w.curve = curve as Float32Array<ArrayBuffer>;
  w.oversample = over;
  return w;
};

/** Build one advanced device into the voice. Returns false for a type this file does not own. */
export function buildPro(b: ProBuild): boolean {
  const { ctx, num, str, freq, t0, stopAt, sources, setIn, setOut } = b;
  const octave = () => Math.pow(2, num("octave"));
  switch (b.mod.type as ProType) {
    case "complex": {
      // FM pair into a wavefolder: the modulator bends the carrier, the folder adds overtones
      const car = ctx.createOscillator(),
        mod = ctx.createOscillator(),
        idx = ctx.createGain(),
        pre = ctx.createGain(),
        level = ctx.createGain(),
        pitch = ctx.createGain(),
        modOut = ctx.createGain();
      car.type = str("wave") as OscillatorType;
      car.frequency.value = freq * octave();
      mod.frequency.value = freq * octave() * num("ratio");
      idx.gain.value = num("index") * freq * octave() * 6;
      pre.gain.value = (1 + num("fold") * 5) / 6;
      level.gain.value = num("level");
      mod.connect(idx).connect(car.frequency);
      mod.connect(modOut);
      car
        .connect(pre)
        .connect(shaper(ctx, foldTable(), "4x"))
        .connect(level);
      pitch.connect(car.detune);
      pitch.connect(mod.detune);
      b.pitchBus?.connect(pitch);
      sources.push(car, mod);
      setIn("pitch", pitch);
      setIn("index", idx.gain);
      setIn("fold", pre.gain);
      setOut("out", level);
      setOut("mod", modOut);
      return true;
    }
    case "wavetable": {
      // two table frames played together; MORPH (and its CV) crossfades between them
      const a = ctx.createOscillator(),
        bOsc = ctx.createOscillator(),
        ga = ctx.createGain(),
        gb = ctx.createGain(),
        cv = ctx.createGain(),
        inv = ctx.createGain(),
        level = ctx.createGain(),
        pitch = ctx.createGain();
      a.setPeriodicWave(tableWave(ctx, str("waveA")));
      bOsc.setPeriodicWave(tableWave(ctx, str("waveB")));
      for (const o of [a, bOsc]) {
        o.frequency.value = freq * octave();
        o.detune.value = num("fine");
        pitch.connect(o.detune);
      }
      b.pitchBus?.connect(pitch);
      ga.gain.value = 1 - num("morph");
      gb.gain.value = num("morph");
      inv.gain.value = -1;
      cv.connect(gb.gain);
      cv.connect(inv).connect(ga.gain);
      level.gain.value = num("level");
      a.connect(ga).connect(level);
      bOsc.connect(gb).connect(level);
      sources.push(a, bOsc);
      setIn("pitch", pitch);
      setIn("morph", cv);
      setOut("out", level);
      return true;
    }
    case "swarm": {
      // detuned copies fanned across the stereo field
      const count = Math.max(3, Math.min(7, Number(str("voices")) || 7));
      const level = ctx.createGain(),
        pitch = ctx.createGain();
      level.gain.value = num("level");
      b.pitchBus?.connect(pitch);
      const half = (count - 1) / 2;
      for (let i = 0; i < count; i++) {
        const pos = (i - half) / half; // -1..1
        const o = ctx.createOscillator(),
          g = ctx.createGain(),
          pan = ctx.createStereoPanner();
        o.type = str("wave") as OscillatorType;
        o.frequency.value = freq * octave();
        o.detune.value = pos * num("detune");
        pitch.connect(o.detune);
        g.gain.value = (pos === 0 ? 1 - num("mix") * 0.4 : num("mix")) / Math.sqrt(count);
        pan.pan.value = pos * num("spread");
        o.connect(g).connect(pan).connect(level);
        sources.push(o);
      }
      setIn("pitch", pitch);
      setIn("level", level.gain);
      setOut("out", level);
      return true;
    }
    case "pluck": {
      // Plucked string: a short noise "pick" rings in a tuned, damped feedback loop. A loop can't be
      // shorter than one 128-sample block in the browser, so very high notes ring an octave lower.
      const input = ctx.createGain(),
        dl = ctx.createDelay(1),
        fb = ctx.createGain(),
        damp = ctx.createBiquadFilter(),
        out = ctx.createGain();
      let period = 1 / Math.max(1, freq * octave());
      const minLoop = 128 / ctx.sampleRate;
      while (period < minLoop) period *= 2;
      dl.delayTime.value = period;
      fb.gain.value = Math.min(0.998, num("decay"));
      damp.type = "lowpass";
      damp.frequency.value = num("damp");
      damp.Q.value = -6;
      out.gain.value = num("level");
      const pick = ctx.createBufferSource(),
        tone = ctx.createBiquadFilter(),
        env = ctx.createGain();
      pick.buffer = b.noise();
      pick.loop = true;
      tone.type = "lowpass";
      tone.frequency.value = num("bright");
      const len = num("pick") / 1000;
      env.gain.setValueAtTime(0, t0);
      env.gain.linearRampToValueAtTime(1.6, t0 + 0.001);
      env.gain.linearRampToValueAtTime(0, t0 + 0.001 + len);
      pick.connect(tone).connect(env).connect(dl);
      input.connect(dl);
      dl.connect(damp)
        .connect(shaper(ctx, softClip(0.02)))
        .connect(fb)
        .connect(dl);
      damp.connect(out);
      sources.push(pick);
      setIn("in", input);
      setOut("out", out);
      return true;
    }
    case "ladder": {
      // 24 dB/octave: two matched stages after a soft-clipping drive
      const input = ctx.createGain(),
        f1 = ctx.createBiquadFilter(),
        f2 = ctx.createBiquadFilter(),
        out = ctx.createGain(),
        cv = ctx.createGain();
      const drive = num("drive");
      input.gain.value = 1 + drive * 3;
      const cutoff = Math.min(
        ctx.sampleRate / 2.2,
        num("cutoff") * Math.pow(freq / 261.63, num("tracking")),
      );
      for (const f of [f1, f2]) {
        f.type = str("mode") as BiquadFilterType;
        f.frequency.value = cutoff;
        f.Q.value = str("mode") === "bandpass" ? 0.7 + num("resonance") * 8 : num("resonance") * 11;
        cv.connect(f.detune);
      }
      out.gain.value = num("level") / (1 + drive);
      input
        .connect(shaper(ctx, softClip(drive), "2x"))
        .connect(f1)
        .connect(f2)
        .connect(out);
      setIn("in", input);
      setIn("cutoff", cv);
      setOut("out", out);
      return true;
    }
    case "function": {
      const s = ctx.createConstantSource(),
        amount = ctx.createGain(),
        one = ctx.createConstantSource(),
        neg = ctx.createGain(),
        inv = ctx.createGain();
      const curved = str("shape") === "curved";
      const pts = functionPoints(
        num("rise"),
        num("fall"),
        str("mode") as FnMode,
        t0,
        t0 + b.duration,
        stopAt,
      );
      s.offset.setValueAtTime(0, t0);
      for (let i = 1; i < pts.length; i++) {
        const [t, v] = pts[i]!;
        const [pt] = pts[i - 1]!;
        if (t >= stopAt) break;
        if (curved) s.offset.setTargetAtTime(v, pt, Math.max(0.001, (t - pt) / 4));
        else s.offset.linearRampToValueAtTime(v, t);
      }
      amount.gain.value = num("amount");
      neg.gain.value = -1;
      s.connect(amount);
      one.connect(inv);
      s.connect(neg).connect(inv);
      inv.gain.value = num("amount");
      sources.push(s, one);
      setOut("out", amount);
      setOut("inv", inv);
      return true;
    }
    case "euclid": {
      const gate = ctx.createConstantSource(),
        off = ctx.createConstantSource();
      const pattern = euclidPattern(num("steps"), num("pulses"), num("rotate"));
      const stepLen = 1 / Math.max(0.5, num("rate"));
      const hold = stepLen * Math.max(0.05, Math.min(1, num("gate")));
      gate.offset.setValueAtTime(0, t0);
      off.offset.setValueAtTime(0, t0);
      for (let k = 0, t = t0; t < stopAt && k < 4000; k++, t += stepLen) {
        const target = pattern[k % pattern.length] ? gate : off;
        target.offset.setValueAtTime(1, t);
        target.offset.setValueAtTime(0, Math.min(stopAt, t + hold));
      }
      sources.push(gate, off);
      setOut("out", gate);
      setOut("inv", off);
      return true;
    }
    case "quant": {
      // snaps a free-running voltage onto the notes of a scale (1.0 = one octave)
      const input = ctx.createGain(),
        out = ctx.createGain();
      input.gain.value = num("spread") / QUANT_RANGE;
      out.gain.value = QUANT_RANGE;
      const key = `quant:${str("scale")}:${num("root")}`;
      input
        .connect(
          shaper(
            ctx,
            cached(key, () => quantCurve(str("scale"), num("root"))),
          ),
        )
        .connect(out);
      setIn("in", input);
      setOut("out", out);
      return true;
    }
    case "crush": {
      const input = ctx.createGain(),
        drive = ctx.createGain(),
        tone = ctx.createBiquadFilter(),
        wet = ctx.createGain(),
        dry = ctx.createGain(),
        out = ctx.createGain();
      const bits = Math.round(num("bits"));
      drive.gain.value = num("drive");
      tone.type = "lowpass";
      tone.frequency.value = num("tone");
      wet.gain.value = num("mix");
      dry.gain.value = 1 - num("mix");
      input
        .connect(drive)
        .connect(
          shaper(
            ctx,
            cached(`crush${bits}`, () => crushCurve(bits)),
          ),
        )
        .connect(tone)
        .connect(wet)
        .connect(out);
      input.connect(dry).connect(out);
      setIn("in", input);
      setOut("out", out);
      return true;
    }
    case "resbank": {
      // tuned band-pass resonators: feed it noise or a click and it rings like struck material
      const input = ctx.createGain(),
        wet = ctx.createGain(),
        dry = ctx.createGain(),
        out = ctx.createGain(),
        cv = ctx.createGain(),
        strikeBus = ctx.createGain();
      const partials = RESONATOR_MODELS[str("model")] ?? RESONATOR_MODELS["Bell"] ?? [1];
      const q = num("decay");
      partials.forEach((ratio, k) => {
        const f = ctx.createBiquadFilter(),
          g = ctx.createGain();
        f.type = "bandpass";
        f.frequency.value = Math.min(ctx.sampleRate / 2.3, freq * num("tune") * ratio);
        f.Q.value = q;
        g.gain.value = (Math.sqrt(q) / 2) * Math.pow(1 / (k + 1), 1.4 - num("bright") * 1.3);
        cv.connect(f.detune);
        input.connect(f).connect(g).connect(wet);
        strikeBus.connect(f); // the mallet reaches the resonators only, never the dry path
      });
      // its own mallet: a few milliseconds of noise at the start of the note (STRIKE 0 = input only)
      if (num("strike") > 0) {
        const hit = ctx.createBufferSource(),
          env = ctx.createGain();
        hit.buffer = b.noise();
        hit.loop = true;
        env.gain.setValueAtTime(0, t0);
        env.gain.linearRampToValueAtTime(num("strike") * 30, t0 + 0.001);
        env.gain.linearRampToValueAtTime(0, t0 + 0.007);
        hit.connect(env).connect(strikeBus);
        sources.push(hit);
      }
      wet.gain.value = num("mix");
      dry.gain.value = 1 - num("mix");
      out.gain.value = num("level");
      wet.connect(out);
      input.connect(dry).connect(out);
      setIn("in", input);
      setIn("pitch", cv);
      setOut("out", out);
      return true;
    }
    case "xfade": {
      const a = ctx.createGain(),
        bIn = ctx.createGain(),
        cv = ctx.createGain(),
        inv = ctx.createGain(),
        out = ctx.createGain();
      a.gain.value = 1 - num("position");
      bIn.gain.value = num("position");
      inv.gain.value = -1;
      cv.connect(bIn.gain);
      cv.connect(inv).connect(a.gain);
      out.gain.value = num("level");
      a.connect(out);
      bIn.connect(out);
      setIn("a", a);
      setIn("b", bIn);
      setIn("position", cv);
      setOut("out", out);
      return true;
    }
    case "tape": {
      // echo through a worn tape loop: every repeat is darker, softer-clipped and slightly wavering
      const input = ctx.createGain(),
        dl = ctx.createDelay(2),
        fb = ctx.createGain(),
        tone = ctx.createBiquadFilter(),
        low = ctx.createBiquadFilter(),
        wet = ctx.createGain(),
        dry = ctx.createGain(),
        out = ctx.createGain(),
        wow = ctx.createOscillator(),
        depth = ctx.createGain();
      dl.delayTime.value = num("time");
      fb.gain.value = Math.min(0.95, num("feedback"));
      tone.type = "lowpass";
      tone.frequency.value = num("tone");
      tone.Q.value = -3;
      low.type = "highpass";
      low.frequency.value = 90;
      wow.frequency.value = 0.7;
      depth.gain.value = num("wow") * 0.004;
      wow.connect(depth).connect(dl.delayTime);
      wet.gain.value = num("mix");
      dry.gain.value = 1 - num("mix") * 0.5;
      input.connect(dl);
      dl.connect(tone)
        .connect(low)
        .connect(shaper(ctx, softClip(num("drive"))))
        .connect(fb);
      fb.connect(dl);
      low.connect(wet).connect(out);
      input.connect(dry).connect(out);
      sources.push(wow);
      setIn("in", input);
      setIn("time", dl.delayTime);
      setOut("out", out);
      return true;
    }
  }
  return false;
}
