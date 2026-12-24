import { describe, expect, it } from "vitest";
import {
  DEFAULT_ROBOT_VOICE,
  applyRobotGate,
  ROBOT_CEILING,
  ROBOT_RANGES,
  ROBOT_TEXT_MAX,
  normalizeRobotVoice,
  numberWords,
  renderRobotSpeech,
  speechWords,
  spellOut,
  type RobotKnob,
  type RobotVoice,
} from "./robot-speech";
import { ROBOT_PHRASES, ROBOT_PHRASE_GROUPS, searchRobotPhrases } from "./robot-phrases";
import { ROBOT_VOICES, randomRobotVoice, robotGridSeconds, robotNoteName } from "./robot-voices";

const SR = 22050;
describe("robot voice gate", () => {
  it("keeps old voices and Gate Off unchanged", () => {
    expect(normalizeRobotVoice({}).gate).toBe(0);
    const data = Float32Array.from([0.01, -0.5, 0.7, -0.02]);
    const before = data.slice();
    applyRobotGate(data, SR, 0);
    expect(data).toEqual(before);
  });
  it("quiets low-level noise without lowering sustained speech", () => {
    const data = Float32Array.from(
      { length: SR },
      (_, i) => (i < SR / 2 ? 0.3 : 0.002) * Math.sin((2 * Math.PI * 220 * i) / SR),
    );
    const before = data.slice();
    applyRobotGate(data, SR, 1);
    expect(rms(data, 2000, 8000)).toBeCloseTo(rms(before, 2000, 8000), 5);
    expect(rms(data, Math.floor(SR * 0.85))).toBeLessThan(
      rms(before, Math.floor(SR * 0.85)) * 0.01,
    );
  });
  it("higher Gate cuts sounds that a low Gate leaves audible", () => {
    const low = Float32Array.from(
      { length: SR },
      (_, i) => 0.01 * Math.sin((2 * Math.PI * 220 * i) / SR),
    );
    const high = low.slice();
    applyRobotGate(low, SR, 0.1);
    applyRobotGate(high, SR, 1);
    expect(rms(high, SR / 2)).toBeLessThan(rms(low, SR / 2) * 0.01);
  });
});
const say = (text: string, v: Partial<RobotVoice> = {}, grid = 0) =>
  renderRobotSpeech(text, { ...DEFAULT_ROBOT_VOICE, ...v }, SR, { grid });
const peak = (d: Float32Array) => d.reduce((p, x) => Math.max(p, Math.abs(x)), 0);
const rms = (d: Float32Array, a = 0, b = d.length) => {
  let s = 0;
  for (let i = a; i < b; i++) s += (d[i] ?? 0) ** 2;
  return Math.sqrt(s / Math.max(1, b - a));
};
/** Strongest pitch between 50 and 900 Hz, by autocorrelation. */
function pitchOf(d: Float32Array, sr: number) {
  const from = Math.floor(d.length * 0.3);
  const n = Math.min(4096, d.length - from - Math.ceil(sr / 50));
  let best = 0;
  let lag = 0;
  for (let l = Math.floor(sr / 900); l <= Math.ceil(sr / 50); l++) {
    let c = 0;
    for (let i = 0; i < n; i++) c += (d[from + i] ?? 0) * (d[from + i + l] ?? 0);
    if (c > best * 1.02) {
      best = c;
      lag = l;
    }
  }
  return lag ? sr / lag : 0;
}
const differs = (a: Float32Array, b: Float32Array) => {
  if (a.length !== b.length) return true;
  let d = 0;
  for (let i = 0; i < a.length; i++) d += Math.abs((a[i] ?? 0) - (b[i] ?? 0));
  return d / a.length > 0.002;
};

describe("robot phrases", () => {
  it("offers hundreds of ready-made sayings in named groups, with no repeats", () => {
    expect(ROBOT_PHRASES.length).toBeGreaterThanOrEqual(300);
    expect(ROBOT_PHRASE_GROUPS.length).toBeGreaterThanOrEqual(10);
    expect(new Set(ROBOT_PHRASES.map((p) => p.toLowerCase())).size).toBe(ROBOT_PHRASES.length);
  });
  it("pronounces every word of every ready-made saying from the list, never by guessing", () => {
    const guessed = ROBOT_PHRASES.flatMap((p) =>
      speechWords(p)
        .filter((w) => !w.known)
        .map((w) => `${p}: ${w.text}`),
    );
    expect(guessed).toEqual([]);
  });
  it("finds sayings by any of their words, inside one group or all", () => {
    expect(searchRobotPhrases("detroit techno")).toContain("Detroit techno");
    expect(searchRobotPhrases("robot", "dance")).toEqual(["Do the robot"]);
    expect(searchRobotPhrases("", "count").length).toBe(32);
    expect(searchRobotPhrases("zzzz")).toEqual([]);
  });
});

describe("turning typed words into speech sounds", () => {
  it("reads digits as numbers", () => {
    expect(numberWords("808")).toEqual(["eight", "hundred", "eight"]);
    expect(numberWords("3000")).toEqual(["three", "thousand"]);
    expect(numberWords("21")).toEqual(["twenty", "one"]);
    expect(numberWords("0")).toEqual(["zero"]);
    expect(numberWords("0101")).toEqual(["zero", "one", "zero", "one"]);
    expect(speechWords("808 bass").map((w) => w.text)).toEqual([
      "eight",
      "hundred",
      "eight",
      "bass",
    ]);
  });
  it("turns punctuation into pauses and ignores everything else", () => {
    const words = speechWords("Stop. Go, now!");
    expect(words.map((w) => w.text)).toEqual(["stop", "go", "now"]);
    expect(words[0]?.pause).toBeGreaterThan(words[1]?.pause ?? 0);
    expect(words[1]?.pause).toBeGreaterThan(0);
    expect(speechWords("@#$ ***")).toEqual([]);
  });
  it("still speaks made-up words, and says which ones it guessed", () => {
    const r = say("zorgon bass");
    expect(r.guessed).toEqual(["zorgon"]);
    expect(spellOut("zorgon")).toMatch(/^z'/);
    expect(spellOut("xqz").length).toBeGreaterThan(3);
    expect(r.data.length).toBeGreaterThan(SR * 0.4);
  });
  it("keeps typed text to a short phrase", () => {
    expect(speechWords("go ".repeat(200)).length).toBeLessThanOrEqual(ROBOT_TEXT_MAX / 3 + 1);
  });
});

describe("robot voice sound", () => {
  it("gives the same samples for the same words and voice", () => {
    expect(differs(say("machine music").data, say("machine music").data)).toBe(false);
  });
  it("every voice is loud: the spoken parts average well above a quarter of full level", () => {
    for (const v of ROBOT_VOICES) {
      const d = renderRobotSpeech("we are the robots", v.voice, SR).data;
      const top = peak(d);
      const spoken = [...d].filter((x) => Math.abs(x) > top * 0.05);
      const level = Math.sqrt(spoken.reduce((t, x) => t + x * x, 0) / spoken.length);
      expect(level, v.name).toBeGreaterThan(0.18);
    }
  });
  it("the hiss of an S stays well under the spoken vowel, so it never sounds like added noise", () => {
    const d = renderRobotSpeech("see", DEFAULT_ROBOT_VOICE, 44100).data;
    const hiss = rms(d, 0, Math.floor(0.08 * 44100));
    const vowel = rms(d, Math.floor(0.14 * 44100), Math.floor(0.28 * 44100));
    expect(hiss).toBeGreaterThan(0.02);
    expect(hiss).toBeLessThan(vowel * 0.35);
  });
  it("is never silent, never clipped and starts and ends at zero", () => {
    for (const text of ["I am a robot", "Stop", "Three two one go", "System online"]) {
      const d = say(text).data;
      expect(peak(d)).toBeGreaterThan(0.6);
      expect(peak(d)).toBeLessThanOrEqual(ROBOT_CEILING + 0.001);
      expect(Math.abs(d[0] ?? 1)).toBeLessThan(0.01);
      expect(Math.abs(d[d.length - 1] ?? 1)).toBeLessThan(0.01);
    }
    expect(say("").data.length).toBe(0);
  });
  it("speaks on the chosen note, and PITCH moves it", () => {
    const low = pitchOf(say("eee", { wave: "saw", note: 45 }).data, SR);
    const high = pitchOf(say("eee", { wave: "saw", note: 57 }).data, SR);
    expect(Math.abs(1200 * Math.log2(low / 110))).toBeLessThan(40);
    expect(Math.abs(1200 * Math.log2(high / 220))).toBeLessThan(40);
  });
  it("makes hissing sounds bright and vowels low", () => {
    // "s" is noise high up; "o" is a buzz low down: count sign changes per second.
    const crossings = (d: Float32Array) => {
      let n = 0;
      for (let i = 1; i < d.length; i++) if ((d[i] ?? 0) * (d[i - 1] ?? 0) < 0) n++;
      return (n / d.length) * SR;
    };
    expect(crossings(say("s").data)).toBeGreaterThan(3 * crossings(say("oh").data));
  });
  it("SPEED makes the phrase shorter or longer", () => {
    const slow = say("robot rock", { speed: 0.6 }).data.length;
    const normal = say("robot rock").data.length;
    const fast = say("robot rock", { speed: 1.8 }).data.length;
    expect(slow).toBeGreaterThan(normal * 1.3);
    expect(fast).toBeLessThan(normal * 0.75);
  });
  it("every knob and every menu choice changes the sound", () => {
    const base = say("machine music").data;
    const knobs: RobotKnob[] = ["note", "size", "bright", "vibrato", "metal", "ring", "grit"];
    for (const k of knobs) {
      const [lo, hi] = ROBOT_RANGES[k];
      const moved = DEFAULT_ROBOT_VOICE[k] === hi ? lo : hi;
      expect(differs(base, say("machine music", { [k]: moved }).data), k).toBe(true);
    }
    for (const patch of [
      { wave: "saw" },
      { wave: "square" },
      { wave: "noise" },
      { chord: "minor" },
      { chord: "octave" },
      { melody: "up" },
      { melody: "fall" },
      { melody: "question" },
    ] as Partial<RobotVoice>[])
      expect(differs(base, say("machine music", patch).data), JSON.stringify(patch)).toBe(true);
  });
  it("puts each word on a beat step when asked, without changing the words", () => {
    const grid = robotGridSeconds("4", 120);
    expect(grid).toBeCloseTo(0.5);
    const r = say("one two three four", {}, grid);
    expect(r.words.map((w) => w.text)).toEqual(["one", "two", "three", "four"]);
    for (const w of r.words) expect((w.start / grid) % 1).toBeCloseTo(0, 5);
    expect(r.words[3]?.start).toBeCloseTo(1.5, 5);
    expect(robotGridSeconds("free", 120)).toBe(0);
    const free = say("one two three four");
    expect(free.words[3]?.start ?? 9).toBeLessThan(1.5);
  });
  it("reports where each word sounds, in order and inside the audio", () => {
    const r = say("feel the bass");
    let last = -1;
    for (const w of r.words) {
      expect(w.start).toBeGreaterThan(last);
      expect(w.end).toBeGreaterThan(w.start);
      expect(w.end).toBeLessThanOrEqual(r.data.length / SR);
      expect(rms(r.data, Math.floor(w.start * SR), Math.floor(w.end * SR))).toBeGreaterThan(0.02);
      last = w.start;
    }
  });
  it("repairs a saved voice with missing or out-of-range settings", () => {
    const v = normalizeRobotVoice({
      note: 500,
      size: -3,
      wave: "laser",
      chord: "minor",
      grit: "x",
    });
    expect(v.note).toBe(ROBOT_RANGES.note[1]);
    expect(v.size).toBe(ROBOT_RANGES.size[0]);
    expect(v.wave).toBe("pulse");
    expect(v.chord).toBe("minor");
    expect(v.grit).toBe(0);
    expect(normalizeRobotVoice(null)).toEqual(DEFAULT_ROBOT_VOICE);
  });
});

describe("ready-made robot voices", () => {
  it("offers dozens of voices with their own names and settings", () => {
    expect(ROBOT_VOICES.length).toBeGreaterThanOrEqual(50);
    expect(new Set(ROBOT_VOICES.map((v) => v.id)).size).toBe(ROBOT_VOICES.length);
    expect(new Set(ROBOT_VOICES.map((v) => JSON.stringify(v.voice))).size).toBe(
      ROBOT_VOICES.length,
    );
  });
  it("no two voices sound the same, and none is silent or clipped", () => {
    const made = ROBOT_VOICES.map(
      (v) => renderRobotSpeech("we are the robots", v.voice, 11025).data,
    );
    made.forEach((d, i) => {
      expect(peak(d), ROBOT_VOICES[i]?.name).toBeGreaterThan(0.6);
      expect(peak(d)).toBeLessThanOrEqual(ROBOT_CEILING + 0.001);
      for (let j = 0; j < i; j++) {
        const other = made[j];
        if (other)
          expect(differs(d, other), `${ROBOT_VOICES[i]?.name} = ${ROBOT_VOICES[j]?.name}`).toBe(
            true,
          );
      }
    });
  });
  it("makes new voices that repeat for the same number and differ for another", () => {
    expect(randomRobotVoice(7)).toEqual(randomRobotVoice(7));
    expect(randomRobotVoice(7)).not.toEqual(randomRobotVoice(8));
    for (let s = 0; s < 40; s++)
      expect(normalizeRobotVoice(randomRobotVoice(s))).toEqual(randomRobotVoice(s));
  });
  it("names notes the way the keyboard does", () => {
    expect(robotNoteName(45)).toBe("A2");
    expect(robotNoteName(60)).toBe("C4");
  });
});
