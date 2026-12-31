export type TrackKind = "audio" | "instrument" | "midi" | "drum" | "sampler" | "ai-vocal";

export type BusId = "drums" | "vocals" | "instruments" | "synths" | "fx" | "master";
/** An effect bus the producer added in the mixer (from a bus template). */
export type CustomBusId = `cb-${string}`;
/** Where a channel's output goes: a built-in bus or one of the producer's own effect buses. */
export type TrackBusId = BusId | CustomBusId;
export type VcaId = "A" | "B" | "C" | "D";
export type AuxId = "reverb" | "delay" | "chorus";

export type OscWave = "sine" | "triangle" | "sawtooth" | "square" | "pulse" | "noise" | "wavetable";

export type LfoWave = "sine" | "triangle" | "sawtooth" | "square";

export interface OscillatorParams {
  on: boolean;
  wave: OscWave;
  octave: number;
  semitone: number;
  fine?: number;
  detune: number;
  level: number;
  pan: number;
  phase?: number;
  sync?: boolean;
  pulseWidth?: number;
  /** wavetable position 0..1 when wave === "wavetable" */
  morph?: number;
  /** this oscillator frequency-modulates the next one by this amount (0..1) */
  fm?: number;
  /** ring-modulate this oscillator with oscillator 1 */
  ring?: boolean;
}

export interface EnvelopeParams {
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}

export interface LfoParams {
  on: boolean;
  rate: number;
  wave: LfoWave;
  amount: number;
  sync?: boolean;
  destination: "pitch" | "filter" | "volume" | "pan" | "wavetable";
}

export type ModSource =
  | "lfo1"
  | "lfo2"
  | "lfo3"
  | "modEnv"
  | "velocity"
  | "keytrack"
  | "random"
  | "macro1"
  | "macro2"
  | "macro3"
  | "macro4";

export type ModDest =
  | "pitch"
  | "cutoff"
  | "cutoff2"
  | "resonance"
  | "level"
  | "pan"
  | "pulseWidth"
  | "morph"
  | "fmAmount"
  | "unisonDetune";

export interface ModRoute {
  id: string;
  on: boolean;
  source: ModSource;
  dest: ModDest;
  /** -1..1, scaled per destination */
  amount: number;
}

export interface FilterStage {
  on: boolean;
  type: BiquadFilterType;
  cutoff: number;
  resonance: number;
  /** series runs after filter 1, parallel sums alongside it */
  routing: "series" | "parallel";
}

export interface SynthPatch {
  /** Classic-model control page; sound stays in the ordinary oscillator/filter fields. */
  acidModel?: "sh101" | "ms20";
  /** Optional 303-style accent response; absent preserves older sounds. */
  acidTone?: { accent: number };
  touch?: {
    root: number;
    octave: number;
    scale: string;
    rate: number;
    gate: number;
    lane?: string;
    loops?: Record<
      string,
      { step: number; pitch: number; length: number; vel: number; tone?: number }[]
    >;
    /** One instrument per lane/column, keyed by lane id. */ sounds?: Record<string, string>;
    /** Drum kit for the drums part. */ kit?: DrumKitId;
    /** Loop length in bars (1, 2 or 4; missing = 2). */ bars?: number;
    /** Pad width in octaves (1-4; missing = 2). */ range?: number;
    /** Gate-arp rhythm played while holding the pad. */ gateArp?: string;
    /** Parts silenced in loop playback. */ muted?: Record<string, boolean>;
  };
  name: string;
  oscillators: OscillatorParams[];
  noise: number;
  filterType: BiquadFilterType;
  cutoff: number;
  resonance: number;
  drive: number;
  keyTracking?: number;
  amp: EnvelopeParams;
  filterEnv: EnvelopeParams & { amount: number };
  lfos: LfoParams[];
  unison: { voices: number; detune: number; width: number };
  glide: number;
  glideMode?: "always" | "legato";
  /** second filter stage */
  filter2?: FilterStage | undefined;
  /** free modulation envelope, only heard through the mod matrix */
  modEnv?: EnvelopeParams | undefined;
  /** four performance macros, 0..1, usable as mod sources */
  macros?: number[] | undefined;
  modMatrix?: ModRoute[] | undefined;
  voiceMode?: "poly" | "mono" | "legato";
  /** how much note velocity opens the amp, 0..1 */
  velocitySens?: number;
  /** analogue drift: random per-voice tuning and cutoff wobble, 0..1 */
  analog?: number;
  /** Wavefolder in front of the filter (voice-shape.ts); missing = off. */
  wavefolder?: { on: boolean; amount: number; mix: number } | undefined;
  /** Lowpass gate after the amplifier: the tone closes as the note fades; missing = off. */
  lpg?: { on: boolean; amount: number; tone: number; resonance: number } | undefined;
  /** Master stage: volume (0..1.5) and tune in cents; missing = full volume, in tune. */
  master?: { level: number; tune: number } | undefined;
  /** Clean voice: skips the always-on voice saturation stage (used for generated basslines). */
  clean?: boolean;
  /**
   * Light voices: each note only builds the oscillators, LFOs and noise the patch has switched on
   * (used by session players that stack many keys). Switching one on applies from the next note.
   */
  lightVoices?: boolean;
  /** Modular Tech Synth patch; when set the voice is built from these modules and cables. */
  modular?: import("./modular").ModularPatch | undefined;
  /** Granular Synth patch; when set the voice is a grain cloud read from a source sound. */
  granular?: import("./granular").GranularPatch | undefined;
  /** Guitars & Basses patch; when set the voice is a modelled plucked string. */
  guitar?: import("./guitar").GuitarPatch | undefined;
  /** Piano engine layer (struck strings / tine / reed); plays through the voice's filter, envelope and effects. */
  piano?: import("./piano-voice").PianoEngine | undefined;
  fx: {
    distortion: number;
    saturation?: number;
    chorus: number;
    flanger?: number;
    phaser?: number;
    delay: number;
    delayFeedback: number;
    reverb: number;
    bitcrush: number;
  };
  arp: {
    on: boolean;
    rate: number; // steps per note
    direction: "up" | "down" | "updown" | "random" | "alternate" | "chord";
    octaves: number;
    gate: number;
    swing?: number;
    sync?: boolean;
    /** step rhythm: X accent, x note, - hold, . rest (see arp-pattern.ts); empty = every step */
    rhythm?: string | undefined;
    /** semitone offsets laid over the walk through the held keys */
    notes?: number[] | undefined;
  };
}

export type DrumKitId =
  | "909"
  | "808"
  | "707"
  | "727"
  | "r8"
  | "606"
  | "linn"
  | "acoustic"
  | "detroit"
  | "lofi"
  | "trap"
  | "cr78"
  | "simmons"
  | "dmx"
  | "mpc60"
  | "jazz"
  | "rock"
  | "latin"
  | "afrobeat"
  | "drill"
  | "ghettotech"
  | "jungle"
  | "boombap"
  | "house"
  | "techno"
  | "industrial"
  | "rock_classic"
  | "rock_arena"
  | "rock_metal"
  | "rock_punk"
  | "rock_grunge"
  | "rock_indie"
  | "gospel"
  | "funk"
  | "disco"
  | "reggae"
  | "electro"
  | "miami"
  | "synthwave"
  | "dnb"
  | "amapiano"
  | "reggaeton"
  | "india"
  | "japan"
  | "westafrica"
  | "brazil"
  | "middleeast"
  | "china"
  | "indonesia"
  | "celtic";

export interface DrumPad {
  id: string;
  name: string;
  kit?: DrumKitId;
  /** Kit-specific extra voice (conga, bongo, brush tom...); overrides the kind's sound. */
  voice?: string;
  kind:
    | "kick"
    | "snare"
    | "clap"
    | "hat"
    | "openhat"
    | "tom"
    | "perc"
    | "rim"
    | "crash"
    | "ride"
    | "fx";
  volume: number;
  pan: number;
  pitch: number;
  decay: number;
  attack?: number;
  sustain?: number;
  release?: number;
  start?: number;
  end?: number;
  reverse?: boolean;
  choke?: number;
  /** 0..1 tone filter — below 0.5 darkens (lowpass), above 0.5 thins out (highpass) */
  tone?: number;
  /** 0..1 saturation drive */
  drive?: number;
  /** 0..1 dynamics compression */
  compressor?: number;
  /** 0..1 extra transient click on the attack */
  snap?: number;
  /** 0..1 extra noise layer blended with the voice */
  noise?: number;
  /** 0..1 stereo width of the noise layer */
  width?: number;
  /** resonant filter on the pad voice */
  filterType?: "off" | "lowpass" | "highpass" | "bandpass" | undefined;
  /** 0..1 cutoff (40Hz..18kHz) */
  cutoff?: number | undefined;
  /** 0..1 resonance */
  resonance?: number | undefined;
  /** -1..1 filter envelope sweep amount */
  filterEnv?: number | undefined;
  /** 0..1 bit-crush */
  crush?: number | undefined;
  sample?: string | undefined;
  /** session audio URL of a loaded sample; when its buffer is loaded the pad plays it instead of the synthesized voice */
  sampleUrl?: string | undefined;
  /** Private project storage path for manually saved drum samples. */
  sampleCloudPath?: string | undefined;
  muted: boolean;
  solo: boolean;
  steps: number[]; // velocity 0..1 per step, 0 = off
  /** chance 0..1 that a written step actually fires; 1 (or unset) always fires */
  probability?: number[] | undefined;
  /** per-step pitch offsets in semitones */
  stepPitch?: number[] | undefined;
  /** per-step decay multipliers, 0.1..2 */
  stepDecay?: number[] | undefined;
  /** per-step flam amount, 0..1 */
  flam?: number[] | undefined;
  /** per-step trigger count, 1..4 */
  retrig?: number[] | undefined;
  /** per-step glitch amount, 0..1 */
  glitch?: number[] | undefined;
  /** mutation intensity used by the pattern mutate command */
  mutation?: number | undefined;
  /** MIDI note this pad sends and listens on; unset means the General MIDI note for its kind */
  note?: number | undefined;
}

export interface MidiNote {
  /** Outgoing legato slide from the Acid Bass step writer. */
  acidSlide?: boolean;
  id: string;
  step: number;
  length: number;
  pitch: number; // midi note number
  velocity: number;
  /** Captured note's absolute take end; unlike programmed patterns it does not repeat outside its recorded measures. */
  recordedEnd?: number;
}

export interface AudioClip {
  id: string;
  name: string;
  /** Own clip colour; falls back to the track colour when unset. */
  color?: string | undefined;
  peaks: number[];
  /** source-file seconds the peaks cover; defaults to the whole file */
  peaksSpan?: [number, number] | undefined;
  duration: number;
  /** timeline position in steps (1 step = 1/16 note) */
  start?: number;
  /** seconds into the file where playback begins */
  offset?: number;
  /** played length in seconds; defaults to the whole file */
  length?: number;
  /** clip gain 0..2 */
  gain?: number;
  /** fade times in seconds */
  fadeIn?: number;
  fadeOut?: number;
  loopClip?: boolean;
  /** transpose in semitones (browser playback also changes length) */
  pitch?: number;
  /** playback speed multiplier, 1 = original */
  speed?: number;
  /** play the clip backwards */
  reverse?: boolean;
  url?: string | undefined;
  cloudPath?: string | undefined;
  takeOf?: string | undefined;
  /** earlier takes recorded over this region, kept for comping (newest first) */
  alts?: AudioClip[] | undefined;
  /** Chords read from this clip (seconds from its trimmed start when they were read). */
  chords?: { t: number; dur: number; root: number; kind: string }[] | undefined;
  /** Lyrics transcribed from this clip. */
  lyrics?: { t: number | null; text: string }[] | undefined;
}

/** Value of a piano-roll lane at a pattern step, linearly interpolated between points; null when the lane is empty. */
export function laneValueAt(
  points: { step: number; value: number }[] | undefined,
  step: number,
): number | null {
  if (!points?.length) return null;
  const pts = [...points].sort((a, b) => a.step - b.step);
  let prev = pts[0]!;
  if (step <= prev.step) return prev.value;
  for (const p of pts) {
    if (p.step > step)
      return (
        prev.value +
        ((p.value - prev.value) * (step - prev.step)) / Math.max(1e-6, p.step - prev.step)
      );
    prev = p;
  }
  return prev.value;
}

/** Combined playback rate for a clip — pitch and speed share one rate in the browser. */
export function clipRate(c: Pick<AudioClip, "pitch" | "speed">): number {
  const speed = c.speed ?? 1;
  const semis = c.pitch ?? 0;
  return Math.max(0.25, Math.min(4, speed * Math.pow(2, semis / 12)));
}

/** How long the clip occupies the timeline, in seconds. */
export function clipSeconds(c: AudioClip): number {
  return (c.length ?? c.duration) / clipRate(c);
}

export type PluginKind =
  | "ambience"
  | "sixfx"
  | "preq"
  | "studiocomp"
  | "truepeak"
  | "mbsat"
  | "tapedelay"
  | "vintagefilter"
  | "eq"
  | "paraeq"
  | "filter"
  | "drive"
  | "compressor"
  | "delay"
  | "gain"
  | "width"
  | "reverb"
  | "chorus"
  | "flanger"
  | "phaser"
  | "tremolo"
  | "autopan"
  | "limiter"
  | "bitcrusher"
  | "vocoder"
  | "gate"
  | "stepfilter"
  | "resonator"
  | "scalechord"
  | "transient"
  | import("./creative-fx").CreativeKind;

export interface PluginParam {
  id: string;
  name: string;
  value: number;
  min: number;
  max: number;
  unit?: string | undefined;
}

export interface PluginDef {
  id: string;
  name: string;
  vendor: string;
  format: "Built-in" | "VST3" | "AU" | "CLAP" | "AAX";
  kind: PluginKind;
  params: PluginParam[];
}

export interface PluginInstance {
  id: string;
  defId: string;
  name: string;
  vendor: string;
  format: PluginDef["format"];
  kind: PluginKind;
  bypass: boolean;
  params: PluginParam[];
  /**
   * Set only for a real desktop plugin hosted by the native plugin host. Saved with the
   * project so it reopens everywhere; where no host is running the insert passes audio through.
   */
  native?: NativePluginRef | undefined;
}

/** A desktop VST3 / AU / CLAP plugin as the native host knows it, plus its saved state. */
export interface NativePluginRef {
  format: "VST3" | "AU" | "CLAP";
  /** host's stable id for the plugin (VST3 class id, AU type/subtype/manufacturer, CLAP id) */
  uid: string;
  name: string;
  vendor: string;
  /** plugin's own state blob, base64; restored when the host opens the plugin */
  state?: string | undefined;
  /** processing delay the host reported, in samples */
  latencySamples?: number | undefined;
}

/** A loaded audio file played back by the sampler instrument. */
export interface SamplerState {
  name: string;
  url: string;
  cloudPath?: string | undefined;
  duration: number;
  peaks: number[];
  /** trim points as 0..1 fractions of the file */
  start: number;
  end: number;
  gain: number;
  /** extra tuning in semitones */
  pitch: number;
  /** midi note that plays the sample at its recorded speed */
  rootNote: number;
  loop: boolean;
  reverse: boolean;
  /** when off the sample always plays to the trim end */
  oneShot: boolean;
  /** chop points as sorted 0..1 fractions; slice n spans slices[n]..slices[n+1] */
  slices?: number[] | undefined;
  /** Chop pads share this choke group; zero allows overlapping chops. */
  chopChoke?: number | undefined;
  attack: number;
  release: number;
  /** envelope decay time in seconds (default 0) */
  decay?: number | undefined;
  /** envelope sustain level 0..1 (default 1) */
  sustain?: number | undefined;
  filterType?: "off" | "lowpass" | "highpass" | "bandpass" | "notch" | undefined;
  /** filter cutoff in Hz */
  cutoff?: number | undefined;
  resonance?: number | undefined;
  /** tempo the sample was recorded at, for beat sync */
  sampleBpm?: number | undefined;
  /** follow project tempo (repitch: speed and pitch change together) */
  syncToBpm?: boolean | undefined;
  fadeIn?: number | undefined;
  fadeOut?: number | undefined;
  /** Multi pitch: one chop (or the whole sample) played across pads/keys as pitches or chords. */
  multiPitch?: import("./multi-pitch").MultiPitchSettings | undefined;
  /** MPC extras for the whole sample (fine tune in cents, pan, envelopes, velocity response). */
  fine?: number | undefined;
  pan?: number | undefined;
  filterEnv?: number | undefined;
  filterDecay?: number | undefined;
  pitchEnv?: number | undefined;
  pitchDecay?: number | undefined;
  velSens?: number | undefined;
  velFilter?: number | undefined;
  /** Per-chop sound on top of the sample settings, keyed by chop number (MPC per-pad edit). */
  chopSounds?: Record<number, import("./mpc-pad").ChopSound> | undefined;
}

export type AutomationParam =
  "volume" | "pan" | "sendReverb" | "sendDelay" | `plugin:${string}:${string}`;

export interface AutomationPoint {
  step: number;
  /** 0..1 for volume and sends, -1..1 for pan */
  value: number;
  /** Outgoing segment curvature: -1 ease-out, 0 linear, 1 ease-in. */
  curve?: number;
}

export interface AutomationLane {
  param: AutomationParam;
  /** read plays the curve; write/touch/latch capture live control movements */
  mode: "read" | "write" | "touch" | "latch" | "off";
  points: AutomationPoint[];
  /** locked lanes ignore every edit until unlocked again */
  locked?: boolean | undefined;
}

/** Rhythm-only snapshot; sound settings and samples remain in Banks A–H. */
export interface DrumSequence {
  hits: Record<
    string,
    Pick<
      DrumPad,
      "steps" | "probability" | "stepPitch" | "stepDecay" | "flam" | "retrig" | "glitch"
    >
  >;
  steps: number;
  patternRegion?: [number, number] | undefined;
}

export interface Track {
  /** 64 Acid Bass pattern memories; notes remain the shared playable source. */
  acidSequence?: import("./acid-pattern").AcidSequence;
  id: string;
  name: string;
  kind: TrackKind;
  /** sampler channel that belongs to the Pad Sampler (opens it instead of the Sampler) */
  padSampler?: boolean | undefined;
  color: string;
  /** id from TRACK_ICONS; when unset the icon is picked automatically from the kind */
  icon?: string | undefined;
  volume: number;
  /** pre-fader input trim (0…2, default 1) — the GAIN knob at the top of the mixer channel */
  gain?: number | undefined;
  pan: number;
  muted: boolean;
  solo: boolean;
  armed: boolean;
  /** Hardware bypass silences the device channel independently of mixer mute. */
  deviceBypassed?: boolean;
  frozen: boolean;
  hidden: boolean;
  /** lane height in px on the arrangement */
  height?: number;
  monitor?: boolean;
  input: string;
  bus: TrackBusId;
  /** VCA group: moving the VCA fader / pan / EQ moves this channel's own controls by the same amount. */
  vca?: VcaId | undefined;
  sends?: { reverb: number; delay: number; chorus: number } | undefined;
  steps: number;
  instrument?: string | undefined;
  /** MIDI channel (1-16) this instrument listens to; undefined = all channels */
  midiChannel?: number | undefined;
  /** folder this track belongs to on the timeline; undefined = ungrouped */
  folderId?: string | undefined;
  /** octave transpose (-3…+3) applied to every note this track plays; 0/undefined = none */
  octave?: number | undefined;
  /** piano-roll pitch-bend lane: points per pattern step, value -1..1 (±2 semitones) */
  bendLane?: { step: number; value: number }[] | undefined;
  /** piano-roll mod-wheel lane: points per pattern step, value 0..1 (vibrato depth) */
  modLane?: { step: number; value: number }[] | undefined;
  patch?: SynthPatch | undefined;
  notes?: MidiNote[] | undefined;
  /** song-step positions where the razor/split cut this note channel into separate regions */
  cuts?: number[] | undefined;
  /** Absolute song range occupied by the programmed drum pattern. */
  patternRegion?: [number, number] | undefined;
  /** start step of the selected note region (outlined; Delete removes it) */
  activeRegion?: number | undefined;
  pads?: DrumPad[] | undefined;
  /** Pad IDs routed to mixer-only channels; all sequencing remains in this drum machine. */
  drumOutputs?: Record<string, string> | undefined;
  /** Mixer-only drum output feeding its parent machine's input, before the parent's effects. */
  drumOutput?: { parentId: string; padId: string; direct?: boolean } | undefined;
  /** Timeline track produced by splitting this machine; bookkeeping only, audio ignores it. */
  drumSplit?: { parentId: string; padId: string } | undefined;
  /** eight recallable drum sequencer snapshots */
  drumPatterns?: DrumPad[][] | undefined;
  /** zero-based active drum pattern slot */
  activeDrumPattern?: number | undefined;
  /** Empty-bank migration applied; later user-created banks must be retained. */
  drumBanksVersion?: number | undefined;
  /** Eight rhythm slots per sound bank, independent of the existing pad-bank snapshots. */
  drumSequences?: (DrumSequence | undefined)[][];
  /** Zero-based rhythm selection (Patterns 1–8). */
  activeDrumSequence?: number;
  /** Play patterns 1–8 in an order across the song (see drum-chain.ts). */
  drumChain?: import("./drum-chain").DrumChain | undefined;
  plugins?: PluginInstance[] | undefined;
  clips?: AudioClip[] | undefined;
  sampler?: SamplerState | undefined;
  activeClipId?: string | undefined;
  /** Play recorded instrument/drum audio instead of the editable live pattern. */
  printedAudio?: boolean;
  /** Timeline clip display override: force waveform or note view per channel. */
  clipView?: "wave" | "notes" | undefined;
  recording?: boolean;
  automation?: AutomationLane[] | undefined;
  /** Live Drummer settings: this drum channel is played by the session drummer (see drummer.ts). */
  drummer?: import("./drummer").DrummerSettings | undefined;
  /** Live Keys settings: this instrument channel is played by the session keyboard player (see keyboardist.ts). */
  keyboardist?: import("./keyboardist").KeysSettings | undefined;
  /** Mute / solo presses recorded during a take, replayed during playback. */
  muteEvents?: import("./switch-automation").SwitchEvent[] | undefined;
  soloEvents?: import("./switch-automation").SwitchEvent[] | undefined;
  /** free-text note the producer keeps on this channel; saved with the project */
  memo?: string | undefined;
}

export interface Transport {
  playing: boolean;
  recording: boolean;
  paused?: boolean;
  overdub?: boolean;
  /** recorded notes snap to the quantize grid as they are captured; on unless false */
  snapRecording?: boolean;
  /** audio takes remove the older takes they overlap */
  replace?: boolean;
  punchIn?: number | null;
  punchOut?: number | null;
  monitor?: boolean;
  bpm: number;
  swing: number;
  step: number;
  metronome: boolean;
  countIn: boolean;
  /** bars of count-in before recording starts (1, 2 or 4) */
  countInBars?: number;
  /** Audible count-in, independent of the playback metronome; defaults to on. */
  countInClick?: boolean;
  /** Optional device vibration on count-in beats; independent of audio clicks. */
  countInHaptics?: boolean;
  /** clicks remaining while the count-in runs; null when not counting */
  countInLeft?: number | null;
  loop: boolean;
  loopStart?: number;
  loopEnd?: number;
  /** export range in steps; both null/undefined when the flags are off */
  exportStart?: number | null;
  exportEnd?: number | null;
  /** time signature numerator over 4 (2–7); defaults to 4 */
  beatsPerBar?: number;
  /** timeline length in bars */
  bars: number;
  /** snap grid for clip edits, in steps (1 step = a 1/4 note). 0 = free move */
  snap?: number;
  /** quantize grid for note-snapping, in steps (1 = 1/16 note). Default 1 */
  quantize?: number;
  /** position readout: musical bars or clock time */
  timebase?: "bars" | "seconds";
  /** keep the timeline scrolled to the playhead while it plays */
  follow?: boolean;
  /** Song Arranger: bars the whole song fades in over at its start; 0/unset = off */
  fadeInBars?: number;
  /** Song Arranger: bars the whole song fades out over at its end; 0/unset = off */
  fadeOutBars?: number;
}

export interface BusState {
  volume: number;
  muted: boolean;
  /** pre-fader trim (0…2, default 1) — used on the master strip's GAIN knob */
  gain?: number | undefined;
  /** VCA only: group pan offset (-1…1); moving it shifts every member's pan by the same amount */
  pan?: number | undefined;
  /** VCA only: group EQ offsets in dB; moving one shifts every member's channel EQ band */
  eqLow?: number | undefined;
  eqMid?: number | undefined;
  eqHigh?: number | undefined;
}

/** An effect bus added in the mixer: its own fader, mute and effect chain (fxChains["bus:<id>"]). */
export interface CustomBus extends BusState {
  id: CustomBusId;
  name: string;
  color: string;
  /** template it was made from (for the strip label only) */
  template?: string | undefined;
}

/** A folder that groups tracks on the timeline and mixer, like Logic/FL track folders. */
export interface TrackFolder {
  id: string;
  name: string;
  color: string;
  collapsed: boolean;
  /** Linked fader, not a second gain stage; absent in earlier projects = unity. */
  volume?: number;
  /** Virtual member faders preserve balance through zero, save/open and Undo. */
  faderLinks?: Record<string, { virtual: number; applied: number; silent?: boolean }>;
}

/** A named part of the arrangement — intro, verse, drop and so on. */
export interface SongSection {
  id: string;
  name: string;
  /** start position in steps (1 step = a 1/4 note, 4 steps = 1 bar) */
  start: number;
  /** length in steps */
  length: number;
  color: string;
  /** channel ids the Song Arranger switches off while this part plays; unset = everything plays */
  off?: string[];
  /** semitones written synth notes move by while this part plays (bridge key change); unset = 0 */
  transpose?: number;
}

export const SECTION_NAMES = [
  "INTRO",
  "VERSE",
  "PRE",
  "CHORUS",
  "HOOK",
  "DROP",
  "BREAK",
  "BRIDGE",
  "BUILD",
  "SOLO",
  "OUTRO",
] as const;

export const SECTION_COLORS = [
  "oklch(0.78 0.16 195)",
  "oklch(0.74 0.19 320)",
  "oklch(0.8 0.17 95)",
  "oklch(0.72 0.18 30)",
  "oklch(0.76 0.16 145)",
  "oklch(0.7 0.18 265)",
  "oklch(0.8 0.13 55)",
  "oklch(0.74 0.15 355)",
];
