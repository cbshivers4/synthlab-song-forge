import { getDj, type DeckId } from "./dj-engine";
import { renderLibrarySound, soundsIn } from "./sample-library";
import {
  autoRoutine,
  renderScratch,
  resizeSlots,
  routineSeconds,
  type ScratchKind,
  type ScratchRoutine,
  type ScratchStyle,
} from "./dj-auto-scratch";

/**
 * The Auto Scratch DJ on the DJ Decks. A module singleton like the decks themselves, so the
 * routine, its sample and the running loop survive panel and layout switches. Session-only: the
 * routine becomes part of a song only when it is added to the timeline as an audio block.
 */
const MAX_SAMPLE = 8; // seconds of sample kept: the record never travels further than this
export const SCRATCH_BARS = [1, 2, 4, 8] as const;
export const SCRATCH_STEPS = [
  { value: 1, label: "1 beat" },
  { value: 2, label: "½ beat" },
  { value: 4, label: "¼ beat" },
] as const;

interface Sample {
  name: string;
  channels: Float32Array[];
  sampleRate: number;
  seconds: number;
}

class AutoScratch {
  version = 0;
  style: ScratchStyle = "classic";
  bars = 2;
  seed = 1;
  routine: ScratchRoutine = {
    slots: autoRoutine("classic", 2, 2, 1),
    slotsPerBeat: 2,
    bpm: 95,
    speed: 1,
    start: 0,
  };
  sample: Sample | null = null;
  loading = false;
  playing = false;
  /** the timeline channel the last scratch block went to, so more blocks land on the same one */
  trackId: string | null = null;
  private rendered: { left: Float32Array; right: Float32Array; sampleRate: number } | null = null;
  private stopLoop: (() => void) | null = null;
  private loopT0 = 0;
  private started = false;
  private listeners = new Set<() => void>();

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }
  private emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }

  /** Loads a built-in voice the first time the panel is shown, so there is something to scratch. */
  start() {
    if (this.started) return;
    this.started = true;
    const first = soundsIn("Voices")[0] ?? soundsIn("Club")[0];
    if (first) void this.useLibrarySound(first.id, first.name).catch(() => undefined);
  }

  async useLibrarySound(id: string, name: string) {
    this.loading = true;
    this.emit();
    try {
      const blob = await renderLibrarySound(id);
      const buf = await getDj().ctx.decodeAudioData(await blob.arrayBuffer());
      this.setSample(name, buf, 0);
    } finally {
      this.loading = false;
      this.emit();
    }
  }

  /** Takes the music under a deck's needle (from where it is now) as the sample. */
  useDeck(id: DeckId): boolean {
    const dj = getDj();
    const deck = id === "A" ? dj.A : dj.B;
    if (!deck.buffer) return false;
    const from = Math.min(deck.position(), Math.max(0, deck.buffer.duration - 1));
    this.setSample(`Deck ${id} · ${deck.state.name ?? "song"}`, deck.buffer, from);
    if (deck.effectiveBpm > 0) this.routine = { ...this.routine, bpm: tidyBpm(deck.effectiveBpm) };
    this.changed();
    return true;
  }

  setSample(name: string, buffer: AudioBuffer, from: number) {
    const sr = buffer.sampleRate;
    const a = Math.max(0, Math.floor(from * sr));
    const b = Math.min(buffer.length, a + Math.floor(MAX_SAMPLE * sr));
    const channels: Float32Array[] = [];
    for (let c = 0; c < Math.min(2, buffer.numberOfChannels); c++)
      channels.push(buffer.getChannelData(c).slice(a, b));
    this.sample = { name, channels, sampleRate: sr, seconds: Math.max(0, (b - a) / sr) };
    this.routine = { ...this.routine, start: 0 };
    this.changed();
  }

  /** The Auto DJ makes a new routine in the chosen style. */
  auto(style: ScratchStyle = this.style) {
    this.style = style;
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    this.routine = {
      ...this.routine,
      slots: autoRoutine(style, this.bars, this.routine.slotsPerBeat, this.seed),
    };
    this.changed();
  }

  setSlot(i: number, kind: ScratchKind) {
    if (i < 0 || i >= this.routine.slots.length || this.routine.slots[i] === kind) return;
    this.routine = { ...this.routine, slots: this.routine.slots.map((k, n) => (n === i ? kind : k)) };
    this.changed();
  }
  fill(kind: ScratchKind) {
    this.routine = { ...this.routine, slots: this.routine.slots.map(() => kind) };
    this.changed();
  }
  setBars(bars: number) {
    this.bars = bars;
    this.routine = {
      ...this.routine,
      slots: resizeSlots(this.routine.slots, bars * 4 * this.routine.slotsPerBeat),
    };
    this.changed();
  }
  /** A finer or coarser grid needs a fresh routine: the old scratches don't fit the new slots. */
  setStep(slotsPerBeat: number) {
    if (slotsPerBeat === this.routine.slotsPerBeat) return;
    this.routine = {
      ...this.routine,
      slotsPerBeat,
      slots: autoRoutine(this.style, this.bars, slotsPerBeat, this.seed),
    };
    this.changed();
  }
  set(patch: Partial<Pick<ScratchRoutine, "bpm" | "speed" | "start">>) {
    const next = { ...this.routine, ...patch };
    next.bpm = Math.max(40, Math.min(220, next.bpm));
    next.speed = Math.max(0.25, Math.min(3, next.speed));
    next.start = Math.max(0, Math.min(this.maxStart, next.start));
    this.routine = next;
    this.changed();
  }
  get maxStart() {
    return Math.max(0, (this.sample?.seconds ?? 0) - 0.05);
  }
  get seconds() {
    return routineSeconds(this.routine);
  }

  /** The routine as audio, exactly as it is heard. */
  capture() {
    if (!this.rendered && this.sample)
      this.rendered = renderScratch(this.sample.channels, this.sample.sampleRate, this.routine);
    return this.rendered;
  }

  private changed() {
    this.rendered = null;
    // an edit while the loop runs swaps in the new audio at the same place: nothing stops
    if (this.playing) this.startLoop(true);
    this.emit();
  }

  private startLoop(keepPlace: boolean) {
    const cap = this.capture();
    const dj = getDj();
    if (!cap || !cap.left.length) return false;
    const buf = dj.ctx.createBuffer(2, cap.left.length, cap.sampleRate);
    buf.getChannelData(0).set(cap.left);
    buf.getChannelData(1).set(cap.right);
    const now = dj.ctx.currentTime;
    const offset = keepPlace && this.stopLoop ? (now - this.loopT0) % buf.duration : 0;
    this.stopLoop?.();
    this.stopLoop = dj.playOverMix(buf, { loop: true, offset });
    this.loopT0 = now - offset;
    return true;
  }

  play() {
    if (!this.startLoop(false)) return false;
    this.playing = true;
    this.emit();
    return true;
  }
  stop() {
    this.stopLoop?.();
    this.stopLoop = null;
    if (!this.playing) return;
    this.playing = false;
    this.emit();
  }
  /** Which slot is sounding now (-1 when stopped), for the moving marker. */
  slotNow(): number {
    if (!this.playing) return -1;
    const len = this.seconds;
    if (!(len > 0)) return -1;
    const t = (getDj().ctx.currentTime - this.loopT0) % len;
    return Math.min(this.routine.slots.length - 1, Math.floor((t / len) * this.routine.slots.length));
  }
}

const tidyBpm = (bpm: number) => Math.round(Math.max(40, Math.min(220, bpm)) * 10) / 10;

let inst: AutoScratch | null = null;
export function getAutoScratch() {
  return (inst ??= new AutoScratch());
}
