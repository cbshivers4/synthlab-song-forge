/**
 * DJ Decks effects: one effect at a time (like a club mixer's beat-effects section) on Deck A,
 * Deck B or the master. Each target owns a DjFxUnit that sits in its signal path, so effects are
 * part of the deck mix and of the recording. Times follow the tempo of the deck being treated.
 */

export const DJ_FX = ["echo", "reverb", "flanger", "phaser", "gate", "crush"] as const;
export type DjFxKind = (typeof DJ_FX)[number];
export type DjFxTarget = "A" | "B" | "M";

export const DJ_FX_LABEL: Record<DjFxKind, string> = {
  echo: "Echo",
  reverb: "Reverb",
  flanger: "Flanger",
  phaser: "Phaser",
  gate: "Gate",
  crush: "Crush",
};
export const DJ_FX_HINT: Record<DjFxKind, string> = {
  echo: "Repeats in time with the beat",
  reverb: "Room tail behind the music",
  flanger: "Jet sweep, one cycle per BEATS",
  phaser: "Swirling sweep, one cycle per BEATS",
  gate: "Chops the sound on the beat",
  crush: "Gritty low-resolution sound",
};
export const DJ_FX_BEATS = [0.25, 0.5, 1, 2, 4] as const;
export const beatsLabel = (b: number) => (b === 0.25 ? "1/4" : b === 0.5 ? "1/2" : String(b));

export interface DjFxState {
  on: boolean;
  kind: DjFxKind;
  target: DjFxTarget;
  /** 0..1: how much effect */
  amount: number;
  /** length in beats for timed effects */
  beats: number;
}
export const defaultDjFx = (): DjFxState => ({
  on: false,
  kind: "echo",
  target: "M",
  amount: 0.5,
  beats: 1,
});

/** Seconds for a number of beats at a tempo; an unknown tempo falls back to 120 BPM. */
export function beatSeconds(bpm: number, beats: number): number {
  const tempo = bpm >= 40 && bpm <= 300 ? bpm : 120;
  return (60 / tempo) * beats;
}

/** How the dry signal and the effect are mixed: gate and crush replace the sound, the rest add to it. */
export function fxMix(kind: DjFxKind, amount: number): { dry: number; wet: number } {
  const a = Math.max(0, Math.min(1, amount));
  if (kind === "gate" || kind === "crush") return { dry: 0, wet: 1 };
  if (kind === "flanger" || kind === "phaser") return { dry: 1 - a * 0.3, wet: a * 0.9 };
  return { dry: 1, wet: a * 0.9 };
}

/** Staircase curve for the crusher: fewer steps as the amount rises. */
export function crushCurve(amount: number, size = 2048): Float32Array<ArrayBuffer> {
  const levels = Math.max(3, Math.round(Math.pow(2, 7 - Math.max(0, Math.min(1, amount)) * 5)));
  const curve = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const x = (i / (size - 1)) * 2 - 1;
    curve[i] = Math.round(x * levels) / levels;
  }
  return curve;
}

function impulse(ctx: BaseAudioContext, seconds = 2.2) {
  const len = Math.ceil(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  return buf;
}

export class DjFxUnit {
  readonly input: GainNode;
  readonly output: GainNode;
  private dry: GainNode;
  private wet: GainNode;
  private sends: Record<DjFxKind, GainNode>;
  private echo: DelayNode;
  private echoFb: GainNode;
  private flangeLfo: OscillatorNode;
  private phaseLfo: OscillatorNode;
  private gateLfo: OscillatorNode;
  private gateDepth: GainNode;
  private gate: GainNode;
  private crusher: WaveShaperNode;
  private lastCrush = -1;

  constructor(private ctx: AudioContext) {
    const c = ctx;
    this.input = c.createGain();
    this.output = c.createGain();
    this.dry = c.createGain();
    this.wet = c.createGain();
    this.wet.gain.value = 0;
    this.input.connect(this.dry).connect(this.output);
    this.wet.connect(this.output);
    const send = () => {
      const g = c.createGain();
      g.gain.value = 0;
      this.input.connect(g);
      return g;
    };
    this.sends = {
      echo: send(),
      reverb: send(),
      flanger: send(),
      phaser: send(),
      gate: send(),
      crush: send(),
    };

    // echo: a beat-length delay feeding back into itself
    this.echo = c.createDelay(4);
    this.echoFb = c.createGain();
    this.echoFb.gain.value = 0.45;
    this.sends.echo.connect(this.echo);
    this.echo.connect(this.echoFb).connect(this.echo);
    this.echo.connect(this.wet);

    // reverb
    const verb = c.createConvolver();
    verb.buffer = impulse(c);
    this.sends.reverb.connect(verb).connect(this.wet);

    // flanger: a few milliseconds of delay swept by a slow LFO, with feedback
    const fl = c.createDelay(0.05);
    fl.delayTime.value = 0.004;
    const flFb = c.createGain();
    flFb.gain.value = 0.6;
    this.flangeLfo = c.createOscillator();
    const flDepth = c.createGain();
    flDepth.gain.value = 0.003;
    this.flangeLfo.connect(flDepth).connect(fl.delayTime);
    this.sends.flanger.connect(fl);
    fl.connect(flFb).connect(fl);
    fl.connect(this.wet);

    // phaser: four all-pass stages swept together
    this.phaseLfo = c.createOscillator();
    const phDepth = c.createGain();
    phDepth.gain.value = 900;
    this.phaseLfo.connect(phDepth);
    let node: AudioNode = this.sends.phaser;
    for (let i = 0; i < 4; i++) {
      const ap = c.createBiquadFilter();
      ap.type = "allpass";
      ap.frequency.value = 1100;
      ap.Q.value = 0.7;
      phDepth.connect(ap.frequency);
      node = node.connect(ap);
    }
    node.connect(this.wet);

    // gate: a square LFO opens and closes the sound
    this.gate = c.createGain();
    this.gateLfo = c.createOscillator();
    this.gateLfo.type = "square";
    this.gateDepth = c.createGain();
    this.gateLfo.connect(this.gateDepth).connect(this.gate.gain);
    this.sends.gate.connect(this.gate).connect(this.wet);

    // crush
    this.crusher = c.createWaveShaper();
    this.sends.crush.connect(this.crusher).connect(this.wet);

    for (const o of [this.flangeLfo, this.phaseLfo, this.gateLfo]) o.start();
    this.apply({ ...defaultDjFx() }, false, 120);
  }

  /** Sets this unit to the shared effect state; `active` is false when another target is chosen. */
  apply(s: DjFxState, active: boolean, bpm: number) {
    const t = this.ctx.currentTime;
    const live = active && s.on;
    const mix = live ? fxMix(s.kind, s.amount) : { dry: 1, wet: 0 };
    this.dry.gain.setTargetAtTime(mix.dry, t, 0.015);
    this.wet.gain.setTargetAtTime(mix.wet, t, 0.015);
    for (const kind of Object.keys(this.sends) as DjFxKind[])
      this.sends[kind].gain.setTargetAtTime(live && kind === s.kind ? 1 : 0, t, 0.015);
    const span = beatSeconds(bpm, s.beats);
    this.echo.delayTime.setTargetAtTime(Math.min(3.9, span), t, 0.03);
    this.echoFb.gain.setTargetAtTime(0.25 + s.amount * 0.5, t, 0.03);
    // sweeps take four times the chosen length, so "1 beat" is a one-bar sweep
    this.flangeLfo.frequency.setTargetAtTime(1 / (span * 4), t, 0.05);
    this.phaseLfo.frequency.setTargetAtTime(1 / (span * 4), t, 0.05);
    this.gateLfo.frequency.setTargetAtTime(1 / span, t, 0.02);
    const depth = s.amount / 2;
    this.gate.gain.setTargetAtTime(1 - depth, t, 0.01);
    this.gateDepth.gain.setTargetAtTime(depth, t, 0.01);
    const step = Math.round(s.amount * 20);
    if (step !== this.lastCrush) {
      this.lastCrush = step;
      this.crusher.curve = crushCurve(s.amount);
    }
  }
}
