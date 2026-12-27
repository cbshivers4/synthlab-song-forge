import { describe, expect, it } from "vitest";
import {
  applyBalance,
  guessMixRole,
  mixSignature,
  suggestBalance,
  type BalanceMove,
} from "./mix-assistant";
import type { Track } from "./types";
const track = (id: string, patch: Partial<Track> = {}) =>
  ({
    id,
    name: id,
    kind: "audio",
    volume: 0.8,
    pan: 0.2,
    plugins: [],
    bus: "drums",
    notes: [],
    ...patch,
  }) as Track;
describe("Mix Assistant", () => {
  it("chosen track roles and focus change the starting balance", () => {
    const tracks = [track("vocal"), track("bass")];
    const roles = { vocal: "Vocal", bass: "Bass" } as const;
    const balanced = suggestBalance(tracks, roles, { vocal: 0.25, bass: 0.25 }, "Balanced");
    const focused = suggestBalance(tracks, roles, { vocal: 0.25, bass: 0.25 }, "Vocal");
    expect(focused[0]!.after / focused[1]!.after).toBeGreaterThan(
      balanced[0]!.after / balanced[1]!.after,
    );
  });
  it("keeps Keep, silent, muted, bypassed and volume automated tracks untouched", () => {
    const tracks = [
      track("keep"),
      track("silent", { volume: 0 }),
      track("muted", { muted: true }),
      track("bypass", { deviceBypassed: true }),
      track("auto", { automation: [{ param: "volume", mode: "read" }] as Track["automation"] }),
      track("empty"),
    ];
    const roles = Object.fromEntries(
      tracks.map((t) => [t.id, t.id === "keep" ? "Keep" : "Lead"]),
    ) as Record<string, "Keep" | "Lead">;
    const moves = suggestBalance(
      tracks,
      roles,
      { keep: 0.5, silent: 0, muted: 0.2, bypass: 0.2, auto: 0.2 },
      "Melody",
    );
    expect(moves.map((m) => m.after)).toEqual(tracks.map((t) => t.volume));
  });
  it("does not change a track outside the active solo", () => {
    const moves = suggestBalance(
      [track("solo", { solo: true }), track("other")],
      { solo: "Lead", other: "Lead" },
      { solo: 0.6, other: 0.6 },
      "Balanced",
    );
    expect(moves[1]!.after).toBe(0.8);
    expect(moves[0]!.after).toBeLessThan(0.8);
  });
  it("adds conservative headroom and never boosts by more than three dB", () => {
    const tracks = Array.from({ length: 6 }, (_, i) => track(String(i)));
    const roles = Object.fromEntries(tracks.map((t) => [t.id, "Kick"])) as Record<string, "Kick">;
    const peaks = Object.fromEntries(tracks.map((t) => [t.id, 0.25]));
    const moves = suggestBalance(tracks, roles, peaks, "Beat & bass");
    expect(moves.reduce((sum, m) => sum + (0.25 * m.after) / m.before, 0)).toBeLessThanOrEqual(
      10 ** (-6 / 20) + 1e-10,
    );
    expect(
      suggestBalance([track("quiet")], { quiet: "Kick" }, { quiet: 0.001 }, "Balanced")[0]!.after,
    ).toBeLessThanOrEqual(0.8 * 10 ** (3 / 20));
  });
  it("applies and undoes together while preserving sounds, routing and original tracks", () => {
    const tracks = [track("a"), track("b")];
    const moves: BalanceMove[] = tracks.map((t) => ({
      id: t.id,
      before: t.volume,
      after: 0.4,
      reason: "Lead",
    }));
    const next = applyBalance(tracks, moves)!;
    expect(next.map((t) => t.volume)).toEqual([0.4, 0.4]);
    expect(next[0]!.plugins).toBe(tracks[0]!.plugins);
    expect(next[0]!.notes).toBe(tracks[0]!.notes);
    expect(next[0]!.pan).toBe(0.2);
    expect(next[0]!.bus).toBe("drums");
    expect(tracks[0]!.volume).toBe(0.8);
    const undone = applyBalance(
      next,
      moves.map((m) => ({ ...m, before: m.after, after: m.before })),
    )!;
    expect(undone).toEqual(tracks);
  });
  it("rejects the entire apply when any fader changed or a track disappeared", () => {
    const moves: BalanceMove[] = [
      { id: "a", before: 0.8, after: 0.4, reason: "Lead" },
      { id: "b", before: 0.8, after: 0.4, reason: "Lead" },
    ];
    expect(applyBalance([track("a"), track("b", { volume: 0.7 })], moves)).toBeNull();
    expect(applyBalance([track("a")], moves)).toBeNull();
    expect(applyBalance([track("a")], [{ ...moves[0]!, after: NaN }])).toBeNull();
  });
  it("mix setting changes invalidate suggestions but names do not", () => {
    const original = [track("a")];
    expect(mixSignature([track("a", { name: "New name" })])).toBe(mixSignature(original));
    expect(mixSignature([track("a", { pan: -0.5 })])).not.toBe(mixSignature(original));
  });
  it("guesses editable roles from names and leaves unknown tracks on Keep", () => {
    expect(guessMixRole(track("KICK"))).toBe("Kick");
    expect(guessMixRole(track("Acid Bass"))).toBe("Bass");
    expect(guessMixRole(track("DRUMS", { kind: "drum" }))).toBe("Drums");
    expect(guessMixRole(track("Track 4"))).toBe("Keep");
  });
});
