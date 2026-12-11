import type { SynthPatch } from "./types";

/**
 * Edit audition: turning a synth control while nothing on that channel is sounding plays a
 * note with the edited sound, so every move is heard without pressing a key first.
 */

/** The audition note is let go this long after the last control move. */
export const AUDITION_TAIL_MS = 900;
/** A long drag plays the note again this often, so attack/decay edits and plucks stay audible. */
export const AUDITION_REFRESH_MS = 1500;
/** Switches and other next-note edits never restart the note faster than this. */
export const AUDITION_MIN_GAP_MS = 250;

export type SoundEdit = "none" | "smooth" | "retrigger";

const RANK: Record<SoundEdit, number> = { none: 0, smooth: 1, retrigger: 2 };
const worse = (a: SoundEdit, b: SoundEdit): SoundEdit => (RANK[b] > RANK[a] ? b : a);

function diff(a: unknown, b: unknown): SoundEdit {
  if (a === b) return "none";
  if (typeof a === "number" && typeof b === "number")
    // A part raised from zero is only built into the next note.
    return a === 0 ? "retrigger" : "smooth";
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return "retrigger";
    let out: SoundEdit = "none";
    for (let i = 0; i < a.length && out !== "retrigger"; i++) out = worse(out, diff(a[i], b[i]));
    return out;
  }
  if (
    a &&
    b &&
    typeof a === "object" &&
    typeof b === "object" &&
    !Array.isArray(a) &&
    !Array.isArray(b)
  ) {
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    let out: SoundEdit = "none";
    for (const key of new Set([...Object.keys(left), ...Object.keys(right)])) {
      out = worse(out, diff(left[key], right[key]));
      if (out === "retrigger") break;
    }
    return out;
  }
  // switches, wave shapes, modes, a section added or removed
  return "retrigger";
}

/**
 * How a sound edit reaches the ear: "smooth" moves are followed by a note that is already
 * sounding, "retrigger" ones (switches, shapes, parts raised from zero, any modular change) need
 * a new note, and "none" changes nothing you can hear (names, Touch Synth loops and settings).
 */
export function soundEditKind(before: SynthPatch, after: SynthPatch): SoundEdit {
  if (before === after || before.touch !== after.touch) return "none";
  if (before.modular !== after.modular) return "retrigger";
  let out: SoundEdit = "none";
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (key === "name" || key === "touch" || key === "modular") continue;
    out = worse(
      out,
      diff(
        (before as unknown as Record<string, unknown>)[key],
        (after as unknown as Record<string, unknown>)[key],
      ),
    );
    if (out === "retrigger") break;
  }
  return out;
}
