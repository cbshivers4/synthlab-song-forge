/**
 * Guitars & Basses front panel: pick the instrument, shape the string, body and playing
 * feel. Every control writes the track's patch.guitar, so presets, MIDI learn, the piano
 * roll and exports all share it. The sounds are modelled strings, never recordings.
 */
import { Button } from "@/components/ui/button";
import { Knob } from "./Knob";
import { useStudioFields } from "@/lib/synclab/store";
import {
  GUITAR_KNOBS,
  GUITAR_MODELS,
  GUITAR_PRESETS,
  defaultGuitar,
  guitarModel,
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
] as const;
const SECTIONS = [
  { id: "string", title: "STRING" },
  { id: "tone", title: "BODY & DRIVE" },
  { id: "play", title: "PLAYING" },
] as const;
/** Chord shapes for the audition buttons, as semitones above the root. */
const MAJOR = [0, 7, 12, 16, 19];
const MINOR = [0, 7, 12, 15, 19];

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
    >
      <div className="guitar-headstock">
        <strong>{model.label}</strong>
        <span>{model.hint} · modelled strings, not a recording</span>
      </div>
      <div className="grid gap-2 @2xl:grid-cols-3">
        {FAMILIES.map((f) => (
          <section key={f.id} className="guitar-section" aria-label={f.title}>
            <h4>{f.title}</h4>
            <div
              className="flex flex-wrap justify-center gap-1.5"
              role="radiogroup"
              aria-label={f.title}
            >
              {GUITAR_MODELS.filter((m) => m.family === f.id).map((m) => (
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
          Write melodies and chords in the piano roll — its Chord menu places whole chords, and
          STRUM spreads them string by string. Add an amp or pedal from Amps &amp; Pedals.
        </p>
      </div>
    </div>
  );
}
