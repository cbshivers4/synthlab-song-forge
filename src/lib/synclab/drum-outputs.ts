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

/** Mixer-only output channels belonging to this machine. */
export function drumOutputChildren(tracks: Track[], id: string): Track[] {
  return tracks.filter((t) => t.drumOutput?.parentId === id);
}

/**
 * Which machine a split track came from. Songs split before the link was saved carry no
 * `drumSplit`, so recognise them by shape: a one-sound drum track named "<machine> · <sound>"
 * whose sound belongs to that machine.
 */
export function splitLink(
  t: Track,
  tracks: Track[],
): { parentId: string; padId: string } | undefined {
  if (t.drumSplit) return t.drumSplit;
  if (t.kind !== "drum" || t.drumOutput || t.drumOutputs) return undefined;
  const own = outputPads(t);
  const pad = own[0];
  if (own.length !== 1 || !pad) return undefined;
  const name = t.name.toLowerCase();
  const parent = tracks.find((row) => {
    if (row.id === t.id || row.kind !== "drum" || row.drumSplit) return false;
    if (!name.startsWith(`${row.name.toLowerCase()} · `)) return false;
    const pads = outputPads(row);
    return pads.length > 1 && pads.some((p) => p.id === pad.id);
  });
  return parent ? { parentId: parent.id, padId: pad.id } : undefined;
}

function orphanKey(t: Track, tracks: Track[]): string | undefined {
  if (t.kind !== "drum" || t.drumOutput || t.drumOutputs) return undefined;
  if (outputPads(t).length !== 1) return undefined;
  if (t.drumSplit) {
    const parentId = t.drumSplit.parentId;
    return tracks.some((row) => row.id === parentId) ? undefined : `id:${parentId}`;
  }
  if (splitLink(t, tracks)) return undefined;
  const cut = t.name.lastIndexOf(" · ");
  return cut > 0 ? `name:${t.name.slice(0, cut).toLowerCase()}` : undefined;
}

/**
 * Split tracks whose machine no longer exists (it was deleted after splitting): the sibling
 * one-sound tracks that came from the same machine, each carrying a different sound. Empty unless
 * at least two remain, because one sound alone is already a single machine.
 */
export function orphanSplitGroup(t: Track, tracks: Track[]): Track[] {
  const key = orphanKey(t, tracks);
  if (!key) return [];
  const seen = new Set<string>();
  const group = tracks.filter((row) => {
    if (orphanKey(row, tracks) !== key) return false;
    const padId = outputPads(row)[0]?.id;
    if (!padId || seen.has(padId)) return false;
    seen.add(padId);
    return true;
  });
  return group.length > 1 && group.some((row) => row.id === t.id) ? group : [];
}

/** The machine name a split track carries in front of its sound name. */
export function splitMachineName(t: Track): string {
  const cut = t.name.lastIndexOf(" · ");
  return cut > 0 ? t.name.slice(0, cut) : "Drum Machine";
}

/**
 * Put split tracks back into one machine when the original machine is gone: the first split
 * track's channel settings carry the machine, and every sound keeps its hits in each bank.
 * Split tracks holding a recording stay their own tracks.
 */
export function rebuildDrumMachine(
  tracks: Track[],
  id: string,
  uid: () => string,
): { tracks: Track[]; machineId: string } | undefined {
  const start = tracks.find((t) => t.id === id);
  const group = start ? orphanSplitGroup(start, tracks) : [];
  const fold = group.filter((t) => !t.clips?.length && !t.printedAudio);
  const first = fold[0];
  if (!first || fold.length < 2) return undefined;
  const machineId = uid();
  const bankCount = Math.max(0, ...fold.map((t) => t.drumPatterns?.length ?? 0));
  const seqBanks = Math.max(0, ...fold.map((t) => t.drumSequences?.length ?? 0));
  const machine: Track = {
    ...structuredClone(first),
    id: machineId,
    name: splitMachineName(first),
    muted: false,
    solo: false,
    armed: false,
    drumSplit: undefined,
    pads: fold.flatMap((t) => t.pads ?? []),
    ...(bankCount
      ? {
          drumPatterns: Array.from({ length: bankCount }, (_, i) =>
            fold.flatMap((t) => t.drumPatterns?.[i] ?? []),
          ),
        }
      : {}),
    ...(seqBanks
      ? {
          drumSequences: Array.from({ length: seqBanks }, (_, i) => {
            const slots = Math.max(0, ...fold.map((t) => t.drumSequences?.[i]?.length ?? 0));
            return Array.from({ length: slots }, (_, slot) => {
              const parts = fold.map((t) => t.drumSequences?.[i]?.[slot]).filter((seq) => !!seq);
              const base = parts[0];
              return base
                ? { ...base, hits: Object.assign({}, ...parts.map((seq) => seq.hits)) }
                : undefined;
            });
          }),
        }
      : {}),
  };
  const folded = new Set(fold.map((t) => t.id));
  const grouped = new Set(group.map((t) => t.id));
  const result: Track[] = [];
  for (const t of tracks) {
    if (t.id === first.id) result.push(machine);
    if (folded.has(t.id)) continue;
    result.push(grouped.has(t.id) ? { ...t, drumSplit: undefined } : t);
  }
  return { tracks: result, machineId };
}

/** Timeline tracks produced by splitting this machine. */
export function drumSplitChildren(tracks: Track[], id: string): Track[] {
  return tracks.filter((t) => splitLink(t, tracks)?.parentId === id);
}

/**
 * The machine that Back to one machine acts on from this track: the machine itself when it has
 * sound channels or split tracks, or the machine a sound channel or split track belongs to.
 */
export function drumMachineFor(t: Track, tracks: Track[]): string | undefined {
  const parentId = t.drumOutput?.parentId ?? splitLink(t, tracks)?.parentId;
  if (parentId && tracks.some((row) => row.id === parentId)) return parentId;
  if (t.kind !== "drum") return undefined;
  // The machine was deleted: the split track itself is the handle for rebuilding it.
  if (orphanSplitGroup(t, tracks).length) return t.id;
  if (parentId) return undefined;
  return drumOutputChildren(tracks, t.id).length || drumSplitChildren(tracks, t.id).length
    ? t.id
    : undefined;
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

/** Split chosen sounds (or all by default); unsplit sounds stay in the machine, without doubled hits. */
export function splitDrumTracks(
  tracks: Track[], id: string, uid: () => string, padIds?: string[],
): Track[] {
  const source = tracks.find((t) => t.id === id);
  if (!source || source.kind !== "drum" || source.printedAudio || source.clips?.length)
    return tracks;
  const alreadySplit = new Set(drumSplitChildren(tracks, id).map((t) => splitLink(t, tracks)?.padId));
  const chosen = padIds ? new Set(padIds) : undefined;
  const pads = outputPads(source).filter((p) => !alreadySplit.has(p.id) && (!chosen || chosen.has(p.id)));
  if (!pads.length) return tracks;
  const moved = new Set(pads.map((p) => p.id));
  const allSplit = outputPads(source).every((p) => moved.has(p.id) || alreadySplit.has(p.id));
  const split = pads.map((pad): Track => {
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
      drumSplit: { parentId: source.id, padId: pad.id },
      clips: [],
      activeClipId: undefined,
      recording: false,
      printedAudio: false,
    };
  });
  const result = tracks
    .filter((t) => t.drumOutput?.parentId !== id || !moved.has(t.drumOutput.padId))
    .map((t) =>
      t.id === id
        ? {
            ...t,
            muted: allSplit ? true : source.muted,
            ...(allSplit ? { solo: false, muteEvents: undefined, soloEvents: undefined } : {}),
            // Selected sounds now play on their own tracks, not a second time here.
            ...(chosen ? {
              pads: source.pads?.map((p) => moved.has(p.id) ? { ...p, muted: true } : p),
              drumPatterns: source.drumPatterns?.map((bank) => bank.map((p) => moved.has(p.id) ? { ...p, muted: true } : p)),
            } : {}),
            drumOutputs: source.drumOutputs ? Object.fromEntries(
              Object.entries(source.drumOutputs).filter(([padId]) => !moved.has(padId)),
            ) : undefined,
          }
        : t,
    );
  result.splice(result.findIndex((t) => t.id === id) + 1, 0, ...split);
  return result;
}

/** Fold one split track's own sound back into the machine, leaving every other sound alone. */
function foldPadBack(machine: Track, child: Track, padId: string): Track {
  const next: Track = { ...machine };
  const pad = child.pads?.find((p) => p.id === padId);
  if (pad && next.pads?.some((p) => p.id === padId)) {
    next.pads = next.pads.map((p) => (p.id === padId ? pad : p));
  }
  const banks = child.drumPatterns;
  const target = next.drumPatterns;
  if (target && banks) {
    next.drumPatterns = target.map((bank, i) => {
      const src = banks[i]?.find((p) => p.id === padId);
      return src && bank.some((p) => p.id === padId)
        ? bank.map((p) => (p.id === padId ? src : p))
        : bank;
    });
  }
  const seqBanks = child.drumSequences;
  const seqTarget = next.drumSequences;
  if (seqTarget && seqBanks) {
    next.drumSequences = seqTarget.map((bank, i) => {
      const srcBank = seqBanks[i];
      if (!srcBank) return bank;
      return bank.map((seq, slot) => {
        const hits = srcBank[slot]?.hits[padId];
        return seq && hits ? { ...seq, hits: { ...seq.hits, [padId]: hits } } : seq;
      });
    });
  }
  return next;
}

/**
 * Return every sound to one machine: drop mixer-only outputs, fold split tracks back in with the
 * hits edited on them, and unmute the machine. Recordings made on a split track stay their own track.
 */
export function mergeDrumChannels(tracks: Track[], id: string): Track[] {
  const source = tracks.find((t) => t.id === id);
  if (!source || source.kind !== "drum") return tracks;
  const outputs = drumOutputChildren(tracks, id).map((t) => t.id);
  const split = drumSplitChildren(tracks, id);
  if (!outputs.length && !split.length && !source.drumOutputs) return tracks;

  let merged: Track = { ...source, drumOutputs: undefined, muted: false, solo: false };
  const kept: Track[] = [];
  for (const child of split) {
    const padId = splitLink(child, tracks)?.padId;
    if (!padId) continue;
    if (child.clips?.length || child.printedAudio) {
      kept.push({ ...child, drumSplit: undefined });
      continue;
    }
    merged = foldPadBack(merged, child, padId);
  }

  const keptIds = new Set(kept.map((k) => k.id));
  const removed = new Set([
    ...outputs,
    ...split.filter((c) => !keptIds.has(c.id)).map((c) => c.id),
  ]);
  const result: Track[] = [];
  for (const t of tracks) {
    if (t.id === id) {
      result.push(merged, ...kept);
      continue;
    }
    if (removed.has(t.id) || keptIds.has(t.id)) continue;
    result.push(t.drumSplit?.parentId === id ? { ...t, drumSplit: undefined } : t);
  }
  return result;
}
