import { describe, expect, it } from "vitest";
import {
  chordLabel,
  chordNotes,
  detectChords,
  detectNotes,
  lyricLines,
  quantizeMarkers,
  renderPitch,
  renderWarp,
  soundRegions,
  speechWav,
  stripSilenceClips,
  warpSegments,
} from "./clip-tools";
import type { AudioClip } from "./types";

const SR = 22050;
const tone = (hz: number[], sec: number, level = 0.5) =>
  Float32Array.from({ length: Math.round(sec * SR) }, (_, i) =>
    hz.reduce((s, f) => s + (level / hz.length) * Math.sin((2 * Math.PI * f * i) / SR), 0),
  );
const join = (...parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};
const silence = (sec: number) => new Float32Array(Math.round(sec * SR));
const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** Strongest pitch of a slice, by zero crossings. */
const heardHz = (x: Float32Array) => {
  let n = 0;
  for (let i = 1; i < x.length; i++) if (x[i - 1]! < 0 && x[i]! >= 0) n++;
  return (n * SR) / x.length;
};

describe("strip silence", () => {
  const audio = join(silence(0.5), tone([220], 1), silence(1), tone([220], 0.5), silence(0.5));
  it("finds each sound and leaves out the gaps", () => {
    const r = soundRegions(audio, SR, 0, audio.length / SR);
    expect(r).toHaveLength(2);
    expect(r[0]!.start).toBeCloseTo(0.47, 1);
    expect(r[0]!.end).toBeCloseTo(1.53, 1);
    expect(r[1]!.start).toBeCloseTo(2.47, 1);
  });
  it("keeps short gaps so words are not chopped apart", () => {
    const talk = join(tone([220], 0.4), silence(0.1), tone([220], 0.4));
    expect(soundRegions(talk, SR, 0, talk.length / SR)).toHaveLength(1);
  });
  it("leaves every piece where it was heard on the timeline", () => {
    const clip: AudioClip = {
      id: "a",
      name: "Vox",
      peaks: [],
      duration: 3.5,
      start: 16,
      offset: 0,
    };
    let n = 0;
    const pieces = stripSilenceClips(
      clip,
      [
        { start: 0.5, end: 1.5 },
        { start: 2.5, end: 3 },
      ],
      0.125,
      () => `p${n++}`,
    );
    expect(pieces.map((p) => p.start)).toEqual([20, 36]);
    expect(pieces.map((p) => p.length)).toEqual([1, 0.5]);
    expect(pieces.every((p) => (p.fadeIn ?? 0) > 0 && (p.fadeOut ?? 0) > 0)).toBe(true);
  });
});

describe("warp", () => {
  it("moves late hits onto the grid and skips two hits fighting for one line", () => {
    const m = quantizeMarkers([0.53, 0.97, 1.02, 1.49], 0.5, 0);
    expect(m.map((x) => x.dst)).toEqual([0.5, 1, 1.5]);
    expect(m.map((x) => x.src)).toEqual([0.53, 0.97, 1.49]);
  });
  it("half strength moves a hit half way", () => {
    expect(quantizeMarkers([0.6], 0.5, 0, 0.5)[0]!.dst).toBeCloseTo(0.55);
  });
  it("changes length without changing pitch", async () => {
    const audio = tone([220], 2);
    const out = await renderWarp([audio], SR, warpSegments([], 2, 3));
    expect(out[0]!.length).toBe(3 * SR);
    expect(heardHz(out[0]!.subarray(SR / 2, SR * 2))).toBeCloseTo(220, -1);
  });
  it("keeps the clip length when only a marker inside it moves", async () => {
    const audio = tone([220], 2);
    const out = await renderWarp([audio], SR, warpSegments([{ src: 1, dst: 1.2 }], 2));
    expect(out[0]!.length).toBe(2 * SR);
  });
});

describe("chords", () => {
  const chord = (notes: number[], sec: number) => tone(notes.map(hz), sec);
  it("reads a C chord followed by A minor", () => {
    const audio = join(chord([48, 60, 64, 67], 2), chord([45, 57, 60, 64], 2));
    const found = detectChords(audio, SR, 0, 4, 0.5);
    expect(found.map(chordLabel)).toEqual(["C", "Am"]);
    expect(found[1]!.t).toBeCloseTo(2, 1);
  });
  it("reports nothing for silence", () => {
    expect(detectChords(silence(2), SR, 0, 2, 0.5)).toEqual([]);
  });
  it("turns chords into notes at the right step", () => {
    let n = 0;
    const notes = chordNotes([{ t: 2, dur: 2, root: 9, kind: "min" }], 0.125, 1, () => `n${n++}`);
    expect(notes.map((x) => x.pitch)).toEqual([57, 60, 64]);
    expect(notes[0]).toMatchObject({ step: 16, length: 16 });
  });
});

describe("note pitch editing", () => {
  const sung = join(tone([hz(57)], 0.6), silence(0.2), tone([hz(60.4)], 0.6));
  it("finds each sung note and its pitch", () => {
    const notes = detectNotes(sung, SR, 0, sung.length / SR);
    expect(notes).toHaveLength(2);
    expect(notes[0]!.midi).toBeCloseTo(57, 0);
    expect(notes[1]!.midi).toBeCloseTo(60.4, 0);
  });
  it("raises only the edited note and keeps the length", async () => {
    const out = await renderPitch([sung], SR, [{ start: 0.8, end: 1.4, semitones: 2 }]);
    expect(out[0]!.length).toBe(sung.length);
    expect(heardHz(out[0]!.subarray(0.1 * SR, 0.5 * SR))).toBeCloseTo(hz(57), -1);
    const raised = heardHz(out[0]!.subarray(Math.round(0.9 * SR), Math.round(1.3 * SR)));
    expect(raised / hz(60.4)).toBeCloseTo(2 ** (2 / 12), 1);
  });
});

describe("speech file for lyrics", () => {
  it("is a one-channel 16-bit WAV near 16 kHz", () => {
    const wav = speechWav(tone([220], 1), 48000);
    const v = new DataView(wav.buffer);
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe("RIFF");
    expect(v.getUint16(22, true)).toBe(1);
    expect(v.getUint32(24, true)).toBe(16000);
  });
});

describe("lyric lines", () => {
  it("starts a new line after a sentence and after a breath", () => {
    const w = (word: string, start: number) => ({ word, start, end: start + 0.2 });
    expect(
      lyricLines([w("Move", 1), w("it.", 1.2), w("Detroit", 1.5), w("nights", 1.7), w("roll", 3)]),
    ).toEqual([
      { t: 1, text: "Move it." },
      { t: 1.5, text: "Detroit nights" },
      { t: 3, text: "roll" },
    ]);
  });
  it("keeps untimed text as lines without times", () => {
    expect(lyricLines([], "One. Two")).toEqual([
      { t: null, text: "One." },
      { t: null, text: "Two" },
    ]);
  });
});
