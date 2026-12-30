import { useLayoutEffect, useSyncExternalStore } from "react";
import type { Track } from "./types";
import { trimDb, trimGain } from "./trim-gain";

/**
 * Where a hardware fader or knob is right now, shown before the studio redraws.
 * A controller move is heard at once, but redrawing the whole studio for every message would
 * starve the song, so that redraw waits until the hand rests. These values let just the one
 * on-screen fader or knob follow the hand in the meantime. Keys: a track id, `bus:<id>` or
 * `master`. Cleared as soon as the saved state holds the same values.
 */
export type LiveMixParam = string;
const values = new Map<string, number>();
const listeners = new Map<string, Set<() => void>>();
const keyOf = (id: string, param: LiveMixParam) => `${id}|${param}`;
const tell = (key: string) => {
  const set = listeners.get(key);
  if (set) for (const listener of [...set]) listener();
};

export function showLiveMix(id: string, param: LiveMixParam, value: number) {
  const key = keyOf(id, param);
  if (values.get(key) === value) return;
  values.set(key, value);
  tell(key);
}

export function liveMixValue(id: string, param: LiveMixParam): number | undefined {
  return values.get(keyOf(id, param));
}

/** Clear only values already painted, never before the React commit lands. */
export function acknowledgeLiveMix(id: string, param: string, saved: number) {
  const key = keyOf(id, param);
  if (values.get(key) !== saved) return;
  values.delete(key);
  tell(key);
}

/** Acknowledges hidden controls too; a later edit must never reveal an old MIDI position. */
export function acknowledgeLiveTracks(tracks: readonly Track[]) {
  for (const key of [...values.keys()]) {
    const [id, param] = key.split("|");
    const track = tracks.find((t) => t.id === id);
    if (!track || !param) continue;
    const path = param.split(":");
    let source: unknown = track;
    if (path[0] === "synth") {
      source = track.patch;
      path.shift();
    } else if (path[0] === "sampler") {
      source = track.sampler;
      path.shift();
    } else if (path[0] === "drum") {
      source = track.pads?.find((p) => p.id === path[1]);
      path.splice(0, 2);
    } else if (path[0] === "plugin") {
      source = track.plugins
        ?.find((p) => p.id === path[1])
        ?.params.find((p) => p.id === path[2])?.value;
      path.splice(0);
    }
    for (const field of path) {
      const name =
        field === "osc"
          ? "oscillators"
          : field === "lfo"
            ? "lfos"
            : field === "macro"
              ? "macros"
              : field;
      source =
        source && typeof source === "object"
          ? (source as Record<string, unknown>)[name]
          : undefined;
    }
    if (typeof source === "number") acknowledgeLiveMix(track.id, param, source);
  }
}

/** A moving controller takes display priority over read automation until its edit commits. */
export function shownFaderValue(id: string, manual: number, motor: number | undefined) {
  return liveMixValue(id, "volume") ?? motor ?? manual;
}

export function clearLiveMix() {
  if (!values.size) return;
  const keys = [...values.keys()];
  values.clear();
  keys.forEach(tell);
}

type MixRow = { id: string; volume: number; pan: number; gain?: number | undefined };

/** Publish numeric sound controls only on branches changed by a controller message. */
export function showLiveSoundChanges(id: string, before: unknown, next: unknown, prefix: string) {
  if (before === next) return;
  if (typeof next === "number") {
    showLiveMix(id, prefix, next);
    return;
  }
  if (!next || typeof next !== "object") return;
  const old = (before ?? {}) as Record<string, unknown>;
  for (const [field, value] of Object.entries(next)) {
    const name =
      field === "oscillators"
        ? "osc"
        : field === "lfos"
          ? "lfo"
          : field === "macros"
            ? "macro"
            : field;
    showLiveSoundChanges(id, old[field], value, `${prefix}:${name}`);
  }
}
/** Publish every level, pan or input gain that differs between two versions of the channels. */
export function showLiveMixChanges(before: readonly MixRow[], next: readonly MixRow[]) {
  const old = new Map(before.map((t) => [t.id, t]));
  for (const t of next) {
    const was = old.get(t.id);
    if (!was || was === t) continue;
    if (was.volume !== t.volume) showLiveMix(t.id, "volume", t.volume);
    if (was.pan !== t.pan) showLiveMix(t.id, "pan", t.pan);
    if (was.gain !== t.gain && t.gain !== undefined) showLiveMix(t.id, "gain", t.gain);
  }
}

/** Knob values are displayed in dB, while the channel's `gain` live value stays linear. */
export function liveKnobSavedValue(param: LiveMixParam, shown: number): number {
  return param === "gain" ? trimGain(shown) : shown;
}

export function liveKnobShownValue(param: LiveMixParam, value: number): number {
  return param === "gain" ? trimDb(value) : value;
}

/** The control's position: the hardware's while a move is waiting to be drawn, else the saved one. */
export function useLiveMix(id: string, param: LiveMixParam, saved: number): number {
  const key = keyOf(id, param);
  const live = useSyncExternalStore(
    (listener) => {
      let set = listeners.get(key);
      if (!set) listeners.set(key, (set = new Set()));
      set.add(listener);
      return () => {
        set.delete(listener);
        if (!set.size) listeners.delete(key);
      };
    },
    () => values.get(key),
    () => undefined,
  );
  useLayoutEffect(() => {
    acknowledgeLiveMix(id, param, saved);
  }, [id, param, saved]);
  return live ?? saved;
}

/** A MIDI-learned knob follows hardware in its own units, including dB input trim. */
export function useLiveKnob(id: string, param: LiveMixParam, shown: number): number {
  const value = useLiveMix(id, param, liveKnobSavedValue(param, shown));
  return liveKnobShownValue(param, value);
}
