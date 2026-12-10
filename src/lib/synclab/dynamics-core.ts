/**
 * Studio Compressor and True Peak Limiter. Both run sample by sample in one audio worklet built
 * from the tested cores below, so the tests, live playback and exports share the same maths.
 * Each core is self-contained (no outside references) because its source is copied into the worklet.
 */
export const DYNAMICS_COMP = "synclab-studio-comp";
export const DYNAMICS_LIMIT = "synclab-true-peak";

export const COMP_DEFAULTS: Record<string, number> = {
  threshold: -18,
  ratio: 4,
  attack: 10,
  release: 120,
  knee: 6,
  schp: 20,
  lookahead: 0,
  character: 0,
  auto: 0,
  makeup: 0,
  mix: 1,
  output: 0,
};
export const LIMIT_DEFAULTS: Record<string, number> = {
  gain: 0,
  ceiling: -1,
  release: 120,
  lookahead: 5,
  character: 0,
  link: 1,
  output: 0,
};

export interface DynamicsCore {
  set: (id: string, value: number) => void;
  process: (inputs: Float32Array[], outputs: Float32Array[]) => void;
  /** [gain reduction in dB (positive), output peak in dBFS / dBTP]; resets the held maximum. */
  reading: () => number[];
  /** Delay the unit adds, in samples. */
  latency: () => number;
}

/**
 * Feed-forward compressor with a soft knee, a filtered detector and four characters:
 * 0 Clean (peak), 1 Opto (RMS, release slows after heavy reduction), 2 FET (fast, adds harmonics),
 * 3 Vari-Mu (RMS, ratio grows with level).
 */
export function createCompressorCore(
  sampleRate: number,
  initial: Record<string, number>,
): DynamicsCore {
  const P: Record<string, number> = {
    threshold: -18,
    ratio: 4,
    attack: 10,
    release: 120,
    knee: 6,
    schp: 20,
    lookahead: 0,
    character: 0,
    auto: 0,
    makeup: 0,
    mix: 1,
    output: 0,
  };
  for (const k in initial) if (k in P && Number.isFinite(initial[k])) P[k] = initial[k] as number;
  const MAXLA = Math.ceil(sampleRate * 0.0105) + 2;
  const SIZE = 1 << Math.ceil(Math.log2(MAXLA + 1));
  const MASK = SIZE - 1;
  const bufL = new Float32Array(SIZE),
    bufR = new Float32Array(SIZE);
  let wi = 0;
  let env = 0; // gain reduction in dB, <= 0
  let rms = 0;
  // Two one-pole high-pass stages per channel keep bass from pumping the detector.
  const hpX = [0, 0, 0, 0],
    hpY = [0, 0, 0, 0];
  let held = 0,
    peakOut = 0;
  let makeupLin = 1,
    mixNow = P["mix"] as number;
  const coef = (ms: number) => Math.exp(-1 / (Math.max(0.01, ms) * 0.001 * sampleRate));
  let la = 0,
    aCoef = 0,
    rCoef = 0,
    hpA = 0,
    targetMakeup = 1,
    rmsCoef = 0;
  const derive = () => {
    const ch = Math.round(P["character"] as number);
    la = Math.min(MAXLA - 1, Math.round(((P["lookahead"] as number) / 1000) * sampleRate));
    const aScale = ch === 2 ? 0.3 : ch === 3 ? 2 : ch === 1 ? 1.5 : 1;
    aCoef = coef((P["attack"] as number) * aScale);
    rCoef = coef(P["release"] as number);
    rmsCoef = coef(ch === 3 ? 25 : 10);
    const rc = 1 / (2 * Math.PI * Math.max(10, P["schp"] as number));
    hpA = rc / (rc + 1 / sampleRate);
    const ratio = Math.max(1, P["ratio"] as number);
    const auto =
      (P["auto"] as number) >= 0.5 ? -(P["threshold"] as number) * (1 - 1 / ratio) * 0.5 : 0;
    targetMakeup = Math.pow(10, (auto + (P["makeup"] as number) + (P["output"] as number)) / 20);
  };
  derive();
  makeupLin = targetMakeup;
  return {
    set(id, value) {
      if (id in P && Number.isFinite(value)) {
        P[id] = value;
        derive();
      }
    },
    latency: () => la,
    reading() {
      const out = [held, peakOut > 1e-6 ? 20 * Math.log10(peakOut) : -120];
      held = 0;
      peakOut = 0;
      return out;
    },
    process(inputs, outputs) {
      const inL = inputs[0],
        inR = inputs[1] || inputs[0];
      const outL = outputs[0],
        outR = outputs[1];
      if (!outL) return;
      const n = outL.length;
      const ch = Math.round(P["character"] as number);
      const thr = P["threshold"] as number;
      const ratio = Math.max(1, P["ratio"] as number);
      const knee = ch === 3 ? Math.max(12, P["knee"] as number) : (P["knee"] as number);
      const slope = 1 / ratio - 1;
      const mixT = Math.min(1, Math.max(0, P["mix"] as number));
      for (let i = 0; i < n; i++) {
        const xl = inL ? (inL[i] as number) : 0,
          xr = inR ? (inR[i] as number) : xl;
        bufL[wi] = xl;
        bufR[wi] = xr;
        // Detector: filtered, stereo linked.
        let dl = xl,
          dr = xr;
        for (let s = 0; s < 2; s++) {
          const yl = hpA * ((hpY[s] as number) + dl - (hpX[s] as number));
          hpX[s] = dl;
          hpY[s] = yl;
          dl = yl;
          const yr = hpA * ((hpY[s + 2] as number) + dr - (hpX[s + 2] as number));
          hpX[s + 2] = dr;
          hpY[s + 2] = yr;
          dr = yr;
        }
        const pk = Math.max(Math.abs(dl), Math.abs(dr));
        let lvl = pk;
        if (ch === 1 || ch === 3) {
          const sq = pk * pk;
          rms = sq + rmsCoef * (rms - sq);
          lvl = Math.sqrt(rms) * 1.4142;
        }
        const lvlDb = lvl > 1e-7 ? 20 * Math.log10(lvl) : -140;
        const over = lvlDb - thr;
        let sl = slope;
        if (ch === 3) sl = slope * Math.min(1, Math.max(0.25, over / 20)); // ratio grows with level
        let gr = 0;
        if (knee > 0 && 2 * Math.abs(over) <= knee)
          gr = (sl * (over + knee / 2) * (over + knee / 2)) / (2 * knee);
        else if (over > 0) gr = sl * over;
        if (gr < env) env = gr + aCoef * (env - gr);
        else {
          // Opto: the deeper it has been pushed, the slower it lets go.
          const rc = ch === 1 ? Math.pow(rCoef, 1 / (1 + -env / 6)) : rCoef;
          env = gr + rc * (env - gr);
        }
        if (-env > held) held = -env;
        const g = Math.pow(10, env / 20);
        makeupLin += (targetMakeup - makeupLin) * 0.002;
        mixNow += (mixT - mixNow) * 0.002;
        const ri = (wi - la) & MASK;
        const dL = bufL[ri] as number,
          dR = bufR[ri] as number;
        let cl = dL * g,
          cr = dR * g;
        if (ch === 2) {
          // FET: a touch of odd harmonics, stronger the harder it works.
          const amt = Math.min(0.5, -env / 24);
          cl += amt * (Math.tanh(1.5 * cl) / 1.5 - cl);
          cr += amt * (Math.tanh(1.5 * cr) / 1.5 - cr);
        }
        const ol = (dL * (1 - mixNow) + cl * mixNow) * makeupLin,
          or = (dR * (1 - mixNow) + cr * mixNow) * makeupLin;
        outL[i] = ol;
        if (outR) outR[i] = or;
        const a = Math.max(Math.abs(ol), Math.abs(or));
        if (a > peakOut) peakOut = a;
        wi = (wi + 1) & MASK;
      }
    },
  };
}

/**
 * Look-ahead limiter that measures peaks between samples (4x interpolation, as a true-peak meter
 * does) and turns the level down before the peak arrives, so the output stays under the ceiling
 * even after conversion to analogue. Characters: 0 Transparent, 1 Punchy, 2 Loud (release shape).
 */
export function createLimiterCore(
  sampleRate: number,
  initial: Record<string, number>,
): DynamicsCore {
  const P: Record<string, number> = {
    gain: 0,
    ceiling: -1,
    release: 120,
    lookahead: 5,
    character: 0,
    link: 1,
    output: 0,
  };
  for (const k in initial) if (k in P && Number.isFinite(initial[k])) P[k] = initial[k] as number;
  const H = 6; // interpolator reach either side
  const TAPS = 2 * H;
  // 4x windowed-sinc interpolator: three in-between points per sample.
  const fir: Float32Array[] = [];
  for (let p = 1; p < 4; p++) {
    const f = p / 4,
      h = new Float32Array(TAPS);
    let sum = 0;
    for (let t = 0; t < TAPS; t++) {
      const x = t - (H - 1) - f; // distance from the point being estimated
      const s = Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
      const w = 0.5 + 0.5 * Math.cos((Math.PI * x) / H);
      h[t] = s * w;
      sum += h[t] as number;
    }
    for (let t = 0; t < TAPS; t++) h[t] = (h[t] as number) / sum;
    fir.push(h);
  }
  const MAXL = Math.ceil(sampleRate * 0.0105) + 8;
  const SIZE = 1 << Math.ceil(Math.log2(MAXL + TAPS + 4));
  const MASK = SIZE - 1;
  const bufL = new Float32Array(SIZE),
    bufR = new Float32Array(SIZE);
  // Sliding minimum (monotonic queue) and running average of the gain needed.
  const qVal = new Float64Array(SIZE),
    qIdx = new Float64Array(SIZE);
  let qHead = 0,
    qTail = 0;
  const mins = new Float64Array(SIZE);
  let sum = 0,
    count = 0,
    n = 0,
    wi = 0;
  let rel = 1; // release stage per channel pair
  let L = 8,
    A = 6,
    D = 12,
    relCoef = 0,
    inGain = 1,
    outGain = 1,
    ceil = 1,
    inNow = 1,
    outNow = 1;
  let held = 0,
    peakOut = 0;
  const lastOut = [new Float32Array(TAPS), new Float32Array(TAPS)];
  let lo = 0;
  const derive = () => {
    const newL = Math.max(
      8,
      Math.min(MAXL, Math.round(((P["lookahead"] as number) / 1000) * sampleRate)),
    );
    if (newL !== L) {
      L = newL;
      A = L - 2;
      D = L - 2 + H;
      qHead = qTail = 0;
      sum = 0;
      count = 0;
      mins.fill(1);
    }
    const ch = Math.round(P["character"] as number);
    const ms = (P["release"] as number) * (ch === 1 ? 0.5 : ch === 2 ? 0.25 : 1);
    relCoef = 1 - Math.exp(-1 / (Math.max(1, ms) * 0.001 * sampleRate));
    inGain = Math.pow(10, (P["gain"] as number) / 20);
    outGain = Math.pow(10, (P["output"] as number) / 20);
    ceil = Math.pow(10, (P["ceiling"] as number) / 20);
  };
  L = -1;
  derive();
  inNow = inGain;
  outNow = Math.min(1, outGain);
  return {
    set(id, value) {
      if (id in P && Number.isFinite(value)) {
        P[id] = value;
        derive();
      }
    },
    latency: () => D,
    reading() {
      const out = [held, peakOut > 1e-6 ? 20 * Math.log10(peakOut) : -120];
      held = 0;
      peakOut = 0;
      return out;
    },
    process(inputs, outputs) {
      const inL = inputs[0],
        inR = inputs[1] || inputs[0];
      const outL = outputs[0],
        outR = outputs[1];
      if (!outL) return;
      const len = outL.length;
      const outT = Math.min(1, outGain); // the output trim can only turn down, never past the ceiling
      for (let i = 0; i < len; i++) {
        inNow += (inGain - inNow) * 0.002;
        outNow += (outT - outNow) * 0.002;
        const xl = (inL ? (inL[i] as number) : 0) * inNow,
          xr = (inR ? (inR[i] as number) : 0) * inNow;
        bufL[wi] = xl;
        bufR[wi] = xr;
        // True peak around the sample H back: the sample itself and three points after it.
        const c = (wi - H) & MASK;
        let pk = Math.max(Math.abs(bufL[c] as number), Math.abs(bufR[c] as number));
        for (let p = 0; p < 3; p++) {
          const h = fir[p] as Float32Array;
          let al = 0,
            ar = 0;
          for (let t = 0; t < TAPS; t++) {
            const j = (wi - TAPS + 1 + t) & MASK;
            al += (bufL[j] as number) * (h[t] as number);
            ar += (bufR[j] as number) * (h[t] as number);
          }
          const a = Math.max(Math.abs(al), Math.abs(ar));
          if (a > pk) pk = a;
        }
        const need = pk > ceil ? ceil / pk : 1;
        // Release: recover towards no reduction, never above what is needed now.
        rel += (1 - rel) * relCoef;
        if (need < rel) rel = need;
        // Minimum over the last L values.
        while (qTail > qHead && (qVal[(qTail - 1) & MASK] as number) >= rel) qTail--;
        qVal[qTail & MASK] = rel;
        qIdx[qTail & MASK] = n;
        qTail++;
        while ((qIdx[qHead & MASK] as number) <= n - L) qHead++;
        const m = qVal[qHead & MASK] as number;
        // Average of the last A minimums: a smooth ramp that is down in time for the peak.
        const slot = n & MASK;
        if (count >= A) sum -= mins[(n - A) & MASK] as number;
        else count++;
        mins[slot] = m;
        sum += m;
        if ((n & 8191) === 0) {
          sum = 0;
          for (let k = 0; k < count; k++) sum += mins[(n - k) & MASK] as number;
        }
        const g = Math.min(1, sum / count);
        const ri = (wi - D) & MASK;
        let ol = (bufL[ri] as number) * g,
          or = (bufR[ri] as number) * g;
        // Safety: nothing leaves above the ceiling even in the first moments after a setting change.
        if (ol > ceil) ol = ceil;
        else if (ol < -ceil) ol = -ceil;
        if (or > ceil) or = ceil;
        else if (or < -ceil) or = -ceil;
        ol *= outNow;
        or *= outNow;
        outL[i] = ol;
        if (outR) outR[i] = or;
        const gr = g < 1 ? -20 * Math.log10(g) : 0;
        if (gr > held) held = gr;
        // Output true peak for the meter (same interpolator, on what was sent out).
        const hl = lastOut[0] as Float32Array,
          hr = lastOut[1] as Float32Array;
        hl[lo] = ol;
        hr[lo] = or;
        lo = (lo + 1) % TAPS;
        let op = Math.max(Math.abs(ol), Math.abs(or));
        if ((n & 1) === 0) {
          for (let p = 0; p < 3; p++) {
            const h = fir[p] as Float32Array;
            let al = 0,
              ar = 0;
            for (let t = 0; t < TAPS; t++) {
              const j = (lo + t) % TAPS;
              al += (hl[j] as number) * (h[t] as number);
              ar += (hr[j] as number) * (h[t] as number);
            }
            const a = Math.max(Math.abs(al), Math.abs(ar));
            if (a > op) op = a;
          }
        }
        if (op > peakOut) peakOut = op;
        wi = (wi + 1) & MASK;
        n++;
      }
    },
  };
}

/** Largest level between samples of a signal, measured with 8x sinc interpolation (for tests). */
export function truePeak(x: Float32Array): number {
  let pk = 0;
  const R = 16;
  for (let i = R; i < x.length - R; i++) {
    for (let p = 0; p < 8; p++) {
      const f = p / 8;
      let a = 0;
      for (let t = -R + 1; t <= R; t++) {
        const d = t - f;
        const s = Math.abs(d) < 1e-9 ? 1 : Math.sin(Math.PI * d) / (Math.PI * d);
        a += (x[i + t] as number) * s * (0.5 + 0.5 * Math.cos((Math.PI * d) / R));
      }
      if (Math.abs(a) > pk) pk = Math.abs(a);
    }
  }
  return pk;
}

/** Worklet module source built from the tested cores above. */
export function dynamicsWorkletSource(): string {
  const proc = (name: string, cls: string, core: string) => `
class ${cls} extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const o = (options && options.processorOptions) || {};
    this.core = ${core}(sampleRate, o.params || {});
    this.alive = true; this.report = !!o.report; this.count = 0;
    this.port.onmessage = (e) => { const m = e.data || {}; if (m.type === "stop") this.alive = false; else if (m.type === "set") this.core.set(m.id, m.value); };
  }
  process(inputs, outputs) {
    if (!this.alive) return false;
    this.core.process(inputs[0] || [], outputs[0] || []);
    if (this.report && ++this.count % 16 === 0) this.port.postMessage(this.core.reading());
    return true;
  }
}
registerProcessor("${name}", ${cls});`;
  return `const createCompressorCore = (${createCompressorCore.toString()});
const createLimiterCore = (${createLimiterCore.toString()});
${proc(DYNAMICS_COMP, "SynclabStudioComp", "createCompressorCore")}
${proc(DYNAMICS_LIMIT, "SynclabTruePeak", "createLimiterCore")}`;
}

const loaded = new WeakMap<BaseAudioContext, Promise<void>>();
const ready = new WeakSet<BaseAudioContext>();
export const dynamicsReady = (ctx: BaseAudioContext) => ready.has(ctx);
/** Loads the worklet once per context; resolves immediately when it is already there. */
export function ensureDynamics(ctx: BaseAudioContext): Promise<void> {
  if (ready.has(ctx)) return Promise.resolve();
  let p = loaded.get(ctx);
  if (!p) {
    if (!ctx.audioWorklet || typeof Blob === "undefined")
      return Promise.reject(new Error("This browser cannot run this effect."));
    const url = URL.createObjectURL(
      new Blob([dynamicsWorkletSource()], { type: "application/javascript" }),
    );
    p = ctx.audioWorklet
      .addModule(url)
      .then(() => {
        ready.add(ctx);
      })
      .finally(() => URL.revokeObjectURL(url));
    loaded.set(ctx, p);
  }
  return p;
}
