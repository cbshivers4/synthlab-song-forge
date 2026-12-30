import { describe, expect, it } from "vitest";
import {
  buildPart,
  clefFor,
  drumMarks,
  durationCode,
  pitchKey,
  splitSteps,
  toMusicXml,
  toScoreEvents,
} from "./sheet-music";

const lengths = (m: { steps: number }[]) => m.map((n) => n.steps);

describe("sheet music", () => {
  it("every bar adds up to the bar length", () => {
    const part = buildPart(
      "Lead",
      false,
      [
        { pitch: 60, step: 0, steps: 5 },
        { pitch: 64, step: 7, steps: 2 },
        { pitch: 67, step: 14, steps: 6 },
        { pitch: 72, step: 33, steps: 1 },
      ],
      16,
      4,
    );
    for (const m of part.measures) expect(lengths(m).reduce((a, b) => a + b, 0)).toBe(16);
  });

  it("writes a note held over the bar line as two tied notes", () => {
    const part = buildPart("Bass", false, [{ pitch: 45, step: 12, steps: 8 }], 16, 2);
    const [first, second] = part.measures;
    expect(first!.at(-1)).toEqual({ pitches: [45], steps: 4, tie: true });
    expect(second![0]).toEqual({ pitches: [45], steps: 4, tie: false });
    expect(part.clef).toBe("bass");
  });

  it("writes notes sounding together as one chord and a silent bar as a whole rest", () => {
    const part = buildPart(
      "Chords",
      false,
      [
        { pitch: 67, step: 0, steps: 16 },
        { pitch: 60, step: 0, steps: 16 },
        { pitch: 64, step: 0, steps: 16 },
        { pitch: 60, step: 32, steps: 4 },
      ],
      16,
      4,
    );
    expect(part.measures[0]).toEqual([{ pitches: [60, 64, 67], steps: 16, tie: false }]);
    expect(part.measures[1]).toEqual([{ pitches: [], steps: 16, tie: false, wholeBar: true }]);
    // The silent last bar is left off.
    expect(part.measures).toHaveLength(3);
  });

  it("keeps drum hits inside their beat", () => {
    const part = buildPart(
      "Drums",
      true,
      [
        { pitch: 36, step: 0, steps: 1 },
        { pitch: 42, step: 0, steps: 1 },
        { pitch: 38, step: 8, steps: 1 },
      ],
      16,
      1,
    );
    expect(part.clef).toBe("percussion");
    expect(part.measures[0]).toEqual([
      { pitches: [36, 42], steps: 4, tie: false },
      { pitches: [], steps: 4, tie: false },
      { pitches: [38], steps: 4, tie: false },
      { pitches: [], steps: 4, tie: false },
    ]);
  });

  it("writes a very low bass line an octave up and says so in the file", () => {
    const part = buildPart("Sub", false, [{ pitch: 29, step: 0, steps: 4 }], 16, 1);
    expect(part.octaves).toBe(1);
    expect(part.measures[0]![0]!.pitches).toEqual([41]);
    expect(toMusicXml([part], "Song", 120, 4)).toContain("<octave-change>-1</octave-change>");
    expect(buildPart("Bass", false, [{ pitch: 45, step: 0, steps: 4 }], 16, 1).octaves).toBe(0);
  });

  it("splits off-beat lengths at the beat", () => {
    expect(splitSteps(1, 5, 16)).toEqual([3, 2]);
    expect(splitSteps(4, 8, 16)).toEqual([4, 4]);
    expect(splitSteps(0, 12, 12)).toEqual([12]);
  });

  it("names pitches, note values and drum positions", () => {
    expect(pitchKey(60)).toBe("c/4");
    expect(pitchKey(61)).toBe("c#/4");
    expect(durationCode(6)).toBe("qd");
    expect(clefFor([72, 74, 48], false)).toBe("treble");
    expect(
      drumMarks([42, 36, 35]).map((d) => `${d.letter}${d.octave}${d.cross ? "x" : ""}`),
    ).toEqual(["f4", "g5x"]);
  });

  it("rounds played notes to the nearest 16th", () => {
    expect(toScoreEvents([{ pitch: 60, start: 0.26, dur: 0.11 }], 0.125)).toEqual([
      { pitch: 60, step: 2, steps: 1 },
    ]);
  });

  it("exports MusicXML with ties, chords and the song's meter", () => {
    const part = buildPart(
      "Keys & <Pad>",
      false,
      [
        { pitch: 61, step: 8, steps: 8 },
        { pitch: 64, step: 8, steps: 8 },
        { pitch: 61, step: 14, steps: 4 },
      ],
      12,
      2,
    );
    const xml = toMusicXml([part], "My Song", 128, 3);
    expect(xml).toContain("<part-name>Keys &amp; &lt;Pad&gt;</part-name>");
    expect(xml).toContain("<beats>3</beats>");
    expect(xml).toContain('<sound tempo="128"/>');
    expect(xml).toContain("<chord/>");
    expect(xml).toContain("<step>C</step><alter>1</alter><octave>4</octave>");
    expect(xml.match(/<tie type="start"\/>/g)).toHaveLength(3);
    expect(xml.match(/<tie type="stop"\/>/g)).toHaveLength(3);
  });
});
