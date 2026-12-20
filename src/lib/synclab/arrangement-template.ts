import type { SongSection, Track, Transport } from "./types";
import { trackRole } from "./song-arranger";

export const ARRANGEMENT_TEMPLATE_SCOPE = "song-arranger";
export interface ArrangementTemplate {
  version: 1;
  bar: number;
  bars: number;
  fadeInBars: number;
  fadeOutBars: number;
  tracks: Pick<Track, "id" | "name" | "kind" | "instrument" | "padSampler">[];
  sections: SongSection[];
}

export function captureArrangement(
  tracks: readonly Track[],
  sections: readonly SongSection[],
  transport: Transport,
  bar: number,
): ArrangementTemplate {
  return {
    version: 1,
    bar,
    bars: transport.bars,
    fadeInBars: transport.fadeInBars ?? 0,
    fadeOutBars: transport.fadeOutBars ?? 0,
    tracks: tracks.map(({ id, name, kind, instrument, padSampler }) => ({
      id,
      name,
      kind,
      instrument,
      padSampler,
    })),
    sections: structuredClone([...sections]),
  };
}

/** Stable IDs first, then names, then the same musical role in timeline order. */
export function restoreArrangement(
  template: ArrangementTemplate,
  tracks: readonly Track[],
  bar: number,
  newId: () => string,
) {
  const mapping = new Map<string, string>();
  const available = new Set(tracks.map((t) => t.id));
  for (const match of [
    (t: Track, source: ArrangementTemplate["tracks"][number]) => t.id === source.id,
    (t: Track, source: ArrangementTemplate["tracks"][number]) =>
      t.kind === source.kind && t.name.toLowerCase() === source.name.toLowerCase(),
    (t: Track, source: ArrangementTemplate["tracks"][number]) => trackRole(t) === trackRole(source),
  ]) {
    for (const source of template.tracks) {
      if (mapping.has(source.id)) continue;
      const target = tracks.find((t) => available.has(t.id) && match(t, source));
      if (target) {
        mapping.set(source.id, target.id);
        available.delete(target.id);
      }
    }
  }
  const scale = bar / template.bar;
  const sections = template.sections.map((p) => ({
    ...p,
    id: newId(),
    start: Math.round(p.start * scale),
    length: Math.max(bar, Math.round(p.length * scale)),
    off: (p.off ?? []).flatMap((id) => {
      const target = mapping.get(id);
      return target ? [target] : [];
    }),
  }));
  const bars = Math.min(
    512,
    Math.max(template.bars, ...sections.map((p) => Math.ceil((p.start + p.length) / bar))),
  );
  return {
    sections,
    bars,
    // Applying a whole-song layout must not retain a previous short preview loop.
    loop: false as const,
    loopStart: 0,
    loopEnd: bars * bar,
    fadeInBars: template.fadeInBars,
    fadeOutBars: template.fadeOutBars,
    missing: template.tracks.filter((t) => !mapping.has(t.id)).map((t) => t.name),
  };
}

/** What a saved template holds, for the list: how many parts and how long the whole song is. */
export function arrangementSummary(template: ArrangementTemplate) {
  const end = Math.max(0, ...template.sections.map((p) => p.start + p.length));
  const bars = Math.max(template.bars, Math.ceil(end / Math.max(1, template.bar)));
  return {
    parts: template.sections.length,
    bars,
    names: template.sections
      .slice()
      .sort((a, b) => a.start - b.start)
      .map((p) => `${p.name} ${Math.max(1, Math.round(p.length / Math.max(1, template.bar)))}`),
  };
}
