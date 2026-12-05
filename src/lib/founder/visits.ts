/**
 * Time spent in the app: the browser reports the seconds it was actually on screen in short
 * beats, and the server adds them to one visit. These helpers are shared by both sides.
 */

/** How often an open, visible app reports its time (short, so a killed app loses little). */
export const BEAT_MS = 30_000;
/** With the app on screen but no touch, key, mouse or playing song for this long, time stops. */
export const IDLE_MS = 5 * 60_000;
/** A page opened again while its last visit is this fresh joins it (second tab, quick reopen). */
export const VISIT_JOIN_MS = 90_000;
/** Visits shorter than this are page loads that never became a visit; averages skip them. */
export const MIN_VISIT_SECONDS = 5;
/** Most seconds one report may add (a beat is a minute; this absorbs late timers, never days). */
export const MAX_BEAT_SECONDS = 120;
/** A visit that ended this recently is picked up again (a page reload is not a new visit). */
export const VISIT_RESUME_MS = 2 * 60_000;
/** A visit that hasn't reported for this long is treated as finished (phone locked, app killed). */
export const VISIT_STALE_MS = 5 * 60_000;
/** The founder is told someone left only after this long, so a reload doesn't count as leaving. */
export const LEFT_CONFIRM_MS = 90_000;

export function clampBeat(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.min(MAX_BEAT_SECONDS, Math.round(seconds));
}

/**
 * Seconds to count for one on-screen stretch: from when it started (or was last reported) until
 * now, but never past the moment the person went idle.
 */
export function countedSeconds(shownSince: number, now: number, lastActivity: number): number {
  const until = Math.min(now, lastActivity + IDLE_MS);
  return Math.max(0, (until - shownSince) / 1000);
}

/**
 * A visit can never hold more time than has passed since it started, however many tabs or
 * windows report into it.
 */
export function capToElapsed(total: number, startedAt: string, now = Date.now()): number {
  const elapsed = Math.max(0, (now - new Date(startedAt).getTime()) / 1000);
  return Math.max(0, Math.min(Math.round(total), Math.ceil(elapsed) + 2));
}

/** An open, still-reporting visit that another tab or a reopened page should join. */
export function joinsVisit(
  latest: { ended_at: string | null; last_seen_at: string } | null,
  now = Date.now(),
): boolean {
  if (!latest || latest.ended_at) return false;
  return now - new Date(latest.last_seen_at).getTime() <= VISIT_JOIN_MS;
}

/** Calendar day of a moment for someone whose clock is `offsetMinutes` behind UTC (JS sign). */
export function localDayKey(at: string | number | Date, offsetMinutes: number): string {
  return new Date(new Date(at).getTime() - offsetMinutes * 60_000).toISOString().slice(0, 10);
}

export interface VisitTimeRow {
  user_id: string;
  active_seconds: number;
  started_at: string;
  last_seen_at: string;
  ended_at: string | null;
}
/** The dashboard's time figures from visit rows (newest first), in the viewer's own day. */
export function summarizeVisits(
  rows: VisitTimeRow[],
  opts: { excludeUserId?: string; tzOffsetMinutes: number; now?: number },
) {
  const now = opts.now ?? Date.now();
  const secondsBy = new Map<string, number>();
  const lastVisit = new Map<string, number>();
  const liveNow = new Set<string>();
  const today = localDayKey(now, opts.tzOffsetMinutes);
  let secondsToday = 0;
  let visits7 = 0;
  let seconds7 = 0;
  for (const v of rows) {
    if (v.user_id === opts.excludeUserId) continue;
    const seconds = capToElapsed(
      v.active_seconds,
      v.started_at,
      new Date(v.last_seen_at).getTime(),
    );
    if (isVisitLive(v, now)) liveNow.add(v.user_id);
    secondsBy.set(v.user_id, (secondsBy.get(v.user_id) ?? 0) + seconds);
    if (localDayKey(v.started_at, opts.tzOffsetMinutes) === today) secondsToday += seconds;
    if (seconds < MIN_VISIT_SECONDS) continue;
    if (!lastVisit.has(v.user_id)) lastVisit.set(v.user_id, seconds);
    if (now - new Date(v.started_at).getTime() < 7 * 86_400_000) {
      visits7++;
      seconds7 += seconds;
    }
  }
  return {
    secondsBy,
    lastVisit,
    liveNow,
    secondsToday,
    averageVisit7d: visits7 ? Math.round(seconds7 / visits7) : 0,
  };
}

/** Whether a new page load should continue the account's latest visit instead of starting one. */
export function resumesVisit(
  latest: { ended_at: string | null; last_seen_at: string } | null,
  now = Date.now(),
): boolean {
  if (!latest?.ended_at) return false;
  return now - new Date(latest.ended_at).getTime() <= VISIT_RESUME_MS;
}

/** "45 sec", "12 min", "1 h 05 min" */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} sec`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${String(m % 60).padStart(2, "0")} min`;
}

/** Still in the app: has reported recently and hasn't left. */
export function isVisitLive(
  v: { ended_at: string | null; last_seen_at: string },
  now = Date.now(),
): boolean {
  return !v.ended_at && now - new Date(v.last_seen_at).getTime() < VISIT_STALE_MS;
}
