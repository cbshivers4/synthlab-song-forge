import { describe, expect, it } from "vitest";
import {
  blendAt,
  hipHopTempo,
  juggleHitAt,
  jugglePattern,
  nextInList,
  pickTransition,
  planMix,
  renderJuggle,
  tempoMatch,
  transitionBeats,
} from "./dj-live-mix";

describe("live DJ mixing rules", () => {
  it("matches tempos within reach, counting half and double time", () => {
    expect(tempoMatch(120, 126).ok).toBe(true);
    expect(tempoMatch(120, 126).rate).toBeCloseTo(1.05);
    expect(tempoMatch(90, 174).rate).toBeCloseTo(87 / 90);
    expect(tempoMatch(90, 128)).toEqual({ rate: 1, ok: false });
    expect(tempoMatch(0, 120).ok).toBe(false);
  });

  it("only does tricks on hip hop unless told otherwise", () => {
    expect(hipHopTempo(92)).toBe(true);
    expect(hipHopTempo(128)).toBe(false);
    for (let seed = 0; seed < 40; seed++) {
      expect(pickTransition({ tricks: "auto", inBpm: 128, matchable: true, seed })).toBe("blend");
      expect(pickTransition({ tricks: "never", inBpm: 92, matchable: true, seed })).toBe("blend");
      expect(pickTransition({ tricks: "never", inBpm: 92, matchable: false, seed })).toBe("cut");
      // a juggle needs matched tempos
      expect(pickTransition({ tricks: "always", inBpm: 92, matchable: false, seed })).not.toBe("juggle");
    }
    const kinds = new Set(
      Array.from({ length: 60 }, (_, seed) =>
        pickTransition({ tricks: "auto", inBpm: 92, matchable: true, seed }),
      ),
    );
    expect(kinds).toEqual(new Set(["scratch", "juggle", "blend"]));
  });

  it("ends the blend on a bar line before the song runs out", () => {
    // 120 BPM: a beat is 0.5 s, a bar 2 s; 8 bars = 16 s
    const p = planMix({ duration: 200, firstBeat: 0.1, bpm: 120, position: 10, beats: 32 });
    expect(p.end - p.start).toBeCloseTo(16);
    expect(p.end).toBeLessThanOrEqual(194);
    expect(((p.start - 0.1) / 2) % 1).toBeCloseTo(0);
  });

  it("Mix now starts on the next bar line", () => {
    const p = planMix({ duration: 200, firstBeat: 0, bpm: 120, position: 20.6, beats: 32, now: true });
    expect(p.start).toBeCloseTo(22);
    expect(p.end).toBeCloseTo(38);
  });

  it("never plans past the end of a short song", () => {
    const p = planMix({ duration: 9, firstBeat: 0, bpm: 120, position: 1, beats: 32 });
    expect(p.start).toBeGreaterThanOrEqual(1);
    expect(p.end).toBeLessThanOrEqual(9);
    expect(p.end).toBeGreaterThan(p.start);
  });

  it("blend goes from the old song to the new and swaps the bass in the middle", () => {
    expect(blendAt(0)).toEqual({ fade: 0, lowOut: 0.5, lowIn: 0.12 });
    expect(blendAt(0.5).fade).toBeCloseTo(0.5);
    const end = blendAt(1);
    expect(end.fade).toBeCloseTo(1);
    expect(end.lowIn).toBeCloseTo(0.5);
    expect(end.lowOut).toBeCloseTo(0.12);
    let last = -1;
    for (let u = 0; u <= 1; u += 0.05) {
      const f = blendAt(u).fade;
      expect(f).toBeGreaterThanOrEqual(last);
      last = f;
    }
  });

  it("a juggle fills its two bars with hits that never overlap", () => {
    for (let seed = 0; seed < 3; seed++) {
      const p = jugglePattern(seed);
      let at = 0;
      for (const h of p) {
        expect(h.at).toBeCloseTo(at);
        at += h.len;
      }
      expect(at).toBeCloseTo(transitionBeats("juggle", 8));
      expect(juggleHitAt(p, 0)?.src).toBe(0);
    }
  });

  it("a juggle replays the song's first beat at the playing tempo", () => {
    const sr = 8000;
    const ramp = Float32Array.from({ length: sr * 4 }, (_, i) => i / (sr * 4));
    const out = renderJuggle([ramp], sr, {
      srcBeat: 0.5,
      outBeat: 0.25,
      pattern: [
        { at: 0, src: 0, len: 1 },
        { at: 1, src: 0, len: 1 },
      ],
      beats: 2,
    });
    expect(out.left.length).toBe(sr * 0.5);
    // half-way through each hit the song is half a (source) beat in: twice as fast
    expect(out.left[1000]).toBeCloseTo(ramp[2000]!, 3);
    expect(out.left[3000]).toBeCloseTo(ramp[2000]!, 3);
  });

  it("walks the list in order, skips songs on the decks and stops without Repeat", () => {
    const ids = ["a", "b", "c"];
    const base = { ids, played: new Set<string>(), shuffle: false, seed: 1 };
    expect(nextInList({ ...base, lastId: "a", busy: new Set(["a"]), repeat: false }).id).toBe("b");
    expect(nextInList({ ...base, lastId: "c", busy: new Set(["c"]), repeat: false }).id).toBe(null);
    expect(nextInList({ ...base, lastId: "c", busy: new Set(["c"]), repeat: true })).toEqual({
      id: "a",
      newRound: true,
    });
    expect(nextInList({ ...base, lastId: "a", busy: new Set(["a", "b"]), repeat: false }).id).toBe("c");
  });

  it("shuffle plays every song once before repeating", () => {
    const ids = ["a", "b", "c", "d"];
    const played = new Set<string>(["a"]);
    const got: string[] = [];
    for (let seed = 0; seed < 3; seed++) {
      const r = nextInList({ ids, lastId: null, played, busy: new Set(), shuffle: true, repeat: false, seed });
      expect(r.id).not.toBe(null);
      got.push(r.id!);
      played.add(r.id!);
    }
    expect(new Set(got)).toEqual(new Set(["b", "c", "d"]));
    expect(nextInList({ ids, lastId: null, played, busy: new Set(), shuffle: true, repeat: false, seed: 9 }).id).toBe(null);
  });
});
