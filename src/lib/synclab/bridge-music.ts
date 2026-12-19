import {
  BASS_STYLES,
  BASS_TEMPLATES,
  generateBass,
  riffBass,
  cleanBassPatch,
  type BassStyle,
} from "./bass-gen";
import { applyPreset } from "./presets";
import { trackRole } from "./song-arranger";
import type { GeneratedPattern } from "./generated-pattern";
import type { MidiNote, SongSection, Track } from "./types";

export const BRIDGE_MUSIC_STYLES = BASS_STYLES.filter((s) =>
  ["detroit", "electro", "ghettotech", "funk", "house", "trance", "808", "walking"].includes(s.id),
);
export type BridgeMusicKind = "bass" | "melody";

/** Read actual note positions, never loop a recorded take back to the beginning. */
export function bridgeRoots(
  source: Track | undefined,
  part: SongSection,
  bar: number,
  fallback: number,
): number[] {
  const roots: number[] = [];
  let previous = source?.notes?.slice().sort((a, b) => a.step - b.step)[0]?.pitch ?? fallback;
  for (let at = part.start; at < part.start + part.length; at += bar) {
    const pitches: number[] = [];
    for (const n of source?.notes ?? []) {
      const period = Math.max(1, source?.steps ?? bar);
      const start =
        n.recordedEnd != null ? n.step : n.step + Math.floor((at - n.step) / period) * period;
      const next = n.recordedEnd != null ? start : start + period;
      if (start < at + bar && start + n.length > at) pitches.push(n.pitch);
      else if (next >= at && next < at + bar) pitches.push(n.pitch);
    }
    if (pitches.length) previous = Math.min(...pitches);
    roots.push(((previous % 12) + 12) % 12);
  }
  return roots;
}

/** Original style riffs use the chosen recording's roots and the current song's meter. */
export function makeBridgeMusic(
  source: Track | undefined,
  part: SongSection,
  bar: number,
  style: BassStyle,
  kind: BridgeMusicKind,
  choice: number,
  fallback: number,
): GeneratedPattern {
  const roots = bridgeRoots(source, part, bar, fallback);
  const template = BASS_TEMPLATES.find((t) => t.style === style);
  const base = template
    ? riffBass(roots, template.riff, bar, kind === "bass" ? 2 : 4)
    : generateBass(roots, style, bar, kind === "bass" ? 2 : 4);
  const notes = base
    .flatMap((n, i) => {
      const step =
        choice === 1 ? Math.floor(n.step / bar) * bar + (((n.step % bar) + 2) % bar) : n.step;
      const pitch =
        n.pitch + (choice === 1 && i % 3 === 1 ? 7 : choice === 2 && i % 2 === 1 ? 12 : 0);
      const length = Math.min(n.length, part.length - step, bar - (step % bar));
      if (step >= part.length || length <= 0) return [];
      const note = { step, length, pitch: Math.min(127, pitch), velocity: n.velocity * 0.8 };
      if (kind === "melody" && choice === 1)
        return [note, { ...note, pitch: Math.min(127, pitch + 7) }];
      return [note];
    })
    .sort((a, b) => a.step - b.step);
  const instrument =
    kind === "bass"
      ? (template?.sound ?? "Round Bass")
      : choice === 1
        ? "Init Saw"
        : "Cybotron Lead";
  const raw = applyPreset(instrument);
  const patch =
    kind === "bass"
      ? cleanBassPatch(raw, true)
      : {
          ...raw,
          arp: { ...raw.arp, on: false },
          amp: { ...raw.amp, attack: 0.01, decay: 0.2, sustain: 0.4, release: 0.12 },
        };
  return { notes, steps: part.length, instrument, patch };
}

/** Absolute notes end exactly at the bridge boundary; no pattern repeats outside it. */
export function bridgeMusicNotes(
  pattern: GeneratedPattern,
  part: SongSection,
  kind: BridgeMusicKind,
): MidiNote[] {
  return (pattern.notes ?? []).map((n, i) => ({
    ...n,
    id: `bridge:${part.id}:${kind}:${i}`,
    step: part.start + n.step,
    length: Math.min(n.length, part.length - n.step),
    recordedEnd: part.start + part.length,
  }));
}

/** Select the new bass only in this part, leaving drums/music and other parts alone. */
export function bridgeMusicOff(
  tracks: readonly Track[],
  part: SongSection,
  kind: BridgeMusicKind,
  id: string,
): string[] {
  const off = (part.off ?? []).filter((t) => t !== id);
  return kind === "bass"
    ? [
        ...new Set([
          ...off,
          ...tracks.filter((t) => t.id !== id && trackRole(t) === "bass").map((t) => t.id),
        ]),
      ]
    : off;
}
