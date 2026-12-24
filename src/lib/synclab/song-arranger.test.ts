import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildSong,
  isOffAt,
  movePart,
  nextOffStep,
  partAt,
  removePart,
  repeatPart,
  resizePart,
  resizeUnit,
  ruleOff,
  setSongParts,
  shapeLength,
  SONG_SHAPES,
  togglePartTrack,
  trackRole,
  addBridge,
  bridgeFeelOf,
  bridgeBassOff,
  defaultBridgeAfter,
  isBridge,
  songFadeLevel,
  songFadeStep,
  suggestBridgeRule,
  MAX_KEY_SHIFT,
} from "./song-arranger";
import { OFFLINE_LIVE, scheduleStep } from "./schedule-step";
import { collectSongNotes } from "./midi-export";
import { blgNotes, defaultBlgPattern } from "./bassline-player";
import { defaultGeneratorHarmony, generatorHarmonyNotes } from "./melody-generator";
import { fitBassline } from "./bass-fit";
import type { SongSection, Track, Transport } from "./types";

const BAR = 16;
const base = {
  color: "#fff",
  volume: 1,
  pan: 0,
  muted: false,
  solo: false,
  armed: false,
  frozen: false,
  hidden: false,
  input: "",
  bus: "master",
  steps: 16,
} as const;
const track = (id: string, extra: Partial<Track> = {}): Track =>
  ({ ...base, id, name: id, kind: "instrument", ...extra }) as Track;
const part = (id: string, start: number, length: number, off?: string[]): SongSection => ({
  id,
  name: id.toUpperCase(),
  start,
  length,
  color: "c",
  ...(off ? { off } : {}),
});
let n = 0;
const newId = () => `new${++n}`;
const clip = (id: string, start: number) => ({ id, name: id, duration: 1, peaks: [], start });

describe("which channels play in a part", () => {
  it("chooses one existing bridge bass while preserving drums and music choices", () => {
    const tracks = [
      track("bass-a"),
      track("bass-b"),
      track("lead"),
      track("drums", { kind: "drum" }),
    ];
    const off = bridgeBassOff(tracks, ["bass-b", "lead"], "bass-b");
    expect(off).toEqual(["lead", "bass-a"]);
    expect(bridgeBassOff(tracks, off, "none")).toEqual(["lead", "bass-a", "bass-b"]);
    expect(bridgeBassOff(tracks, off, "missing")).toEqual(off);
  });

  const parts = [part("a", 0, 32, ["bass"]), part("b", 32, 32), part("c", 64, 32, ["bass"])];
  it("a channel is off only inside the parts that switch it off", () => {
    expect(isOffAt(parts, "bass", 0)).toBe(true);
    expect(isOffAt(parts, "bass", 31)).toBe(true);
    expect(isOffAt(parts, "bass", 32)).toBe(false);
    expect(isOffAt(parts, "drums", 10)).toBe(false);
    expect(isOffAt(parts, "bass", 200)).toBe(false);
    expect(partAt(parts, 70)?.id).toBe("c");
  });
  it("finds where a channel is next switched off", () => {
    expect(nextOffStep(parts, "bass", 40)).toBe(64);
    expect(nextOffStep(parts, "bass", 70)).toBeNull();
    expect(nextOffStep(parts, "drums", 0)).toBeNull();
  });
  it("tapping a channel in a part switches it off, tapping again switches it back on", () => {
    const off = togglePartTrack(parts, "b", "lead");
    expect(off[1]!.off).toEqual(["lead"]);
    const on = togglePartTrack(off, "b", "lead");
    expect(on[1]!.off).toBeUndefined();
  });
});

describe("playback follows the arranger", () => {
  afterEach(() => setSongParts([]));
  const tp = { bpm: 120, swing: 0, bars: 8, loop: false, metronome: false } as Transport;
  it.each(["notes", "chords", "arp"] as const)(
    "Melody Generator %s follow the bridge octave in timeline playback and MIDI export",
    (output) => {
      const baseNotes = blgNotes(defaultBlgPattern(), { bars: 1, barSteps: 16, octave: 3 });
      const notes = generatorHarmonyNotes(
        baseNotes,
        { ...defaultGeneratorHarmony(), output },
        [0],
        16,
        3,
        16,
      );
      const melody = track("melody", {
        name: "Melody Generator",
        patch: { arp: { on: false } } as never,
        ...fitBassline(notes, 16, 3, 8, 16),
      });
      setSongParts([]);
      const original = collectSongNotes([melody], tp, 0, 48)[0]?.events ?? [];
      expect(original.length).toBeGreaterThan(0);
      setSongParts([{ ...part("bridge", 16, 16), transpose: 12 }]);
      const shifted = collectSongNotes([melody], tp, 0, 48)[0]?.events;
      expect(shifted).toEqual(
        original.map((event) => ({
          ...event,
          pitch: event.pitch + (event.start >= 2 && event.start < 4 ? 12 : 0),
        })),
      );
    },
  );
  it.each([-12, 12])(
    "plays a recorded synth bridge %i semitones away without doubling its audio",
    (shift) => {
      expect(MAX_KEY_SHIFT).toBeGreaterThanOrEqual(Math.abs(shift));
      const synth = track("lead", {
        printedAudio: true,
        patch: { arp: { on: false } } as never,
        notes: [0, 16, 32].map((step) => ({
          id: `n${step}`,
          step,
          length: 1,
          pitch: 60,
          velocity: 1,
          recordedEnd: 48,
        })),
        clips: [{ ...clip("take", 0), duration: 6, url: "blob:take" }],
      });
      const engine = {
        playNote: vi.fn(),
        playClip: vi.fn(),
        setPitchBend: vi.fn(),
        setModWheel: vi.fn(),
        tempo: 0,
      };
      setSongParts([{ ...part("bridge", 16, 16), transpose: shift }]);
      for (let s = 0; s < 48; s++)
        scheduleStep(engine as never, [synth], tp, s, s, { ...OFFLINE_LIVE, lastScheduled: s - 1 });
      expect(engine.playNote.mock.calls.map((args: unknown[]) => args[2])).toEqual([
        60,
        60 + shift,
        60,
      ]);
      expect(engine.playClip).not.toHaveBeenCalled();
      expect(synth.printedAudio).toBe(true);
      expect(collectSongNotes([synth], tp, 0, 48)[0]?.events.map((event) => event.pitch)).toEqual([
        60,
        60 + shift,
        60,
      ]);
    },
  );
  it("keeps audio-only recordings and printed drums at their original pitch", () => {
    const tracks = [track("audio", { kind: "audio" }), track("drums", { kind: "drum" })].map(
      (t) => ({
        ...t,
        printedAudio: true,
        clips: [{ ...clip(t.id, 16), duration: 1, url: `blob:${t.id}` }],
      }),
    );
    setSongParts([{ ...part("bridge", 16, 16), transpose: 12 }]);
    const engine = { playClip: vi.fn(), tempo: 0 };
    scheduleStep(engine as never, tracks, tp, 16, 0, OFFLINE_LIVE);
    expect(engine.playClip).toHaveBeenCalledTimes(2);
    expect(
      engine.playClip.mock.calls.map((args: unknown[]) => (args[1] as { rate: number }).rate),
    ).toEqual([1, 1]);
  });
  it("a switched-off channel plays no notes in that part and plays again after it", () => {
    const synth = track("lead", {
      patch: { arp: { on: false } } as never,
      notes: [{ id: "n", step: 0, length: 1, pitch: 60, velocity: 1 }],
    });
    setSongParts([part("a", 0, 32, ["lead"]), part("b", 32, 32)]);
    const engine = { playNote: vi.fn(), setPitchBend: vi.fn(), setModWheel: vi.fn(), tempo: 0 };
    const heard: number[] = [];
    engine.playNote.mockImplementation((...args: unknown[]) => heard.push(args[5] as number));
    for (let s = 0; s < 64; s++)
      scheduleStep(engine as never, [synth], tp, s, s, { ...OFFLINE_LIVE, lastScheduled: s - 1 });
    expect(heard).toEqual([32, 48]);
  });
  it("a long recording stops where its channel is switched off and picks up when it is back", () => {
    const audio = track("vox", {
      kind: "audio",
      clips: [{ ...clip("c", 0), duration: 100, url: "blob:x" }],
    });
    setSongParts([part("a", 0, 16), part("b", 16, 16, ["vox"]), part("c", 32, 16)]);
    const engine = { playClip: vi.fn(), tempo: 0 };
    for (let s = 0; s < 48; s++)
      scheduleStep(engine as never, [audio], tp, s, s * 0.125, {
        ...OFFLINE_LIVE,
        lastScheduled: s === 0 ? null : s - 1,
      });
    const calls = engine.playClip.mock.calls as [string, { offset: number; length: number }][];
    expect(calls).toHaveLength(2);
    expect(calls[0]![1].length).toBeCloseTo(16 * 0.125); // cut at the start of part B
    expect(calls[1]![1].offset).toBeCloseTo(32 * 0.125); // picks up inside the clip at part C
  });
});

describe("editing parts moves their material", () => {
  const tracks = () => [
    track("vox", { kind: "audio", clips: [clip("c1", 4), clip("c2", 20), clip("c3", 40)] }),
    track("keys", {
      notes: [
        { id: "loop", step: 2, length: 1, pitch: 60, velocity: 1 },
        { id: "rec", step: 18, length: 1, pitch: 62, velocity: 1, recordedEnd: 32 },
      ],
    }),
  ];
  const parts = () => [part("a", 0, 16, ["keys"]), part("b", 16, 16), part("c", 32, 16)];

  it("repeat copies the part's clips and recorded notes behind it and keeps its switches", () => {
    const done = repeatPart(tracks(), parts(), "a", newId)!;
    expect(done.tracks[0]!.clips!.map((c) => c.start)).toEqual([4, 20, 36, 56]);
    expect(done.sections.map((p) => [p.start, p.off])).toEqual([
      [0, ["keys"]],
      [16, ["keys"]],
      [32, undefined],
      [48, undefined],
    ]);
    expect(done.grow).toBe(16);
    // programmed (looping) notes are never copied — they already play everywhere
    const keys = done.tracks[1]!.notes!;
    expect(keys.filter((x) => x.recordedEnd == null)).toHaveLength(1);
    expect(keys.find((x) => x.id === "rec")).toMatchObject({ step: 34, recordedEnd: 48 });
  });
  it("removing a part deletes its bars and moves the rest up", () => {
    const done = removePart(tracks(), parts(), "b", newId)!;
    expect(done.tracks[0]!.clips!.map((c) => c.start)).toEqual([4, 24]);
    expect(done.tracks[1]!.notes!.map((x) => x.id)).toEqual(["loop"]);
    expect(done.sections.map((p) => [p.id, p.start])).toEqual([
      ["a", 0],
      ["c", 16],
    ]);
    expect(done.grow).toBe(-16);
  });
  it("moving a part swaps it with its neighbour", () => {
    const done = movePart(tracks(), parts(), "a", 1, newId)!;
    expect(done.sections.map((p) => [p.id, p.start])).toEqual([
      ["b", 0],
      ["a", 16],
      ["c", 32],
    ]);
    expect(done.tracks[0]!.clips!.map((c) => [c.id, c.start])).toEqual([
      ["c1", 20],
      ["c2", 4],
      ["c3", 40],
    ]);
    expect(movePart(tracks(), parts(), "a", -1, newId)).toBeNull();
  });
  it("longer repeats the last bars, shorter removes them, never below one bar", () => {
    expect(resizeUnit(8 * BAR, 1, BAR)).toBe(4 * BAR);
    expect(resizeUnit(BAR, 1, BAR)).toBe(BAR);
    expect(resizeUnit(8 * BAR, -1, BAR)).toBe(4 * BAR);
    expect(resizeUnit(2 * BAR, -1, BAR)).toBe(BAR);
    expect(resizeUnit(BAR, -1, BAR)).toBe(0);
    const longer = resizePart(tracks(), parts(), "a", 1, BAR, newId)!;
    expect(longer.sections.map((p) => [p.start, p.length])).toEqual([
      [0, 32],
      [32, 16],
      [48, 16],
    ]);
    expect(longer.tracks[0]!.clips!.map((c) => c.start)).toEqual([4, 20, 36, 56]);
    expect(resizePart(tracks(), parts(), "a", -1, BAR, newId)).toBeNull();
  });
});

describe("building a song from a loop", () => {
  const band = () => [
    track("DRUMS", { kind: "drum", patternRegion: [0, 64] }),
    track("Sub Bass"),
    track("Keys"),
    track("Lead", { kind: "audio", clips: [clip("riff", 8), clip("late", 400)] }),
  ];
  it("sorts channels into drums, bass and music", () => {
    expect(band().map((t) => trackRole(t))).toEqual(["drums", "bass", "music", "music"]);
  });
  it("every part keeps at least one channel playing", () => {
    for (const rule of ["full", "intro", "verse", "break", "rhythm", "drums"] as const) {
      expect(ruleOff(band(), rule).length).toBeLessThan(4);
      expect(ruleOff([track("only")], rule)).toEqual([]);
    }
    expect(ruleOff(band(), "intro")).toEqual(["DRUMS", "Sub Bass"]);
    expect(ruleOff(band(), "verse")).toEqual(["Lead"]);
    expect(ruleOff(band(), "break")).toEqual(["DRUMS"]);
    expect(ruleOff(band(), "full")).toEqual([]);
  });
  it("lays a 4-bar loop out as a full song with parts back to back", () => {
    const shape = SONG_SHAPES[0]!;
    const done = buildSong({
      tracks: band(),
      parts: [],
      shape,
      from: 0,
      loopLen: 4 * BAR,
      bar: BAR,
      newId,
    });
    expect(done.end).toBe(shapeLength(shape, 4 * BAR, BAR));
    expect(done.end).toBe(13 * 4 * BAR);
    expect(done.sections.map((p) => p.name)).toEqual(shape.parts.map((p) => p[0]));
    let at = 0;
    for (const p of done.sections) {
      expect(p.start).toBe(at);
      at += p.length;
    }
    expect(at).toBe(done.end);
    // the loop's clip is copied into every repeat; what was placed after the loop is replaced
    const starts = done.tracks[3]!.clips!.map((c) => c.start);
    expect(starts).toHaveLength(13);
    expect(starts[1]).toBe(8 + 4 * BAR);
    expect(starts).not.toContain(400);
    // the beat now runs to the end of the song
    expect(done.tracks[0]!.patternRegion).toEqual([0, done.end]);
    // choruses play everything
    expect(done.sections.find((p) => p.name === "CHORUS")!.off).toBeUndefined();
  });
  it("short loops are grouped into four-bar parts", () => {
    expect(shapeLength(SONG_SHAPES[0]!, BAR, BAR)).toBe(13 * 4 * BAR);
  });
});

describe("bridge and song fades", () => {
  const BAR2 = 16;
  let n = 0;
  const id = () => `b${++n}`;
  const mk = (tid: string, kind: Track["kind"], name: string, extra: Partial<Track> = {}): Track =>
    ({ id: tid, kind, name, steps: 16, ...extra }) as Track;
  const band2 = () => [
    mk("d", "drum", "DRUMS"),
    mk("b", "instrument", "Sub Bass"),
    mk("k", "instrument", "Keys", { clips: [{ id: "c1", url: "x", start: 16 * 4 } as never] }),
  ];
  const parts2 = (): SongSection[] => [
    { id: "v", name: "VERSE", start: 0, length: 4 * BAR2, color: "red" },
    { id: "c", name: "CHORUS", start: 4 * BAR2, length: 4 * BAR2, color: "blue" },
    { id: "o", name: "OUTRO", start: 8 * BAR2, length: 4 * BAR2, color: "green", off: ["k"] },
  ];

  it("adds a bridge after a part, moves later parts along and repeats the bars before it", () => {
    const done = addBridge(band2(), parts2(), "c", 4 * BAR2, "break", id)!;
    expect(done.grow).toBe(4 * BAR2);
    const bridge = done.sections.find((p) => p.id === done.id)!;
    expect(bridge).toMatchObject({ name: "BRIDGE", start: 8 * BAR2, length: 4 * BAR2, off: ["d"] });
    expect(done.sections.find((p) => p.id === "o")!.start).toBe(12 * BAR2);
    // the chorus recording plays again inside the bridge
    expect(done.tracks[2]!.clips!.map((c) => c.start)).toEqual([4 * BAR2, 8 * BAR2]);
    expect(isBridge(bridge)).toBe(true);
    expect(bridgeFeelOf(band2(), bridge)).toBe("break");
  });
  it("names a second bridge BRIDGE 2", () => {
    const first = addBridge(band2(), parts2(), "c", 2 * BAR2, "break", id)!;
    const second = addBridge(first.tracks, first.sections, "v", 2 * BAR2, "rhythm", id)!;
    expect(second.sections.find((p) => p.id === second.id)!.name).toBe("BRIDGE 2");
  });
  it("suggests a bridge that differs from the parts around it", () => {
    // before the outro (keys off = Drums & bass) and after a full chorus: the breakdown
    expect(suggestBridgeRule(band2(), parts2(), 8 * BAR2)).toBe("break");
    const drumless = parts2().map((p) => (p.id === "c" ? { ...p, off: ["d"] } : p));
    expect(suggestBridgeRule(band2(), drumless, 8 * BAR2)).toBe("intro");
    expect(defaultBridgeAfter(parts2())!.id).toBe("v");
  });
  it("moves written synth notes by the bridge key change and nothing else", () => {
    const played: [string, number][] = [];
    const engine = new Proxy(
      { playNote: (tid: string, _p: unknown, pitch: number) => played.push([tid, pitch]) },
      { get: (o, k) => (k in o ? (o as Record<string | symbol, unknown>)[k] : () => {}) },
    );
    const synth = mk("s", "instrument", "Lead", {
      patch: { arp: { on: false } } as never,
      notes: [{ id: "n", step: 0, pitch: 60, length: 1, velocity: 1 }] as never,
    });
    const tp = { bpm: 120, swing: 0, bars: 2, loop: false } as Transport;
    setSongParts([{ id: "br", name: "BRIDGE", start: 16, length: 16, color: "x", transpose: 2 }]);
    scheduleStep(engine as never, [synth], tp, 0, 0, OFFLINE_LIVE);
    scheduleStep(engine as never, [synth], tp, 16, 1, OFFLINE_LIVE);
    setSongParts([]);
    expect(played).toEqual([
      ["s", 60],
      ["s", 62],
    ]);
  });
  it("fades the song in and out over the chosen bars, and never while looping", () => {
    const tp = { fadeInBars: 2, fadeOutBars: 4 };
    const total = 16 * BAR2;
    expect(songFadeLevel(tp, 0, total, BAR2)).toBe(0);
    expect(songFadeLevel(tp, BAR2, total, BAR2)).toBeCloseTo(0.25);
    expect(songFadeLevel(tp, 2 * BAR2, total, BAR2)).toBe(1);
    expect(songFadeLevel(tp, 12 * BAR2, total, BAR2)).toBe(1);
    expect(songFadeLevel(tp, 14 * BAR2, total, BAR2)).toBeCloseTo(0.25);
    expect(songFadeLevel(tp, total, total, BAR2)).toBe(0);
    expect(songFadeStep(tp, total - 1, total, BAR2)[1]).toBe(0);
    expect(songFadeLevel({ ...tp, loop: true }, 0, total, BAR2)).toBe(1);
    expect(songFadeLevel({}, 0, total, BAR2)).toBe(1);
    // export flags move where the song starts and ends
    const flagged = { ...tp, exportStart: 4 * BAR2, exportEnd: 12 * BAR2 };
    expect(songFadeLevel(flagged, 4 * BAR2, total, BAR2)).toBe(0);
    expect(songFadeLevel(flagged, 12 * BAR2, total, BAR2)).toBe(0);
  });
});
