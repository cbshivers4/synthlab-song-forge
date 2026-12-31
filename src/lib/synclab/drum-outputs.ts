import type { DrumPad, Track } from "./types";

/** Include inactive banks so recalling a sound never loses its assigned mixer output. */
export function outputPads(t: Track): DrumPad[] {
  const pads = new Map<string, DrumPad>();
  for (const p of t.pads ?? []) pads.set(p.id, p);
  for (const bank of t.drumPatterns ?? [])
    for (const p of bank) if (!pads.has(p.id)) pads.set(p.id, p);
  return [...pads.values()];
}

export function drumDestination(t: Track, padId: string, tracks: Track[]): string {
  const id = t.drumOutputs?.[padId];
  const output = id ? tracks.find((row) => row.id === id) : undefined;
  return output?.drumOutput?.parentId === t.id ? output.id : t.id;
}

/** Soloing a sound opens its group, not the other sounds; group solo opens every sound. */
export function trackIsAudible(t: Track, tracks: Track[]): boolean {
  if (t.muted || t.deviceBypassed || t.frozen) return false;
  const parent = t.drumOutput ? tracks.find((row) => row.id === t.drumOutput?.parentId) : undefined;
  if (parent && (parent.muted || parent.deviceBypassed || parent.frozen)) return false;
  if (!tracks.some((row) => row.solo)) return true;
  return (
    t.solo || !!parent?.solo || tracks.some((row) => row.solo && row.drumOutput?.parentId === t.id)
  );
}

export function separateDrumOutputs(tracks: Track[], id: string, uid: () => string): Track[] {
  const source = tracks.find((t) => t.id === id);
  if (!source || source.kind !== "drum") return tracks;
  const outputs = { ...source.drumOutputs };
  const added: Track[] = [];
  for (const pad of outputPads(source)) {
    if (drumDestination(source, pad.id, tracks) !== source.id) continue;
    const outputId = uid();
    outputs[pad.id] = outputId;
    added.push({
      id: outputId,
      name: `${source.name} · ${pad.name}`,
      kind: "audio",
      color: source.color,
      volume: 1,
      gain: 1,
      pan: 0,
      muted: false,
      solo: false,
      armed: false,
      frozen: false,
      hidden: false,
      input: "Internal",
      bus: source.bus,
      steps: source.steps,
      clips: [],
      plugins: [],
      drumOutput: { parentId: source.id, padId: pad.id },
    });
  }
  const result: Track[] = [];
  for (const t of tracks) {
    result.push(t.id === id ? { ...t, drumOutputs: outputs } : t);
    if (t.id === id) result.push(...added);
  }
  return result;
}

/** Removing an output falls back to the machine; removing the machine removes its empty outputs. */
export function removeDrumChannel(tracks: Track[], id: string): Track[] {
  const removed = new Set(
    tracks.filter((t) => t.id === id || t.drumOutput?.parentId === id).map((t) => t.id),
  );
  return tracks
    .filter((t) => !removed.has(t.id))
    .map((t) => {
      if (!t.drumOutputs || !Object.values(t.drumOutputs).some((v) => removed.has(v))) return t;
      return {
        ...t,
        drumOutputs: Object.fromEntries(
          Object.entries(t.drumOutputs).filter(([, v]) => !removed.has(v)),
        ),
      };
    });
}

/** Retain the original as a muted backup. New tracks contain exactly one pad across all banks. */
export function splitDrumTracks(tracks: Track[], id: string, uid: () => string): Track[] {
  const source = tracks.find((t) => t.id === id);
  if (!source || source.kind !== "drum" || source.printedAudio || source.clips?.length)
    return tracks;
  const split = outputPads(source).map((pad): Track => {
    const existing = tracks.find(
      (t) => t.id === source.drumOutputs?.[pad.id] && t.drumOutput?.parentId === id,
    );
    const clone = structuredClone(source);
    return {
      ...clone,
      id: existing?.id ?? uid(),
      name: `${source.name} · ${pad.name}`,
      armed: false,
      solo: false,
      muted: existing?.muted ?? false,
      volume: (existing?.drumOutput?.direct ? 1 : source.volume) * (existing?.volume ?? 1),
      gain: (existing?.drumOutput?.direct ? 1 : (source.gain ?? 1)) * (existing?.gain ?? 1),
      pan: Math.max(
        -1,
        Math.min(1, (existing?.drumOutput?.direct ? 0 : source.pan) + (existing?.pan ?? 0)),
      ),
      bus: existing?.drumOutput?.direct ? existing.bus : source.bus,
      pads: (clone.pads ?? []).filter((p) => p.id === pad.id),
      drumPatterns: clone.drumPatterns?.map((bank) => bank.filter((p) => p.id === pad.id)),
      ...(clone.drumSequences
        ? {
            drumSequences: clone.drumSequences.map((bank) =>
              bank.map((seq) =>
                seq
                  ? {
                      ...seq,
                      hits: Object.fromEntries(
                        Object.entries(seq.hits).filter(([key]) => key === pad.id),
                      ),
                    }
                  : undefined,
              ),
            ),
          }
        : {}),
      plugins: [
        ...structuredClone(existing?.plugins ?? []),
        ...(existing?.drumOutput?.direct ? [] : (clone.plugins ?? [])),
      ].map((p) => ({ ...p, id: uid() })),
      automation: clone.automation?.map((lane) => ({ ...lane, id: uid() })),
      drumOutputs: undefined,
      drumOutput: undefined,
      clips: [],
      activeClipId: undefined,
      recording: false,
      printedAudio: false,
    };
  });
  const result = tracks
    .filter((t) => t.drumOutput?.parentId !== id)
    .map((t) =>
      t.id === id
        ? {
            ...t,
            muted: true,
            solo: false,
            muteEvents: undefined,
            soloEvents: undefined,
            drumOutputs: undefined,
          }
        : t,
    );
  result.splice(result.findIndex((t) => t.id === id) + 1, 0, ...split);
  return result;
}
