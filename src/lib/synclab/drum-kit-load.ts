/** Loading a factory drum kit onto a drum track: shared by the Drum Machine and the timeline track menu. */
import { DRUM_KIND_LABEL } from "./drum-notes";
import { DRUM_KITS } from "./presets";
import type { DrumKitId, DrumPad } from "./types";
import { factoryKitPad, kitExtraPads } from "./vintage-drums";

export const DRUM_PAD_ORDER: DrumPad["kind"][] = [
  "kick",
  "snare",
  "hat",
  "openhat",
  "clap",
  "rim",
  "tom",
  "perc",
  "ride",
  "crash",
  "fx",
];

/** Base pads keep their ids and patterns; old kit-only pads stay only if they hold hits; the kit's extras are added. */
export function loadedKitPads(
  pads: DrumPad[],
  steps: number,
  id: DrumKitId,
  newId: () => string,
): DrumPad[] {
  const decay = DRUM_KITS.find((k) => k.id === id)?.decay ?? 0.5;
  const source: DrumPad[] = pads.length
    ? pads
    : DRUM_PAD_ORDER.map((kind) => ({
        id: newId(),
        name: DRUM_KIND_LABEL[kind],
        kind,
        volume: 0.8,
        pan: 0,
        pitch: 0,
        decay,
        muted: false,
        solo: false,
        steps: Array(steps).fill(0),
      }));
  const kept = source
    .filter((p) => !p.voice || p.steps.some((v) => v > 0))
    .map((p) => factoryKitPad(p, id, p.voice ? p.decay : decay));
  const extras = kitExtraPads(id, steps, decay, newId).filter(
    (x) => !kept.some((p) => p.voice === x.voice),
  );
  return [...kept, ...extras];
}

/** Independent factory voices for Melody Match; patterns and pad identity stay intact. */
export function matchedKitPads(pads: DrumPad[], kits: Record<string, DrumKitId>): DrumPad[] {
  return pads.map((pad) => {
    const kit = kits[pad.kind] ?? "909";
    const decay = DRUM_KITS.find((k) => k.id === kit)?.decay ?? 0.5;
    const { voice: _voice, ...base } = pad;
    return {
      ...factoryKitPad(base, kit, decay),
      id: pad.id,
      steps: pad.steps,
      muted: pad.muted,
      solo: pad.solo,
    };
  });
}
