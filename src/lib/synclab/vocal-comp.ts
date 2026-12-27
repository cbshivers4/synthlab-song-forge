import { clipRate, type AudioClip } from "./types";

export const COMP_MAX_SECONDS = 600;
export const COMP_MAX_TAKES = 16;
export const COMP_MIN_SECTION = 0.02;
export interface CompSection {
  start: number;
  end: number;
  takeId: string;
}
export interface CompSource {
  id: string;
  channels: Float32Array[];
  sampleRate: number;
  rate: number;
  reverse: boolean;
  gain: number;
  /** Heard seconds into this take at the target clip's start (negative = starts later). */
  shift: number;
}
export const compSourceSeconds = (source: CompSource) =>
  (source.channels[0]?.length ?? 0) / source.sampleRate / source.rate;
export function compCovers(
  source: CompSource,
  section: Pick<CompSection, "start" | "end">,
): boolean {
  const tolerance = 2 / source.sampleRate / source.rate;
  return (
    section.start + source.shift >= -tolerance &&
    section.end + source.shift <= compSourceSeconds(source) + tolerance
  );
}
export function splitCompSection(sections: CompSection[], at: number): CompSection[] {
  if (!Number.isFinite(at) || sections.length >= 64) return sections;
  const index = sections.findIndex(
    (s) => at - s.start >= COMP_MIN_SECTION && s.end - at >= COMP_MIN_SECTION,
  );
  if (index < 0) return sections;
  return sections.flatMap((s, i) =>
    i === index
      ? [
          { ...s, end: at },
          { ...s, start: at },
        ]
      : [s],
  );
}
export function compClipSignature(clip: AudioClip): string {
  const read = (c: AudioClip): unknown[] => [
    c.id,
    c.url,
    c.start,
    c.offset,
    c.length,
    c.duration,
    c.speed,
    c.pitch,
    c.reverse,
    c.gain,
    c.fadeIn,
    c.fadeOut,
    c.alts?.map(read),
  ];
  return JSON.stringify(read(clip));
}
export function compShift(target: AudioClip, take: AudioClip, stepSeconds: number): number {
  return ((target.start ?? 0) - (take.start ?? target.start ?? 0)) * stepSeconds;
}
/** The rendered WAV has rate/gain baked in; the timeline position and every original remain. */
export function compClipPatch(
  clip: AudioClip,
  url: string,
  duration: number,
  peaks: number[],
  imported: AudioClip[],
): Partial<AudioClip> {
  return {
    name: `${clip.name.replace(/ COMP$/, "")} COMP`,
    url,
    cloudPath: undefined,
    duration,
    offset: 0,
    length: duration,
    speed: 1,
    pitch: 0,
    reverse: false,
    gain: 1,
    peaks,
    peaksSpan: undefined,
    chords: undefined,
    lyrics: undefined,
    alts: [{ ...clip, alts: undefined }, ...(clip.alts ?? []), ...imported],
  };
}

function sample(source: CompSource, channel: number, t: number): number {
  const input = source.channels[channel] ?? source.channels[0];
  if (!input?.length) return 0;
  const heard = t + source.shift;
  if (heard < 0 || heard >= compSourceSeconds(source)) return 0;
  const pos = source.reverse
    ? input.length - 1 - heard * source.rate * source.sampleRate
    : heard * source.rate * source.sampleRate;
  const a = Math.max(0, Math.min(input.length - 1, Math.floor(pos)));
  const frac = Math.max(0, Math.min(1, pos - a));
  return (
    ((input[a] ?? 0) * (1 - frac) + (input[Math.min(a + 1, input.length - 1)] ?? 0) * frac) *
    source.gain
  );
}

/** Sample-accurate, constant-length comp with complementary cosine joins (no coherent +3 dB bump). */
export function renderVocalComp(
  sources: CompSource[],
  sections: CompSection[],
  sampleRate: number,
  duration: number,
  joinSeconds: number,
  progress?: (p: number) => void,
): Float32Array[] {
  if (
    !Number.isFinite(duration) ||
    duration <= 0 ||
    duration > COMP_MAX_SECONDS ||
    !Number.isFinite(sampleRate) ||
    sampleRate < 8000 ||
    sampleRate > 192000
  )
    throw new Error("Comp must be ten minutes or less, with a supported sample rate.");
  if (
    !sections.length ||
    sections.length > 64 ||
    Math.abs(sections[0]?.start ?? 1) > 0.00001 ||
    Math.abs((sections.at(-1)?.end ?? 0) - duration) > 0.00001
  )
    throw new Error("Sections must cover the entire clip.");
  const selected = sections.map((s, i) => {
    const source = sources.find((t) => t.id === s.takeId);
    if (
      !source ||
      !Number.isFinite(source.rate) ||
      source.rate <= 0 ||
      !Number.isFinite(source.gain) ||
      !Number.isFinite(source.shift) ||
      !Number.isFinite(source.sampleRate) ||
      source.sampleRate <= 0 ||
      !Number.isFinite(s.start) ||
      !Number.isFinite(s.end) ||
      s.end <= s.start ||
      (i > 0 && Math.abs(s.start - sections[i - 1]!.end) > 0.00001) ||
      !compCovers(source, s)
    )
      throw new Error("Choose an available take that covers each section.");
    return source;
  });
  const frames = Math.round(duration * sampleRate);
  const channels = Math.max(1, Math.min(2, Math.max(...selected.map((s) => s.channels.length))));
  const output = Array.from({ length: channels }, () => new Float32Array(frames));
  let section = 0;
  const join = Math.max(0.001, Math.min(0.1, Number.isFinite(joinSeconds) ? joinSeconds : 0.01));
  const seams = sections.slice(1).map((s, i) => {
    const before = sections[i]!;
    const a = selected[i]!,
      b = selected[i + 1]!;
    if (a.id === b.id) return { t: s.start, width: -1 };
    const room = Math.min(s.start + b.shift, compSourceSeconds(a) - a.shift - s.start);
    return {
      t: s.start,
      width: Math.max(
        0,
        Math.min(join / 2, (before.end - before.start) / 4, (s.end - s.start) / 4, room),
      ),
    };
  });
  let peak = 0;
  for (let frame = 0; frame < frames; frame++) {
    const t = frame / sampleRate;
    while (section < sections.length - 1 && t >= sections[section]!.end) section++;
    const nearby = [section - 1, section].find((i) => {
      const seam = seams[i];
      return (
        seam && seam.width >= 0 && Math.abs(t - seam.t) <= (seam.width > 0 ? seam.width : 0.001)
      );
    });
    for (let c = 0; c < channels; c++) {
      let value = sample(selected[section]!, c, t);
      if (nearby !== undefined) {
        const seam = seams[nearby]!;
        if (seam.width > 0) {
          const mix =
            0.5 - 0.5 * Math.cos((Math.PI * (t - seam.t + seam.width)) / (2 * seam.width));
          value =
            sample(selected[nearby]!, c, t) * (1 - mix) + sample(selected[nearby + 1]!, c, t) * mix;
        } else value *= Math.min(1, Math.abs(t - seam.t) / 0.001);
      }
      output[c]![frame] = value;
      peak = Math.max(peak, Math.abs(value));
    }
    if (frame % 65536 === 0) progress?.(frame / frames);
  }
  if (peak > 1)
    for (const channel of output) for (let i = 0; i < channel.length; i++) channel[i]! /= peak;
  return output;
}

/** Make a trimmed PCM copy for the worker; never detach an engine-owned audio buffer. */
export function compSource(
  id: string,
  clip: AudioClip,
  buffer: AudioBuffer,
  target: AudioClip,
  stepSeconds: number,
): CompSource {
  const offset = Math.max(0, Math.round((clip.offset ?? 0) * buffer.sampleRate));
  const end = Math.min(
    buffer.length,
    offset + Math.round((clip.length ?? clip.duration - (clip.offset ?? 0)) * buffer.sampleRate),
  );
  return {
    id,
    channels: Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, c) =>
      buffer.getChannelData(c).slice(offset, end),
    ),
    sampleRate: buffer.sampleRate,
    rate: clipRate(clip),
    reverse: clip.reverse ?? false,
    gain: clip.gain ?? 1,
    shift: compShift(target, clip, stepSeconds),
  };
}
