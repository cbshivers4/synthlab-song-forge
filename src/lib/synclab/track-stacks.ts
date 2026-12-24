import type { Track, TrackFolder } from "./types";
import { FADER_MAX_GAIN } from "./fader-taper";
import { DB_FLOOR, dbToGain, gainToDb, linkStep } from "./vca-link";

/** Layout and menus must not redraw when just a stack's moving number changes. */
export function sameStackFolders(a: TrackFolder[], b: TrackFolder[]) {
  return (
    a === b ||
    (a.length === b.length &&
      a.every((f, i) => {
        const other = b[i];
        return (
          other &&
          f.id === other.id &&
          f.name === other.name &&
          f.color === other.color &&
          f.collapsed === other.collapsed
        );
      }))
  );
}

/** A delayed fader redraw must never undo a newer collapse/rename or recreate an ungrouped stack. */
export function commitStackFader(folders: TrackFolder[], next: TrackFolder) {
  return folders.map((folder) =>
    folder.id === next.id
      ? {
          ...folder,
          volume: next.volume ?? 1,
          faderLinks: next.faderLinks ?? {},
        }
      : folder,
  );
}

/** Stable grouping at the first member; ungrouped channels keep their relative order. */
export function stackTrackOrder(tracks: Track[]): Track[] {
  const seen = new Set<string>();
  return tracks.flatMap((track) => {
    if (!track.folderId) return [track];
    if (seen.has(track.folderId)) return [];
    seen.add(track.folderId);
    return tracks.filter((t) => t.folderId === track.folderId);
  });
}

export function visibleStackTracks(tracks: Track[], folders: TrackFolder[]): Track[] {
  const hidden = new Set(folders.filter((f) => f.collapsed).map((f) => f.id));
  return stackTrackOrder(tracks).filter((t) => !t.folderId || !hidden.has(t.folderId));
}

/** Move the existing channel faders in dB; never overwrite their bus, VCA or inserts. */
export function moveStackFader(tracks: Track[], folder: TrackFolder, value: number) {
  const volume = Number.isFinite(value)
    ? Math.min(FADER_MAX_GAIN, Math.max(0, value))
    : (folder.volume ?? 1);
  const delta = gainToDb(volume) - gainToDb(folder.volume ?? 1);
  const faderLinks = { ...folder.faderLinks };
  const next = tracks.map((track) => {
    if (track.folderId !== folder.id || delta === 0) return track;
    const previous = faderLinks[track.id];
    const silent =
      track.volume === 0 && (!previous || previous.silent || previous.applied > DB_FLOOR);
    if (silent) {
      faderLinks[track.id] = { virtual: DB_FLOOR, applied: DB_FLOOR, silent: true };
      return track;
    }
    const linked = linkStep(
      gainToDb(track.volume),
      delta,
      DB_FLOOR,
      gainToDb(FADER_MAX_GAIN),
      previous,
    );
    faderLinks[track.id] = linked.memory;
    return { ...track, volume: Math.min(FADER_MAX_GAIN, dbToGain(linked.value)) };
  });
  const members = new Set(tracks.filter((t) => t.folderId === folder.id).map((t) => t.id));
  for (const id of Object.keys(faderLinks)) if (!members.has(id)) delete faderLinks[id];
  return { tracks: next, folder: { ...folder, volume, faderLinks } };
}
