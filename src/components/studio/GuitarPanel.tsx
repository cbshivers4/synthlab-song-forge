/**
 * Guitars & Basses front panel: pick the instrument, shape the string, body and playing
 * feel. Every control writes the track's patch.guitar, so presets, MIDI learn, the piano
 * roll and exports all share it. The sounds are modelled strings, never recordings.
 */
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Knob } from "./Knob";
import { useStudioFields } from "@/lib/synclab/store";
import {
  GUITAR_KNOBS,
  GUITAR_MODELS,
  GUITAR_PRESETS,
  FRET_COUNT,
  FRET_DOTS,
  defaultGuitar,
  fretNote,
  fretStrings,
  noteName,
  guitarModel,
  type GuitarFamily,
  type GuitarPatch,
} from "@/lib/synclab/guitar";
import { applyPreset } from "@/lib/synclab/presets";
import type { Track } from "@/lib/synclab/types";

function fmt(v: number, unit?: string) {
  if (unit === "ms") return v === 0 ? "Off" : `${Math.round(v)} ms`;
  if (unit === "s") return v < 1 ? `${Math.round(v * 1000)} ms` : `${v.toFixed(2)} s`;
  if (unit === "oct") return `${v > 0 ? "+" : ""}${Math.round(v)}`;
  return `${Math.round(v * 100)}%`;
}

const FAMILIES = [
  { id: "acoustic", title: "ACOUSTIC GUITARS" },
  { id: "electric", title: "ELECTRIC GUITARS" },
  { id: "bass", title: "BASS GUITARS" },
  { id: "space", title: "SPACE AGE" },
] as const;
const inGroup = (m: (typeof GUITAR_MODELS)[number], group: (typeof FAMILIES)[number]["id"]) =>
  "look" in m ? group === "space" : m.family === group;

const FRETS = Array.from({ length: FRET_COUNT + 1 }, (_, i) => i);

/**
 * A neck you can play: tap a fret for its note, slide across the strings to strum, tap a string
 * over the body to play it open. Notes go through previewNote/releaseNote, the same path as the
 * keys, so they sound through the channel and are recorded the same way. A string holds one
 * note at a time; strummed strings ring until the finger lifts.
 */
function GuitarNeck({
  track,
  family,
  space,
}: {
  track: Track;
  family: GuitarFamily;
  space: boolean;
}) {
  const { previewNote, releaseNote } = useStudioFields(["previewNote", "releaseNote"]);
  const strings = fretStrings(family);
  // pointer id -> string index -> { note, cell }
  const held = useRef(new Map<number, Map<number, { note: number; cell: HTMLElement }>>());
  const id = track.id;
  const release = useRef(releaseNote);
  release.current = releaseNote;

  const letGo = (pointer: number) => {
    for (const { note, cell } of held.current.get(pointer)?.values() ?? []) {
      releaseNote(id, note);
      delete cell.dataset["on"];
    }
    held.current.delete(pointer);
  };
  // Never leave a string sounding when the neck goes away or the instrument type changes.
  useEffect(() => {
    const map = held.current;
    return () => {
      for (const pointer of [...map.keys()]) {
        for (const { note } of map.get(pointer)?.values() ?? []) release.current(id, note);
        map.delete(pointer);
      }
    };
  }, [id, family]);

  const touch = (pointer: number, el: Element | null) => {
    const cell = el?.closest<HTMLElement>("[data-fret]");
    if (!cell) return;
    const string = Number(cell.dataset["string"]);
    const note = fretNote(family, string, Number(cell.dataset["fret"]));
    const mine =
      held.current.get(pointer) ?? new Map<number, { note: number; cell: HTMLElement }>();
    held.current.set(pointer, mine);
    const before = mine.get(string);
    if (before?.cell === cell) return;
    if (before) {
      releaseNote(id, before.note);
      delete before.cell.dataset["on"];
    }
    mine.set(string, { note, cell });
    cell.dataset["on"] = "true";
    previewNote(id, note, undefined, true, undefined, true);
  };

  return (
    <div
      className="guitar-neck"
      role="group"
      aria-label={family === "bass" ? "Playable bass guitar neck" : "Playable guitar neck"}
      data-family={family}
      data-look={space ? "space" : undefined}
    >
      <div className="guitar-neck-head" aria-hidden>
        {strings.map((s) => (
          <i key={s} />
        ))}
      </div>
      <div
        className="guitar-neck-board"
        style={{ "--guitar-strings": strings.length } as React.CSSProperties}
        onPointerDown={(e) => {
          if (e.button > 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          touch(e.pointerId, document.elementFromPoint(e.clientX, e.clientY));
        }}
        onPointerMove={(e) => {
          if (held.current.has(e.pointerId))
            touch(e.pointerId, document.elementFromPoint(e.clientX, e.clientY));
        }}
        onPointerUp={(e) => letGo(e.pointerId)}
        onPointerCancel={(e) => letGo(e.pointerId)}
        onLostPointerCapture={(e) => letGo(e.pointerId)}
      >
        <div className="guitar-neck-body" aria-hidden>
          <span />
          <span />
        </div>
        {[...strings.keys()].reverse().map((string) => (
          <div
            key={string}
            className="guitar-neck-string"
            style={
              {
                "--string-size": `${1 + (strings.length - 1 - string) * 0.55}px`,
              } as React.CSSProperties
            }
          >
            {FRETS.map((fret) => {
              const note = fretNote(family, string, fret);
              return (
                <button
                  key={fret}
                  type="button"
                  data-string={string}
                  data-fret={fret}
                  data-open={fret === 0 || undefined}
                  aria-label={`${noteName(fretNote(family, string, 0))} string, ${fret === 0 ? "open" : `fret ${fret}`}, ${noteName(note)}`}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return;
                    e.preventDefault();
                    if (!e.repeat) previewNote(id, note, 1.2);
                  }}
                >
                  <span>{noteName(note)}</span>
                </button>
              );
            })}
            <button
              type="button"
              data-string={string}
              data-fret={0}
              data-pluck
              tabIndex={-1}
              aria-label={`Pluck open ${noteName(fretNote(family, string, 0))} string`}
            />
          </div>
        ))}
        <div className="guitar-neck-numbers" aria-hidden>
          {FRETS.map((fret) => (
            <span key={fret} data-dot={FRET_DOTS.some((d) => d === fret) || undefined}>
              {fret === 0 ? "OPEN" : fret}
            </span>
          ))}
          <span>STRUM</span>
        </div>
      </div>
    </div>
  );
}
const SECTIONS = [
  { id: "string", title: "STRING" },
  { id: "tone", title: "BODY & DRIVE" },
  { id: "play", title: "PLAYING" },
] as const;
/** Chord shapes for the audition buttons, as semitones above the root. */
const MAJOR = [0, 7, 12, 16, 19];
const MINOR = [0, 7, 12, 15, 19];

/** The playable neck for a guitar channel, matching its instrument (six strings, or four for a bass). */
export function GuitarNeckFor({ track }: { track: Track }) {
  const model = guitarModel(track.patch?.guitar?.model ?? "steel");
  return (
    <GuitarNeck
      track={track}
      family={model.family}
      space={"look" in model && model.look === "space"}
    />
  );
}

export function GuitarPanel({ track }: { track: Track }) {
  const { updatePatch, previewNote, loadPreset } = useStudioFields([
    "updatePatch",
    "previewNote",
    "loadPreset",
  ]);
  const saved = track.patch?.guitar;
  const g: GuitarPatch = { ...defaultGuitar(saved?.model), ...(saved ?? {}) };
  const model = guitarModel(g.model);
  const bass = model.family === "bass";
  const space = "look" in model && model.look === "space";
  const set = (p: Partial<GuitarPatch>) => updatePatch(track.id, { guitar: { ...g, ...p } });
  const root = bass ? 52 : 52;

  const choose = (id: GuitarPatch["model"]) => {
    const preset = GUITAR_PRESETS.find((p) => p.model === id && !p.set);
    if (!preset) return;
    loadPreset(track.id, preset.name);
    previewNote(track.id, root, 1.2, false, applyPreset(preset.name));
  };
  const hear = (shape: number[]) => {
    for (const semis of shape) previewNote(track.id, root + semis, 1.6, false);
  };

  return (
    <div
      className="guitar-panel space-y-3"
      aria-label="Guitars and Basses"
      data-family={model.family}
      data-look={space ? "space" : undefined}
    >
      <div className="guitar-headstock">
        <strong>{model.label}</strong>
        <span>{model.hint} · modelled strings, not a recording</span>
      </div>
      <GuitarNeck track={track} family={model.family} space={space} />
      <div className="grid gap-2 @2xl:grid-cols-4">
        {FAMILIES.map((f) => (
          <section key={f.id} className="guitar-section" aria-label={f.title}>
            <h4>{f.title}</h4>
            <div
              className="flex flex-wrap justify-center gap-1.5"
              role="radiogroup"
              aria-label={f.title}
            >
              {GUITAR_MODELS.filter((m) => inGroup(m, f.id)).map((m) => (
                <Button
                  key={m.id}
                  type="button"
                  size="sm"
                  role="radio"
                  aria-checked={g.model === m.id}
                  variant={g.model === m.id ? "default" : "secondary"}
                  className="min-h-10"
                  title={m.hint}
                  onClick={() => choose(m.id)}
                >
                  {m.label}
                </Button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="grid gap-2 @2xl:grid-cols-3">
        {SECTIONS.map((s) => (
          <section key={s.id} className="guitar-section" aria-label={s.title}>
            <h4>{s.title}</h4>
            <div className="flex flex-wrap justify-center gap-x-2 gap-y-3">
              {GUITAR_KNOBS.filter((k) => k.group === s.id).map((k) => (
                <Knob
                  key={k.id}
                  label={k.label}
                  min={k.min}
                  max={k.max}
                  step={k.step}
                  value={g[k.id]}
                  defaultValue={defaultGuitar(g.model)[k.id]}
                  format={(v) => fmt(v, "unit" in k ? k.unit : undefined)}
                  midiTarget={{ id: track.id, param: `synth:guitar:${k.id}` }}
                  onChange={(v) => set({ [k.id]: v } as Partial<GuitarPatch>)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" className="min-h-10" onClick={() => hear([0])}>
          Hear a note
        </Button>
        <Button type="button" variant="secondary" className="min-h-10" onClick={() => hear(MAJOR)}>
          Hear a major chord
        </Button>
        <Button type="button" variant="secondary" className="min-h-10" onClick={() => hear(MINOR)}>
          Hear a minor chord
        </Button>
        <p className="guitar-tip">
          Tap a fret to play it, slide across the strings to strum. Write melodies and chords in the
          piano roll — its Chord menu places whole chords, and STRUM spreads them string by string.
          Add an amp or pedal from Amps &amp; Pedals.
        </p>
      </div>
    </div>
  );
}
