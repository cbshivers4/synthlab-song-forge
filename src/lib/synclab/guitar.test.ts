import { describe, expect, it } from "vitest";
import {
  GUITAR_MODELS,
  GUITAR_PRESETS,
  BASS_STRINGS,
  GUITAR_STRINGS,
  defaultGuitar,
  fretNote,
  fretStrings,
  noteName,
  guitarFromPreset,
  guitarPresetType,
  midiHz,
  renderGuitarNote,
} from "./guitar";
import { applyPreset } from "./presets";

const SR = 44100;

/** Fundamental by autocorrelation over a steady part of the note. */
function heardHz(data: Float32Array, near: number) {
  const start = Math.round(0.08 * SR);
  const span = Math.round(0.12 * SR);
  let best = 0;
  let bestLag = 0;
  const lo = Math.floor(SR / (near * 1.25));
  const hi = Math.ceil(SR / (near * 0.8));
  const score = (lag: number) => {
    let s = 0;
    for (let i = start; i < start + span; i++) s += data[i]! * data[i + lag]!;
    return s;
  };
  for (let lag = lo; lag <= hi; lag++) {
    const s = score(lag);
    if (s > best) {
      best = s;
      bestLag = lag;
    }
  }
  const a = score(bestLag - 1);
  const c = score(bestLag + 1);
  const shift = (a - c) / (2 * (a - 2 * best + c));
  return SR / (bestLag + shift);
}
const cents = (a: number, b: number) => 1200 * Math.log2(a / b);
const energy = (d: Float32Array, from: number, to: number) => {
  let s = 0;
  for (let i = Math.round(from * SR); i < Math.min(d.length, Math.round(to * SR)); i++)
    s += d[i]! * d[i]!;
  return s;
};
/** Share of the note's movement that is fast (a simple brightness measure). */
const brightness = (d: Float32Array) => {
  let diff = 0;
  let abs = 0;
  for (let i = 1; i < Math.min(d.length, SR); i++) {
    diff += Math.abs(d[i]! - d[i - 1]!);
    abs += Math.abs(d[i]!);
  }
  return diff / abs;
};

describe("guitars and basses", () => {
  it("offers several guitars and several bass guitars", () => {
    expect(GUITAR_MODELS.filter((m) => m.family !== "bass").length).toBeGreaterThanOrEqual(6);
    expect(GUITAR_MODELS.filter((m) => m.family === "bass").length).toBeGreaterThanOrEqual(5);
  });

  it("plays every instrument in tune, without clipping", () => {
    for (const m of GUITAR_MODELS) {
      if (m.id === "twelve" || m.id === "space") continue; // doubled octave string confuses a single-pitch reading
      for (const midi of [45, 52, 64]) {
        const g = defaultGuitar(m.id);
        const d = renderGuitarNote(g, midi, 0.8, SR);
        const want = midiHz(midi + g.octave * 12);
        let pk = 0;
        for (const v of d) pk = Math.max(pk, Math.abs(v));
        expect(pk, m.id).toBeLessThanOrEqual(0.9001);
        expect(pk, m.id).toBeGreaterThan(0.5);
        expect(Math.abs(cents(heardHz(d, want), want)), `${m.id} ${midi}`).toBeLessThan(15);
      }
    }
  });

  it("bass guitars sound an octave below the key by default", () => {
    for (const m of GUITAR_MODELS)
      expect(defaultGuitar(m.id).octave, m.id).toBe(m.family === "bass" ? -1 : 0);
  });

  it("is deterministic, so exports match what was heard", () => {
    const g = defaultGuitar("steel");
    expect(renderGuitarNote(g, 57, 0.8, SR)).toEqual(renderGuitarNote(g, 57, 0.8, SR));
  });

  it("SUSTAIN lengthens the ring and TONE brightens the string", () => {
    const base = defaultGuitar("steel");
    const short = renderGuitarNote({ ...base, sustain: 0 }, 52, 0.8, SR);
    const long = renderGuitarNote({ ...base, sustain: 1 }, 52, 0.8, SR);
    expect(long.length).toBeGreaterThan(short.length * 2);
    const dark = renderGuitarNote({ ...base, tone: 0 }, 52, 0.8, SR);
    const bright = renderGuitarNote({ ...base, tone: 1 }, 52, 0.8, SR);
    expect(brightness(bright)).toBeGreaterThan(brightness(dark) * 2);
  });

  it("every other knob changes the note", () => {
    const base = defaultGuitar("clean");
    const ref = renderGuitarNote(base, 52, 0.8, SR);
    const differs = (g: typeof base) => {
      const d = renderGuitarNote(g, 52, 0.8, SR);
      let sum = 0;
      for (let i = 0; i < SR / 2; i++) sum += Math.abs(d[i]! - ref[i]!);
      return sum / (SR / 2);
    };
    expect(differs({ ...base, pick: 1 })).toBeGreaterThan(0.02);
    expect(differs({ ...base, body: 1 })).toBeGreaterThan(0.02);
    expect(differs({ ...base, drive: 1 })).toBeGreaterThan(0.02);
    expect(renderGuitarNote({ ...base, octave: 1 }, 52, 0.8, SR).length).not.toBe(ref.length);
  });

  it("muted instruments stop sooner than ringing ones", () => {
    const tail = (id: (typeof GUITAR_MODELS)[number]["id"]) => {
      const d = renderGuitarNote(defaultGuitar(id), 52, 0.8, SR);
      return energy(d, 0.5, 5) / energy(d, 0, 0.5);
    };
    expect(tail("funk")).toBeLessThan(tail("clean") / 5);
    expect(tail("mutedbass")).toBeLessThan(tail("finger") / 5);
  });

  it("no two presets sound the same", () => {
    const prints = GUITAR_PRESETS.map((p) => {
      const g = guitarFromPreset(p.name)!;
      const d = renderGuitarNote(g, 52, 0.8, SR);
      return { name: p.name, d, g };
    });
    for (let i = 0; i < prints.length; i++)
      for (let j = i + 1; j < prints.length; j++) {
        const a = prints[i]!;
        const b = prints[j]!;
        const n = Math.min(a.d.length, b.d.length, SR);
        let diff = 0;
        for (let k = 0; k < n; k++) diff += Math.abs(a.d[k]! - b.d[k]!);
        const heard = diff / n + Math.abs(a.g.strum - b.g.strum) / 1000;
        expect(heard, `${a.name} vs ${b.name}`).toBeGreaterThan(0.01);
      }
  });

  it("loads from the preset list as a chord-playing instrument", () => {
    const names = GUITAR_PRESETS.map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
    for (const p of GUITAR_PRESETS) {
      const patch = applyPreset(p.name);
      expect(patch.guitar?.model, p.name).toBe(p.model);
      expect(patch.voiceMode).toBe("poly");
      expect(patch.arp.on).toBe(false);
    }
    expect(guitarPresetType("Guitar Nylon Classical")).toBe("Acoustic Guitar");
    expect(guitarPresetType("Guitar Clean Electric")).toBe("Electric Guitar");
    expect(guitarPresetType("Bass Guitar Slap")).toBe("Bass Guitar");
  });

  it("has a space-age guitar and a space-age bass guitar", () => {
    const space = GUITAR_MODELS.filter((m) => "look" in m && m.look === "space");
    expect(space.map((m) => m.family).sort()).toEqual(["bass", "electric"]);
  });

  it("the playable neck is tuned like a guitar (six strings) and a bass (four)", () => {
    expect(fretStrings("acoustic")).toBe(GUITAR_STRINGS);
    expect(fretStrings("bass")).toBe(BASS_STRINGS);
    expect(GUITAR_STRINGS.map((n) => noteName(n))).toEqual(["E", "A", "D", "G", "B", "E"]);
    expect(BASS_STRINGS.map((n) => noteName(n))).toEqual(["E", "A", "D", "G"]);
    // Fifth fret of the low E is the same note as the open A string; fret 12 is an octave up.
    expect(fretNote("electric", 0, 5)).toBe(fretNote("electric", 1, 0));
    expect(fretNote("bass", 3, 12)).toBe(fretNote("bass", 3, 0) + 12);
    // The bass neck sounds an octave below those keys through the patch's octave.
    expect(defaultGuitar("spacebass").octave).toBe(-1);
  });
});
