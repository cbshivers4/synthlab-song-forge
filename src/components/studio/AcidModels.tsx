import { useStudioFields } from "@/lib/synclab/store";
import {
  ACID_MODEL_SOUNDS,
  acidConnection,
  acidModelPatch,
  acidRange,
} from "@/lib/synclab/acid-models";
import type {
  EnvelopeParams,
  ModDest,
  ModSource,
  OscWave,
  SynthPatch,
  Track,
} from "@/lib/synclab/types";
import { wakePatch } from "@/lib/synclab/synth-wake";
import { Knob } from "./Knob";
import { PresetNavigator } from "./PresetNavigator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const button =
  "min-h-10 rounded border border-border bg-surface px-3 py-2 text-sm font-bold text-foreground";

/** Convenience controls over the same saved patch used by keys, MIDI, the timeline and export. */
export function AcidModels({ track }: { track: Track }) {
  const { updatePatch } = useStudioFields(["updatePatch"]);
  const p = track.patch;
  if (!p) return null;
  const model = p.acidModel;
  const sh = model === "sh101";
  const set = (edit: Partial<SynthPatch>) => updatePatch(track.id, wakePatch(p, edit));
  const load = (m: "sh101" | "ms20", n = 0) => updatePatch(track.id, acidModelPatch(p, m, n));
  const osc = (i: number, edit: Partial<SynthPatch["oscillators"][number]>) =>
    set({ oscillators: p.oscillators.map((o, j) => (j === i ? { ...o, ...edit } : o)) });
  const dial = (
    label: string,
    value: number,
    onChange: (v: number) => void,
    min = 0,
    max = 1,
    step = 0.01,
    unit = "",
  ) => (
    <Knob
      key={label}
      label={label}
      value={value}
      onChange={onChange}
      min={min}
      max={max}
      step={step}
      unit={unit}
      size={52}
    />
  );
  const env = (key: "amp" | "filterEnv" | "modEnv", title: string) => {
    const e = p[key] ?? { attack: 0.01, decay: 0.3, sustain: 0.2, release: 0.2 };
    return (
      <section className="space-y-2 rounded border border-border bg-surface p-3" aria-label={title}>
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        <div className="flex flex-wrap gap-3">
          {(["attack", "decay", "sustain", "release"] as const).map((stage) => (
            <Knob
              key={stage}
              label={stage.toUpperCase()}
              ariaLabel={`${title} ${stage}`}
              shape="fader"
              size={48}
              value={e[stage]}
              min={stage === "sustain" ? 0 : 0.001}
              max={stage === "sustain" ? 1 : 4}
              step={stage === "sustain" ? 0.01 : 0.001}
              unit={stage === "sustain" ? "" : "s"}
              onChange={(v) => set({ [key]: { ...e, [stage]: v } as EnvelopeParams })}
            />
          ))}
        </div>
      </section>
    );
  };
  const connection = (label: string, source: ModSource, dest: ModDest) => {
    const r = p.modMatrix?.find((x) => x.id === `acid-model:${source}:${dest}`);
    return dial(
      label,
      r?.on ? r.amount : 0,
      (v) => set({ modMatrix: acidConnection(p, source, dest, v) }),
      -1,
      1,
    );
  };
  const f2 = p.filter2 ?? {
    on: false,
    type: "highpass" as const,
    cutoff: 70,
    resonance: 1,
    routing: "series" as const,
  };
  const lfo = p.lfos[0];
  const sounds: string[] = model ? [...ACID_MODEL_SOUNDS[model]] : [];
  const current = sounds.find((s) => p.name.endsWith(s)) ?? "Custom";
  return (
    <div
      className="space-y-3 p-2 text-foreground"
      role="region"
      aria-label="Acid Bass classic models"
    >
      <h2 className="text-base font-bold">CLASSIC MODELS</h2>
      <p className="text-sm">
        Modelled functions, not identical hardware. Loading a setup changes the sound, not your
        notes or 303 patterns.
      </p>
      <div className="flex flex-wrap gap-2">
        <button className={button} type="button" aria-pressed={sh} onClick={() => load("sh101")}>
          SH-101-style setup
        </button>
        <button
          className={button}
          type="button"
          aria-pressed={model === "ms20"}
          onClick={() => load("ms20")}
        >
          MS-20-style setup
        </button>
      </div>
      {model && (
        <>
          <div className="flex flex-wrap items-center gap-2 rounded border border-border bg-surface p-2">
            <strong>{sh ? "SH-101 STYLE" : "MS-20 STYLE"}</strong>
            <PresetNavigator
              label="classic model preset"
              options={sounds}
              current={current}
              onSelect={(s) => load(model, sounds.indexOf(s))}
              favScope={`acid-model:${model}`}
            >
              <Select value={current} onValueChange={(s) => load(model, sounds.indexOf(s))}>
                <SelectTrigger aria-label="Classic model preset" className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {sounds.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </PresetNavigator>
            <span className="text-xs">Your usual Save preset button keeps your edited sound.</span>
          </div>
          <section
            className="space-y-3 rounded border border-border bg-surface p-3"
            aria-label="Classic oscillator mixer"
          >
            <h3 className="text-sm font-bold">{sh ? "VCO · SOURCE MIXER" : "VCO 1 / VCO 2"}</h3>
            <div className="flex flex-wrap items-start gap-4">
              {dial(
                "RANGE",
                p.oscillators[0]?.octave ?? 0,
                (v) => set({ oscillators: acidRange(p, v) }),
                -2,
                2,
                1,
                "oct",
              )}
              {p.oscillators.map((o, i) => (
                <div
                  key={i}
                  className="flex flex-wrap items-start gap-3 rounded border border-border p-2"
                >
                  {!sh && (
                    <label className="flex w-36 flex-col gap-1 text-sm font-bold">
                      VCO {i + 1} WAVE
                      <Select value={o.wave} onValueChange={(v) => osc(i, { wave: v as OscWave })}>
                        <SelectTrigger aria-label={`VCO ${i + 1} waveform`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(i === 0
                            ? ["triangle", "sawtooth", "pulse", "noise"]
                            : ["sawtooth", "square", "pulse"]
                          ).map((w) => (
                            <SelectItem key={w} value={w}>
                              {w.toUpperCase()}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                  )}
                  {dial(
                    sh ? ["SAW LEVEL", "PULSE LEVEL", "SUB LEVEL"][i]! : `VCO ${i + 1} LEVEL`,
                    o.level,
                    (v) => osc(i, { level: v }),
                  )}
                  {(o.wave === "pulse" || (sh && i === 1)) &&
                    dial(
                      `PULSE WIDTH ${sh ? "" : i + 1}`.trim(),
                      o.pulseWidth ?? 0.5,
                      (v) => osc(i, { pulseWidth: v, wave: "pulse" }),
                      0.05,
                      0.95,
                    )}
                  {(!sh || i === 2) &&
                    dial(
                      sh ? "SUB OCTAVE" : `VCO ${i + 1} OCTAVE`,
                      o.octave,
                      (v) => osc(i, { octave: v }),
                      -4,
                      2,
                      1,
                      "oct",
                    )}
                  {!sh && i === 1 && (
                    <>
                      {dial(
                        "VCO 2 TUNE",
                        o.semitone,
                        (v) => osc(i, { semitone: v }),
                        -12,
                        12,
                        1,
                        "st",
                      )}
                      {dial(
                        "VCO 2 FINE",
                        o.fine ?? 0,
                        (v) => osc(i, { fine: v }),
                        -100,
                        100,
                        1,
                        "ct",
                      )}
                      <button
                        className={`${button} synth-light-switch`}
                        type="button"
                        aria-pressed={!!o.ring}
                        onClick={() => osc(i, { ring: !o.ring })}
                      >
                        RING MOD {o.ring ? "ON" : "OFF"}
                      </button>
                    </>
                  )}
                </div>
              ))}
              {dial("NOISE LEVEL", p.noise, (v) => set({ noise: v }))}
              {dial("PORTAMENTO", p.glide, (v) => set({ glide: v }), 0, 1, 0.01, "s")}
              <button
                className={button}
                type="button"
                aria-pressed={p.glideMode === "legato"}
                onClick={() => set({ glideMode: p.glideMode === "legato" ? "always" : "legato" })}
              >
                {p.glideMode === "legato" ? "AUTO GLIDE" : "ALWAYS GLIDE"}
              </button>
            </div>
          </section>
          <section
            className="space-y-2 rounded border border-border bg-surface p-3"
            aria-label="Classic filters"
          >
            <h3 className="text-sm font-bold">
              {sh ? "VCF · LOW-PASS FILTER" : "HIGH-PASS / LOW-PASS FILTERS"}
            </h3>
            <div className="flex flex-wrap gap-3">
              {!sh && (
                <>
                  {dial(
                    "HP CUTOFF",
                    f2.cutoff,
                    (v) => set({ filter2: { ...f2, cutoff: v } }),
                    40,
                    12000,
                    10,
                    "Hz",
                  )}
                  {dial(
                    "HP PEAK",
                    f2.resonance,
                    (v) => set({ filter2: { ...f2, resonance: v } }),
                    0,
                    18,
                    0.1,
                  )}
                </>
              )}
              {dial("LP CUTOFF", p.cutoff, (v) => set({ cutoff: v }), 40, 16000, 10, "Hz")}
              {dial("LP PEAK", p.resonance, (v) => set({ resonance: v }), 0, 18, 0.1)}
              {dial(
                "ENV DEPTH",
                p.filterEnv.amount,
                (v) => set({ filterEnv: { ...p.filterEnv, amount: v } }),
                -6000,
                6000,
                10,
                "Hz",
              )}
              {dial("KEY FOLLOW", p.keyTracking ?? 0, (v) => set({ keyTracking: v }))}
              {dial("DRIVE", p.drive, (v) => set({ drive: v }))}
            </div>
          </section>
          <div className="grid gap-3 @3xl:grid-cols-2">
            {env("amp", "AMPLIFIER ENVELOPE")}
            {env("filterEnv", "FILTER ENVELOPE")}
            {!sh && env("modEnv", "PATCH ENVELOPE")}
          </div>
          <section
            className="space-y-2 rounded border border-border bg-surface p-3"
            aria-label="Classic modulation patching"
          >
            <h3 className="text-sm font-bold">
              {sh ? "MODULATOR" : "MODULATION GENERATOR · PATCH CONNECTIONS"}
            </h3>
            <p className="text-xs">
              Connections, ring switching and envelope changes apply to new notes. No external CV,
              signal processor or self-oscillating hardware circuit is emulated. Pulse width is
              manual.
            </p>
            <div className="flex flex-wrap items-start gap-3">
              {lfo && (
                <>
                  {dial(
                    "MG RATE",
                    lfo.rate,
                    (v) => set({ lfos: p.lfos.map((x, i) => (i === 0 ? { ...x, rate: v } : x)) }),
                    0.1,
                    30,
                    0.1,
                    "Hz",
                  )}
                  <label className="flex w-36 flex-col gap-1 text-sm font-bold">
                    MG WAVE
                    <Select
                      value={lfo.wave}
                      onValueChange={(v) =>
                        set({
                          lfos: p.lfos.map((x, i) =>
                            i === 0 ? { ...x, wave: v as typeof x.wave } : x,
                          ),
                        })
                      }
                    >
                      <SelectTrigger aria-label="MG waveform">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {["sine", "triangle", "sawtooth", "square"].map((w) => (
                          <SelectItem key={w} value={w}>
                            {w.toUpperCase()}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </label>
                </>
              )}
              {connection("MG → PITCH", "lfo1", "pitch")}
              {connection("MG → LP", "lfo1", "cutoff")}
              {!sh && (
                <>
                  {connection("MG → HP", "lfo1", "cutoff2")}
                  {connection("EG → PITCH", "modEnv", "pitch")}
                  {connection("EG → HP", "modEnv", "cutoff2")}
                  {connection("EG → LP", "modEnv", "cutoff")}
                </>
              )}
            </div>
          </section>
          {sh && (
            <section
              className="space-y-2 rounded border border-border bg-surface p-3"
              aria-label="Classic arpeggiator"
            >
              <h3 className="text-sm font-bold">ARPEGGIO</h3>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  className={`${button} synth-light-switch`}
                  type="button"
                  aria-pressed={p.arp.on}
                  onClick={() => set({ arp: { ...p.arp, on: !p.arp.on } })}
                >
                  ARPEGGIO {p.arp.on ? "ON" : "OFF"}
                </button>
                {(["up", "down", "updown"] as const).map((d) => (
                  <button
                    className={button}
                    type="button"
                    key={d}
                    aria-pressed={p.arp.direction === d}
                    onClick={() => set({ arp: { ...p.arp, direction: d } })}
                  >
                    {d === "updown" ? "UP & DOWN" : d.toUpperCase()}
                  </button>
                ))}
                {dial(
                  "ARP RATE",
                  p.arp.rate,
                  (v) => set({ arp: { ...p.arp, rate: v } }),
                  0.25,
                  4,
                  0.25,
                  "steps",
                )}
                {dial("ARP GATE", p.arp.gate, (v) => set({ arp: { ...p.arp, gate: v } }), 0.1, 1)}
              </div>
              <p className="text-xs">
                Use the shared HOLD button for held keys; use 303 Sequencer / SEQ or the piano roll
                for patterns. This does not add the SH-101’s original 100-note sequencer.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}
