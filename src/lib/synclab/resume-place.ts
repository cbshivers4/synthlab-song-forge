/**
 * Where you were in the studio: which saved song and which screen. A device-only note, never
 * project data and never a copy of the song. Phones close a page in the background when they
 * need memory (switching to YouTube and back), which starts the app over; this lets the app
 * reopen the saved song on the same screen instead of the project list. Saving stays manual:
 * nothing unsaved is kept here.
 */
const KEY = "synclab.resume-place";

/** Longer than this away and the app opens on the project list as usual. */
export const RESUME_WINDOW_MS = 60 * 60 * 1000;

export interface ResumePlace {
  projectId: string;
  panel: string | null;
  trackId: string | null;
  /** when the page was last seen in front */
  at: number;
}

/** The place to return to, or null when the note is missing, malformed or too old. */
export function resumablePlace(raw: unknown, now: number): ResumePlace | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const projectId = r["projectId"];
  const at = r["at"];
  if (typeof projectId !== "string" || !projectId) return null;
  if (typeof at !== "number" || !Number.isFinite(at)) return null;
  if (now < at || now - at > RESUME_WINDOW_MS) return null;
  const panel = r["panel"];
  const trackId = r["trackId"];
  return {
    projectId,
    panel: typeof panel === "string" && panel ? panel : null,
    trackId: typeof trackId === "string" && trackId ? trackId : null,
    at,
  };
}

export function readResumePlace(now = Date.now()): ResumePlace | null {
  try {
    return resumablePlace(JSON.parse(localStorage.getItem(KEY) ?? "null"), now);
  } catch {
    return null;
  }
}

export function writeResumePlace(place: Omit<ResumePlace, "at">, now = Date.now()) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...place, at: now }));
  } catch {
    /* storage unavailable: the app simply opens on the project list */
  }
}

export function clearResumePlace() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing to clear */
  }
}

/** True while the studio on screen was reopened from the note, so it keeps that screen up. */
let resumed = false;

export function markResumed(value: boolean) {
  resumed = value;
}

export function studioWasResumed() {
  return resumed;
}
