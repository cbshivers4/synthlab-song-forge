import type { Track } from "./types";
import { FADER_MAX_GAIN } from "./fader-taper";

export const MIX_ROLES = ["Keep", "Kick", "Bass", "Drums", "Vocal", "Lead", "Pad", "FX"] as const;
export type MixRole = (typeof MIX_ROLES)[number];
export const MIX_FOCUSES = ["Balanced", "Beat & bass", "Vocal", "Melody"] as const;
export type MixFocus = (typeof MIX_FOCUSES)[number];
export type BalanceMove = { id: string; before: number; after: number; reason: string };
const db = (value: number) => 20 * Math.log10(Math.max(value, 0.000001));
const gain = (value: number) => 10 ** (value / 20);

export function mixProtected(track: Track, soloed: boolean): string | null {
  if (track.muted || (soloed && !track.solo)) return "Muted / outside solo";
  if (track.deviceBypassed) return "Device bypassed";
  if (track.volume <= 0) return "Fader is silent";
  if (
    track.automation?.some(
      (lane) => lane.param === "volume" && (lane.mode !== "off" || lane.locked),
    )
  )
    return "Volume automation — kept";
  return null;
}

/** Relevant mix controls only: playhead/meter movement must not invalidate a suggestion. */
export function mixSignature(tracks: Track[]): string {
  return JSON.stringify(
    tracks.map((t) => [
      t.id,
      t.volume,
      t.gain,
      t.pan,
      t.muted,
      t.solo,
      t.deviceBypassed,
      t.bus,
      t.vca,
      t.sends,
      t.plugins,
      t.automation,
    ]),
  );
}

/** Measured post-fader peaks, not an AI/listening claim. No effects, pans or routing edits. */
export function suggestBalance(
  tracks: Track[],
  roles: Record<string, MixRole>,
  peaks: Record<string, number>,
  focus: MixFocus,
): BalanceMove[] {
  const soloed = tracks.some((t) => t.solo);
  const targets: Record<MixRole, number> = {
    Keep: -18,
    Kick: -12,
    Bass: -15,
    Drums: -18,
    Vocal: -14,
    Lead: -17,
    Pad: -23,
    FX: -24,
  };
  const moves = tracks.map((t): BalanceMove => {
    const role = roles[t.id] ?? "Keep";
    const peak = peaks[t.id] ?? 0;
    const kept =
      mixProtected(t, soloed) ??
      (role === "Keep" ? "Keep — no change" : null) ??
      (!Number.isFinite(peak) || peak < 0.0001 ? "No audible signal measured" : null);
    if (kept) return { id: t.id, before: t.volume, after: t.volume, reason: kept };
    const emphasized =
      (focus === "Beat & bass" && (role === "Kick" || role === "Bass")) ||
      (focus === "Vocal" && role === "Vocal") ||
      (focus === "Melody" && (role === "Lead" || role === "Pad"));
    const change = Math.max(-6, Math.min(3, targets[role] + (emphasized ? 3 : 0) - db(peak)));
    return {
      id: t.id,
      before: t.volume,
      after: Math.min(FADER_MAX_GAIN, t.volume * gain(change)),
      reason: `${role}${emphasized ? " · focus" : ""}`,
    };
  });
  // Conservative channel-peak budget; never increase untouched channels to meet it.
  // Buses, returns and later musical sections can still change the actual output.
  let fixed = 0,
    adjustable = 0;
  for (const m of moves) {
    const peak = peaks[m.id] ?? 0;
    if (!Number.isFinite(peak) || peak <= 0) continue;
    if (m.after === m.before) fixed += peak;
    else adjustable += (peak * m.after) / m.before;
  }
  const budget = gain(-6);
  const scale = adjustable > 0 ? Math.min(1, Math.max(0.05, (budget - fixed) / adjustable)) : 1;
  return moves.map((m) =>
    m.after === m.before
      ? m
      : {
          ...m,
          after: m.after * scale,
          reason: m.reason + (scale < 1 ? " · headroom reduction" : ""),
        },
  );
}

/** Atomic, stale-safe application. A renamed track is fine; a moved fader is not. */
export function applyBalance(tracks: Track[], moves: BalanceMove[]): Track[] | null {
  const soloed = tracks.some((t) => t.solo);
  for (const move of moves) {
    const t = tracks.find((track) => track.id === move.id);
    if (
      !t ||
      t.volume !== move.before ||
      !Number.isFinite(move.after) ||
      move.after < 0 ||
      move.after > FADER_MAX_GAIN ||
      (move.after !== move.before && mixProtected(t, soloed))
    )
      return null;
  }
  const byId = new Map(moves.map((m) => [m.id, m]));
  return tracks.map((t) => {
    const move = byId.get(t.id);
    return move && move.after !== t.volume ? { ...t, volume: move.after } : t;
  });
}

export function guessMixRole(track: Pick<Track, "name" | "kind">): MixRole {
  const name = track.name.toLowerCase();
  if (/kick|bd\b/.test(name)) return "Kick";
  if (/bass|acid/.test(name)) return "Bass";
  if (/vocal|voice|vox|robot/.test(name)) return "Vocal";
  if (/pad|chord|texture/.test(name)) return "Pad";
  if (/fx|riser|impact/.test(name)) return "FX";
  if (track.kind === "drum" || /snare|hat|clap|perc/.test(name)) return "Drums";
  if (/lead|melody/.test(name)) return "Lead";
  return "Keep";
}
