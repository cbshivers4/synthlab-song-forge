import { useRef, useState } from "react";
import { useStepLights } from "./use-step-lights";
import { useStudioFields } from "@/lib/synclab/store";
import {
  acidSequenceOf,
  acidStepOffsets,
  applyAcidSequence,
  emptyAcidPattern,
  type AcidPattern,
  type AcidStep,
} from "@/lib/synclab/acid-pattern";
import type { Track } from "@/lib/synclab/types";
import { Knob } from "./Knob";

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const noteName = (p: number) => `${NAMES[p % 12]}${Math.floor(p / 12) - 1}`;
const slotName = (n: number) => `${String.fromCharCode(65 + Math.floor(n / 8))}${(n % 8) + 1}`;

/** One editor, one track and the existing song clock on both layouts. */
export function AcidSequencer({ track }: { track: Track }) {
  const { updateTrack, updatePatch, previewNote, transport, togglePlay } = useStudioFields([
    "updateTrack",
    "updatePatch",
    "previewNote",
    "transport",
    "togglePlay",
  ]);
  const rootRef = useRef<HTMLDivElement>(null);
  useStepLights(rootRef, transport.playing);
  const [cursor, setCursor] = useState(0);
  const [octave, setOctave] = useState(2);
  const [bank, setBank] = useState(Math.floor((track.acidSequence?.selected ?? 0) / 8));
  const [mode, setMode] = useState<"step" | "pitch" | "time">("step");
  const [copied, setCopied] = useState<AcidPattern | null>(null);
  const sequence = acidSequenceOf(track);
  const pattern = sequence.patterns[sequence.selected] ?? emptyAcidPattern();
  const pos = Math.min(cursor, pattern.length - 1);
  const selected = pattern.steps[pos]!;
  const patch = track.patch;
  if (!patch) return null;
  const commitSequence = (next: typeof sequence) =>
    updateTrack(track.id, applyAcidSequence(track, next));
  const commit = (next: AcidPattern) => {
    const patterns = [...sequence.patterns];
    patterns[sequence.selected] = next;
    commitSequence({ ...sequence, patterns });
  };
  const edit = (p: Partial<AcidStep>) =>
    commit({ ...pattern, steps: pattern.steps.map((s, i) => (i === pos ? { ...s, ...p } : s)) });
  const advance = () => setCursor((pos + 1) % pattern.length);
  const writeTime = (gate: AcidStep["gate"]) => {
    edit({ gate });
    if (mode === "time") advance();
  };
  const writeNote = (semi: number) => {
    const pitch = (octave + 1) * 12 + semi;
    previewNote(track.id, pitch, undefined, false);
    edit({ pitch, ...(mode === "step" ? { gate: "note" as const } : {}) });
    advance();
  };
  const btn = (active = false) =>
    `min-h-9 rounded border px-2 py-1 font-mono text-xs font-bold ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-foreground"}`;
  const tone = (change: Parameters<typeof updatePatch>[1]) => updatePatch(track.id, change);
  const oscillator = patch.oscillators[0];
  const wave = (value: "sawtooth" | "square") =>
    tone({
      oscillators: patch.oscillators.map((o, i) => (i === 0 ? { ...o, on: true, wave: value } : o)),
    });

  return (
    <div
      ref={rootRef}
      className="acid-sequencer space-y-3 rounded-md border border-border bg-surface/70 p-3"
      role="region"
      aria-label="303-style Acid Bass"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-mono text-sm font-bold text-foreground">303-STYLE BASS LINE</h3>
        <span className="text-xs text-foreground">Modelled sound · shared song playback</span>
        <button type="button" className={btn(transport.playing)} onClick={togglePlay}>
          {transport.playing ? "STOP SONG" : "PLAY SONG"}
        </button>
      </div>
      <div
        className="flex flex-wrap items-center gap-3 rounded border border-border bg-surface p-2"
        role="group"
        aria-label="303 tone controls"
      >
        <div className="flex flex-col gap-1">
          <button
            type="button"
            className={btn(oscillator?.wave === "sawtooth")}
            aria-pressed={oscillator?.wave === "sawtooth"}
            onClick={() => wave("sawtooth")}
          >
            SAW
          </button>
          <button
            type="button"
            className={btn(oscillator?.wave === "square")}
            aria-pressed={oscillator?.wave === "square"}
            onClick={() => wave("square")}
          >
            SQUARE
          </button>
        </div>
        <Knob
          label="TUNING"
          midiTarget={{ id: track.id, param: "synth:master:tune" }}
          value={patch.master?.tune ?? 0}
          min={-100}
          max={100}
          step={1}
          unit="ct"
          size={48}
          onChange={(v) => tone({ master: { level: patch.master?.level ?? 1, tune: v } })}
        />
        <Knob
          label="CUTOFF"
          value={patch.cutoff}
          min={40}
          max={12000}
          step={10}
          unit="Hz"
          size={48}
          midiTarget={{ id: track.id, param: "synth:cutoff" }}
          onChange={(v) => tone({ cutoff: v })}
        />
        <Knob
          label="RESONANCE"
          value={patch.resonance}
          min={0}
          max={30}
          step={0.1}
          size={48}
          midiTarget={{ id: track.id, param: "synth:resonance" }}
          onChange={(v) => tone({ resonance: v })}
        />
        <Knob
          label="ENV MOD"
          midiTarget={{ id: track.id, param: "synth:filterEnv:amount" }}
          value={patch.filterEnv.amount}
          min={0}
          max={6000}
          step={50}
          size={48}
          onChange={(v) => tone({ filterEnv: { ...patch.filterEnv, amount: v } })}
        />
        <Knob
          label="DECAY"
          midiTarget={{ id: track.id, param: "synth:filterEnv:decay" }}
          value={patch.filterEnv.decay}
          min={0.03}
          max={2}
          step={0.01}
          unit="s"
          size={48}
          onChange={(v) =>
            tone({ filterEnv: { ...patch.filterEnv, decay: v }, amp: { ...patch.amp, decay: v } })
          }
        />
        <Knob
          label="ACCENT"
          midiTarget={{ id: track.id, param: "synth:acidTone:accent" }}
          ariaLabel="Accent amount"
          value={patch.acidTone?.accent ?? 0}
          size={48}
          onChange={(v) => tone({ acidTone: { accent: v } })}
        />
        <Knob
          label="VOLUME"
          midiTarget={{ id: track.id, param: "synth:master:level" }}
          value={patch.master?.level ?? 1}
          min={0}
          max={1.5}
          size={48}
          onChange={(v) => tone({ master: { tune: patch.master?.tune ?? 0, level: v } })}
        />
        <button
          type="button"
          className={btn()}
          onClick={() =>
            tone({
              oscillators: patch.oscillators.map((o, i) => ({
                ...o,
                on: i === 0,
                ...(i === 0 ? { wave: "sawtooth" as const, level: 1 } : {}),
              })),
              noise: 0,
              voiceMode: "mono",
              unison: { voices: 1, detune: 0, width: 0 },
              filterType: "lowpass",
              cutoff: 520,
              resonance: 12,
              acidTone: { accent: 0.5 },
              amp: { attack: 0.002, decay: 0.25, sustain: 0.65, release: 0.04 },
              filterEnv: { attack: 0.001, decay: 0.25, sustain: 0, release: 0.04, amount: 3200 },
              arp: { ...patch.arp, on: false },
            })
          }
        >
          CLASSIC SETUP
        </button>
      </div>
      <div className="flex flex-wrap gap-1" role="group" aria-label="Pattern banks">
        {Array.from({ length: 8 }, (_, b) => (
          <button
            key={b}
            type="button"
            className={btn(bank === b)}
            aria-pressed={bank === b}
            onClick={() => setBank(b)}
          >
            BANK {String.fromCharCode(65 + b)}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Pattern memories">
        {Array.from({ length: 8 }, (_, i) => {
          const slot = bank * 8 + i;
          return (
            <button
              key={slot}
              type="button"
              className={btn(sequence.selected === slot)}
              aria-label={`Pattern ${slotName(slot)}`}
              aria-pressed={sequence.selected === slot}
              onClick={() => {
                commitSequence({ ...sequence, selected: slot, chained: false });
                setCursor(0);
              }}
            >
              {slotName(slot)}
              {sequence.patterns[slot]?.steps.some((s) => s.gate === "note") ? " •" : ""}
            </button>
          );
        })}
        <button type="button" className={btn()} onClick={() => setCopied(structuredClone(pattern))}>
          COPY PATTERN
        </button>
        <button
          type="button"
          className={btn()}
          disabled={!copied}
          onClick={() => {
            if (copied) commit(structuredClone(copied));
          }}
        >
          PASTE PATTERN
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-xs font-bold">
          {slotName(sequence.selected)} · {pattern.length} STEPS · STEP {pos + 1}
        </span>
        <button
          type="button"
          className={btn()}
          aria-label="Shorter acid pattern"
          disabled={pattern.length <= 1}
          onClick={() => commit({ ...pattern, length: pattern.length - 1 })}
        >
          −
        </button>
        <button
          type="button"
          className={btn()}
          aria-label="Longer acid pattern"
          disabled={pattern.length >= 16}
          onClick={() => commit({ ...pattern, length: pattern.length + 1 })}
        >
          +
        </button>
        {(["step", "pitch", "time"] as const).map((m) => (
          <button
            key={m}
            type="button"
            className={btn(mode === m)}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
          >
            {m.toUpperCase()} WRITE
          </button>
        ))}
      </div>
      <p className="text-xs text-foreground">
        {mode === "pitch"
          ? "Write pitches first, then TIME WRITE for notes, ties and rests."
          : mode === "time"
            ? "NOTE, TIE or REST writes timing and advances one step."
            : "Pick a step or play a note key. Accent and slide belong to that step."}
      </p>
      <div className="grid grid-cols-8 gap-1 @xl:grid-cols-16">
        {pattern.steps.map((s, i) => (
          <button
            key={i}
            type="button"
            data-step-index={i}
            data-step-period={track.steps}
            data-step-offsets={acidStepOffsets(sequence).join(",") || "-"}
            aria-label={`Step ${i + 1}${s.gate === "note" ? ` ${noteName(s.pitch)}` : ` ${s.gate}`}`}
            aria-pressed={pos === i}
            disabled={i >= pattern.length}
            onClick={() => setCursor(i)}
            className={`acid-step flex min-h-14 flex-col items-center rounded border p-1 font-mono text-xs ${pos === i ? "border-primary bg-surface-2" : "border-border bg-surface"} text-foreground disabled:opacity-30`}
          >
            <span>{i + 1}</span>
            <strong>
              {s.gate === "note" ? noteName(s.pitch) : s.gate === "tie" ? "TIE" : "—"}
            </strong>
            <span>
              {s.accent ? "A" : "·"} {s.slide ? "S" : "·"}
            </span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        <button
          type="button"
          className={btn(selected.gate === "note")}
          onClick={() => writeTime("note")}
        >
          NOTE
        </button>
        <button
          type="button"
          className={btn(selected.gate === "rest")}
          onClick={() => writeTime("rest")}
        >
          REST
        </button>
        <button
          type="button"
          className={btn(selected.gate === "tie")}
          onClick={() => writeTime("tie")}
        >
          TIE
        </button>
        <button
          type="button"
          className={btn(selected.accent)}
          aria-pressed={selected.accent}
          onClick={() => edit({ accent: !selected.accent })}
        >
          ACCENT STEP
        </button>
        <button
          type="button"
          className={btn(selected.slide)}
          aria-pressed={selected.slide}
          onClick={() => edit({ slide: !selected.slide })}
        >
          SLIDE
        </button>
        <button
          type="button"
          className={btn()}
          onClick={() => edit({ pitch: Math.max(0, selected.pitch - 12) })}
        >
          NOTE OCT −
        </button>
        <button
          type="button"
          className={btn()}
          onClick={() => edit({ pitch: Math.min(127, selected.pitch + 12) })}
        >
          NOTE OCT +
        </button>
        {([-1, 1] as const).map((d) => (
          <button
            key={d}
            type="button"
            className={btn()}
            onClick={() =>
              commit({
                ...pattern,
                steps: pattern.steps.map((s) => ({
                  ...s,
                  pitch: Math.max(0, Math.min(127, s.pitch + d)),
                })),
              })
            }
          >
            TRANSPOSE {d < 0 ? "−" : "+"}
          </button>
        ))}
        <button
          type="button"
          className={btn()}
          onClick={() => commit({ ...emptyAcidPattern(), length: pattern.length })}
        >
          CLEAR PATTERN
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          className={btn()}
          onClick={() => setOctave((o) => Math.max(0, o - 1))}
        >
          OCT −
        </button>
        <span className="px-2 font-mono text-xs">C{octave}</span>
        <button
          type="button"
          className={btn()}
          onClick={() => setOctave((o) => Math.min(7, o + 1))}
        >
          OCT +
        </button>
        {Array.from({ length: 13 }, (_, semi) => (
          <button
            key={semi}
            type="button"
            aria-label={`Write ${noteName((octave + 1) * 12 + semi)}`}
            disabled={mode === "time"}
            onClick={() => writeNote(semi)}
            className={`h-11 w-9 rounded border border-border font-mono text-xs font-bold ${NAMES[semi % 12]!.includes("#") ? "bg-surface-2 text-foreground" : "bg-foreground text-background"}`}
          >
            {NAMES[semi % 12]}
          </button>
        ))}
      </div>
      <div
        className="space-y-2 rounded border border-border bg-surface p-2"
        role="group"
        aria-label="Pattern chain"
      >
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            className={btn()}
            disabled={sequence.chain.length >= 64}
            onClick={() =>
              commitSequence({ ...sequence, chain: [...sequence.chain, sequence.selected] })
            }
          >
            ADD {slotName(sequence.selected)} TO CHAIN
          </button>
          <button
            type="button"
            className={btn(sequence.chained)}
            disabled={!sequence.chain.length}
            aria-pressed={sequence.chained}
            onClick={() => commitSequence({ ...sequence, chained: !sequence.chained })}
          >
            {sequence.chained ? "CHAIN ON" : "CHAIN OFF"}
          </button>
          <button
            type="button"
            className={btn()}
            disabled={!sequence.chain.length}
            onClick={() =>
              commitSequence({
                ...sequence,
                chain: sequence.chain.slice(0, -1),
                chained: sequence.chain.length > 1 && sequence.chained,
              })
            }
          >
            REMOVE LAST
          </button>
          <button
            type="button"
            className={btn()}
            disabled={!sequence.chain.length}
            onClick={() => commitSequence({ ...sequence, chain: [], chained: false })}
          >
            CLEAR CHAIN
          </button>
        </div>
        <p className="break-words font-mono text-xs text-foreground">
          {sequence.chain.length ? sequence.chain.map(slotName).join(" → ") : "No chain yet"}
        </p>
      </div>
      <p className="text-xs text-foreground">
        64 memories · Save your project to keep them. Ties extend the previous note; a first-step
        tie is silent. Slides join adjacent notes inside the sequence, not across its loop boundary.
        Existing sound controls remain available.
      </p>
    </div>
  );
}
