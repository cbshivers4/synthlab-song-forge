import { Fragment, useMemo, useState, type ReactNode } from "react";
import { wakePatch } from "@/lib/synclab/synth-wake";
import { SkinControls, skinBackground, useImageDrop } from "@/components/studio/SkinControls";
import { useSkin } from "@/lib/synclab/skins";
import { Cable, ChevronLeft, MoreHorizontal, Piano, Plus, Save, Star, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PianoRoll } from "./PianoRoll";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsMobile } from "@/hooks/use-mobile";
import { FitToBox } from "./FitToBox";
import { Keyboard } from "./Keyboard";
import { TouchSynth } from "./TouchSynth";
import { SynthLfoControls } from "./SynthLfoControls";
import { SynthXYPad } from "./SynthXYPad";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DEFAULT_LPG, DEFAULT_MASTER, DEFAULT_WAVEFOLDER } from "@/lib/synclab/voice-shape";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Knob } from "./Knob";
import { useStudio } from "@/lib/synclab/store";
import { SYNTH_PRESETS, defaultPatch, applyPreset } from "@/lib/synclab/presets";
import { presetBrowserIndex, presetMatchesSynth } from "@/lib/synclab/preset-categories";
import { PresetBrowser } from "./PresetBrowser";
import { initModularPatch } from "@/lib/synclab/modular";
import type {
  EnvelopeParams,
  ModDest,
  ModSource,
  OscWave,
  SynthPatch,
  Track,
} from "@/lib/synclab/types";
import { uid } from "@/lib/synclab/presets";
import { toast } from "sonner";
import { MidiLearnStrip } from "./MidiLearn";
import { PitchWheels } from "./PitchWheels";
import { ModularSynth } from "./ModularSynth";
import { GranularSynth } from "./GranularSynth";
import { GuitarNeckFor, GuitarPanel } from "./GuitarPanel";
import { defaultGuitar } from "@/lib/synclab/guitar";
import { GRANULAR_PRESET_TYPES, defaultGranular } from "@/lib/synclab/granular";
import { AcidSequencer } from "./AcidSequencer";
import { AcidModels } from "./AcidModels";
import { PresetNavigator } from "./PresetNavigator";
import { HardwareBypass } from "./HardwareBypass";
import { EffectScroll } from "./EffectScroll";
import { SynthHoldButton } from "./SynthHoldButton";
import { FavoritePresetKeys } from "./FavoritePresetKeys";
import { ARP_NOTE_PATTERNS, ARP_RHYTHMS } from "@/lib/synclab/arp-pattern";
import { PIANO_MODELS, type PianoModel } from "@/lib/synclab/piano-voice";
import { InstrumentChannelLevel } from "./InstrumentChannelLevel";

const WAVES: OscWave[] = ["sine", "triangle", "sawtooth", "square", "pulse", "noise", "wavetable"];

const MOD_SOURCES: ModSource[] = [
  "lfo1",
  "lfo2",
  "lfo3",
  "modEnv",
  "velocity",
  "keytrack",
  "random",
  "macro1",
  "macro2",
  "macro3",
  "macro4",
];

const MOD_DESTS: ModDest[] = [
  "pitch",
  "cutoff",
  "cutoff2",
  "resonance",
  "level",
  "pan",
  "pulseWidth",
  "morph",
  "fmAmount",
  "unisonDetune",
];

/** Destinations WebAudio can only set once per note, so only fixed sources move them. */
const FIXED_ONLY: ModDest[] = ["pulseWidth", "morph", "fmAmount", "unisonDetune"];

function EnvelopeGraph({ env }: { env: EnvelopeParams }) {
  const total = env.attack + env.decay + 0.6 + env.release || 1;
  const x = (t: number) => 4 + (t / total) * 92;
  const a = x(env.attack);
  const d = a + x(env.decay);
  const s = d + x(0.6);
  const r = s + x(env.release);
  const sustainY = 42 - env.sustain * 34;
  const pts: [number, number][] = [
    [4, 42],
    [a, 6],
    [d, sustainY],
    [s, sustainY],
    [r, 42],
  ];
  return (
    <div className="env-display" aria-hidden="true">
      <svg viewBox="0 0 100 46" className="h-24 w-full">
        {[25, 50, 75].map((g) => (
          <line key={g} x1={g} y1="0" x2={g} y2="46" className="env-grid-line" />
        ))}
        <polyline
          points={pts.map((p) => p.join(",")).join(" ")}
          fill="none"
          stroke="var(--neon)"
          strokeWidth="1.6"
        />
        {pts.map(([px, py], i) => (
          <circle key={i} cx={px} cy={py} r="2.1" className="env-dot" />
        ))}
      </svg>
      <div className="env-marks">
        <span>A</span>
        <span>D</span>
        <span>S</span>
        <span>R</span>
      </div>
    </div>
  );
}

function PhoneGuitarScroll({ children }: { children: ReactNode }) {
  return (
    <EffectScroll label="Scroll Guitar up and down">
      <div className="pz-guitar-scroll-content">{children}</div>
    </EffectScroll>
  );
}

function PhoneKeyboardScroll({ children }: { children: ReactNode }) {
  return (
    <EffectScroll label="Scroll synth keyboard up and down">
      <div className="pz-guitar-scroll-content">{children}</div>
    </EffectScroll>
  );
}

export function SynthEditor({ track }: { track: Track }) {
  const { tracks, select } = useStudio();
  const isMobile = useIsMobile();
  const synthTracks = tracks.filter(
    (item) => (item.kind === "instrument" || item.kind === "midi") && item.patch,
  );

  // Computer: the whole synth fits the workspace without scrolling (channel picker sits in the header).
  if (!isMobile) {
    return (
      <EffectScroll touch fill label="Scroll synth up and down">
        <div className="synth-fit flex h-full min-h-[560px] min-w-0 flex-1 flex-col" data-synth-fit>
          <SynthTrackEditor
            key={track.id}
            track={track}
            fit
            channels={
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <Select value={track.id} onValueChange={select}>
                  <SelectTrigger
                    aria-label="Timeline synths"
                    title="Pick which synth channel to edit"
                    className="h-8 w-auto min-w-36 max-w-56 gap-1.5 text-xs"
                  >
                    <Piano className="size-3.5 shrink-0" aria-hidden="true" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {synthTracks.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <SynthModelPicker current={track} synthTracks={synthTracks} compact />
              </div>
            }
          />
        </div>
      </EffectScroll>
    );
  }

  // Phone: one screen with Back, PLAY / SOUND / FX / ARP / ROLL tabs and the preset arrows; the channel
  // and synth-model pickers live in its More window.
  return (
    <SynthTrackEditor
      key={track.id}
      track={track}
      phone
      channels={
        <div className="space-y-2">
          <Select value={track.id} onValueChange={select}>
            <SelectTrigger aria-label="Timeline synths" className="h-12 w-full gap-2">
              <Piano className="size-4 shrink-0" aria-hidden="true" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {synthTracks.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SynthModelPicker current={track} synthTracks={synthTracks} />
        </div>
      }
    />
  );
}

/** The four synth models. Each opens its channel, or adds one (with notes) when the song has none yet. */
const SYNTH_MODELS = [
  { style: "spec4", label: "Sync 4", name: "SYNC 4 SYNTH", preset: "Cybotron Lead" },
  { style: "acid", label: "Acid Bass", name: "ACID BASS", preset: "TD-3 Acid Saw" },
  { style: "poly", label: "Poly Synth", name: "POLY SYNTH", preset: "Poly Synth Brass" },
  {
    style: "modular",
    label: "Modular Tech",
    name: "MODULAR TECH",
    preset: "Modular Tech Empty Rack",
  },
  { style: "granular", label: "Granular", name: "GRANULAR SYNTH", preset: "Granular Glass Cloud" },
  { style: "guitar", label: "Guitar", name: "GUITAR", preset: "Guitar Steel Acoustic" },
] as const;
type SynthStyle = (typeof SYNTH_MODELS)[number]["style"];

function synthStyleOf(track: Pick<Track, "name" | "patch">): SynthStyle {
  const patch = track.patch;
  if (patch?.guitar) return "guitar";
  if (patch?.granular) return "granular";
  if (patch?.modular) return "modular";
  if (patch?.name.startsWith("TD-3") || /ACID/i.test(track.name)) return "acid";
  if (patch?.name.startsWith("Poly Synth") || /POLY/i.test(track.name)) return "poly";
  return "spec4";
}

function SynthModelPicker({
  current,
  synthTracks,
  touch = false,
  compact = false,
}: {
  current?: Track;
  synthTracks: Track[];
  touch?: boolean;
  compact?: boolean;
}) {
  const { addTrack, select } = useStudio();
  const currentStyle = current ? synthStyleOf(current) : null;
  return (
    <div
      className={`synth-model-picker flex flex-wrap items-center gap-1 ${compact ? "" : "mt-1"}`}
      role="group"
      aria-label="Synth models"
    >
      {!compact && <span className="label-xs mr-1">SYNTHS</span>}
      {SYNTH_MODELS.map((m) => {
        const existing = synthTracks.find((t) => synthStyleOf(t) === m.style);
        const active = currentStyle === m.style;
        return (
          <Button
            key={m.style}
            type="button"
            size="sm"
            variant={active ? "default" : "secondary"}
            className={compact ? "h-8 gap-1 px-2 text-xs" : "min-h-10 gap-1.5 px-3"}
            aria-pressed={active}
            title={existing ? `Open ${existing.name}` : `Add a ${m.label} channel to the song`}
            onClick={() =>
              existing ? select(existing.id) : addTrack("instrument", m.name, m.preset)
            }
          >
            {!existing && <Plus className={compact ? "size-3.5" : "size-4"} aria-hidden="true" />}
            {m.label}
          </Button>
        );
      })}
      {touch && (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="min-h-10 gap-1.5 px-3"
          title="Add a Touch Synth channel to the song"
          onClick={() => {
            const found = synthTracks.find(
              (t) =>
                /^touch synth$/i.test(t.name) &&
                !t.patch?.modular &&
                !t.patch?.granular &&
                !t.patch?.guitar,
            );
            if (found) select(found.id);
            else addTrack("instrument", "TOUCH SYNTH", "Cybotron Lead");
          }}
        >
          <Plus className="size-4" aria-hidden="true" />
          Touch Synth
        </Button>
      )}
    </div>
  );
}

/** Empty song: every synth (and the Touch Synth) can be added straight from the synth section. */
export function AddSynthTrack() {
  const { tracks } = useStudio();
  const synthTracks = tracks.filter(
    (item) => (item.kind === "instrument" || item.kind === "midi") && item.patch,
  );
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        Pick a synth to add it to the song. The Touch Synth is also a tab inside Sync 4, Acid Bass
        and Poly Synth.
      </p>
      <SynthModelPicker synthTracks={synthTracks} touch />
    </div>
  );
}

type PhoneSynthScreen = "play" | "sound" | "fx" | "arp" | "seq" | "roll" | "lfos";

function SynthTrackEditor({
  track,
  fit = false,
  phone = false,
  channels,
}: {
  track: Track;
  /** Phone layout: Back, screen tabs and preset arrows on one bar; PLAY shows knobs, X-Y pad and keys. */
  phone?: boolean;
  /** Computer layout: header, page tabs and keyboard all fit the panel; pages shrink to fit. */
  fit?: boolean;
  /** Channel picker + synth models, shown in the header of the fit layout. */
  channels?: ReactNode;
}) {
  const { updatePatch, updateTrack, setPanel, savePreset, loadPreset, userPresets, previewNote } =
    useStudio();
  const [presetName, setPresetName] = useState("");
  const [screen, setScreen] = useState<PhoneSynthScreen>("play");
  // Phone guitars play from the neck first; the keys are one tap away.
  const [guitarKeys, setGuitarKeys] = useState(false);
  const [showKeyboard, setShowKeyboard] = useState(true);
  // Computer layout: each knob's own MIDI LEARN button shows on demand (assigned ones always show).
  const [learnButtons, setLearnButtons] = useState(false);
  const [page, setPage] = useState(() =>
    /^touch synth$/i.test(track.name) ? "touch" : "oscillators",
  );
  // Hooks must run on every render, so they sit above the early return below.
  const skin = useSkin("synth");
  const drop = useImageDrop("synth");
  const patch = track.patch as SynthPatch;
  const synthStyle = synthStyleOf(track);
  // Built once per synth type, not on every knob move: it sorts hundreds of sounds.
  const presetIndex = useMemo(
    () =>
      presetBrowserIndex(
        SYNTH_PRESETS.filter((x) => presetMatchesSynth(x.category, synthStyle)),
        userPresets.map((x) => x.name),
        GRANULAR_PRESET_TYPES,
      ),
    [synthStyle, userPresets],
  );
  if (!patch) return null;
  // A knob of a switched-off section switches it on, so every move is heard (synth-wake.ts).
  const set = (p: Partial<SynthPatch>) => updatePatch(track.id, wakePatch(patch, p));
  const f2 = patch.filter2 ?? {
    on: false,
    type: "highpass" as BiquadFilterType,
    cutoff: 200,
    resonance: 1,
    routing: "series" as const,
  };
  const modEnv = patch.modEnv ?? { attack: 0.01, decay: 0.3, sustain: 0.4, release: 0.3 };
  const macros = patch.macros ?? [0, 0, 0, 0];
  const wavefolder = patch.wavefolder ?? DEFAULT_WAVEFOLDER;
  const lpg = patch.lpg ?? DEFAULT_LPG;
  const master = patch.master ?? DEFAULT_MASTER;
  const matrix = patch.modMatrix ?? [];

  const selectPreset = (name: string) => {
    const selectedPatch = userPresets.find((p) => p.name === name) ?? applyPreset(name);
    loadPreset(track.id, name);
    previewNote(track.id, 60, 0.75, false, selectedPatch);
  };
  const isAcid =
    (patch.name.startsWith("TD-3") || /ACID/i.test(track.name)) && !patch.granular && !patch.guitar;
  const badge = (
    <div className="synth-badge" aria-hidden>
      {patch.guitar
        ? "GUITAR · MODELLED STRINGS"
        : patch.granular
          ? "GRANULAR SYNTH · GRAIN CLOUD"
          : patch.modular
            ? "MODULAR TECH SYNTH"
            : patch.name.startsWith("TD-3") || /ACID/i.test(track.name)
              ? patch.acidModel === "sh101"
                ? "ACID BASS · SH-101 STYLE"
                : patch.acidModel === "ms20"
                  ? "ACID BASS · MS-20 STYLE"
                  : "ACID BASS · TD-3 STYLE"
              : patch.name.startsWith("Poly Synth") || /POLY/i.test(track.name)
                ? "POLY SYNTH · 8 VOICE"
                : "SPEC 4 · ANALOG MODELING SYNTH"}
    </div>
  );
  const presetNavigator = (
    <PresetNavigator
      label="synth preset"
      options={presetIndex.order}
      current={patch.name}
      onSelect={selectPreset}
      favScope={`synth:${synthStyle}`}
    >
      <PresetBrowser
        index={presetIndex}
        current={patch.name}
        onSelect={selectPreset}
        favScope={`synth:${synthStyle}`}
        styleHeading={synthStyle === "modular" ? "Rack device" : "Style"}
      />
    </PresetNavigator>
  );
  const savePresetControls = (
    <>
      <Input
        value={presetName}
        onChange={(e) => setPresetName(e.target.value)}
        placeholder="My preset name"
        aria-label="My preset name"
        className="w-48"
      />
      <Button
        onClick={() => {
          if (!presetName) return;
          savePreset(presetName);
          toast.success(`Preset "${presetName}" saved`);
          setPresetName("");
        }}
      >
        <Save className="size-4" /> SAVE PRESET
      </Button>
    </>
  );
  const auditionButton = (
    <Button
      variant="secondary"
      size={fit ? "sm" : "default"}
      onClick={() => previewNote(track.id, 60, 0.75, false, patch)}
    >
      Audition
    </Button>
  );
  const keyboardToggle = (
    <Button
      variant={showKeyboard ? "secondary" : "outline"}
      size={fit ? "sm" : "default"}
      aria-pressed={showKeyboard}
      aria-label={showKeyboard ? "Hide keyboard" : "Show keyboard"}
      onClick={() => setShowKeyboard((value) => !value)}
    >
      <Piano className="size-4" />{" "}
      <span className={fit ? "synth-fit-label" : undefined}>
        {showKeyboard ? "Hide keyboard" : "Show keyboard"}
      </span>
    </Button>
  );
  const initializeButton = (
    <Button
      variant="outline"
      onClick={() => {
        if (patch.guitar) {
          updatePatch(track.id, { guitar: defaultGuitar(patch.guitar.model) });
          toast.success("Instrument reset", {
            description: "Every knob is back to this guitar's own starting sound.",
          });
          return;
        }
        if (patch.granular) {
          updatePatch(track.id, { granular: defaultGranular() });
          toast.success("Granular Synth initialized", {
            description:
              "Glass Pad source with a gentle grain cloud — shape it into your own sound, then SAVE PRESET.",
          });
          return;
        }
        if (patch.modular) {
          updatePatch(track.id, { modular: initModularPatch() });
          toast.success("Modular patch initialized", {
            description:
              "One VCO, filter, envelope and amp patched to the output — build your new patch from here.",
          });
          return;
        }
        updatePatch(track.id, { ...defaultPatch("Init Saw"), modular: undefined });
        toast.success("Synth initialized", {
          description: "Blank starting patch — shape it into your own sound, then SAVE PRESET.",
        });
      }}
    >
      Initialize
    </Button>
  );
  const favorites = (
    <FavoritePresetKeys
      model={synthStyle}
      current={patch.name}
      available={presetIndex.order}
      onSelect={selectPreset}
    />
  );
  const skinControls = <SkinControls skinKey="synth" image controls={`synth-${synthStyle}`} />;
  const channelLevel = <InstrumentChannelLevel track={track} />;
  const midiLearn = (
    <MidiLearnStrip
      id={track.id}
      label={`${track.name} — every knob below also has its own MIDI button`}
    />
  );
  // The Touch Synth plays from its own pad, so the fit layout gives it the keyboard's space.
  const special = Boolean(patch.granular || patch.modular || patch.guitar);
  const keysShown = showKeyboard && !(fit && page === "touch" && !special);
  const Pages = fit ? (isAcid && page === "sequencer" ? ReadableAcidPages : FitPages) : PlainPages;

  const pages = patch.guitar ? (
    fit ? (
      <FitToBox label="Guitars and Basses controls" minScale={1} maxScale={1.25}>
        <GuitarPanel track={track} />
      </FitToBox>
    ) : phone ? (
      <PhoneGuitarScroll>
        <GuitarPanel track={track} />
      </PhoneGuitarScroll>
    ) : (
      <GuitarPanel track={track} />
    )
  ) : patch.granular ? (
    fit ? (
      <FitToBox label="Granular Synth controls" minScale={1} maxScale={1.25}>
        <GranularSynth track={track} />
      </FitToBox>
    ) : (
      <GranularSynth track={track} />
    )
  ) : patch.modular ? (
    fit ? (
      <FitToBox label="Modular Tech rack" minScale={0.8}>
        <ModularSynth track={track} fit />
      </FitToBox>
    ) : (
      <ModularSynth track={track} />
    )
  ) : (
    <Tabs
      value={page}
      onValueChange={setPage}
      orientation={fit ? "vertical" : "horizontal"}
      className={
        fit
          ? "synth-console-tabs synth-fit-pages flex min-h-0 min-w-0 flex-1 gap-2"
          : "synth-console-tabs min-w-0"
      }
    >
      <TabsList
        aria-label="Synth features"
        className={
          fit
            ? "synth-fit-tablist flex h-full w-32 shrink-0 flex-col items-stretch justify-start gap-1 p-1"
            : phone
              ? "pz-synth-pages-list"
              : "flex h-auto w-full flex-wrap justify-start gap-1"
        }
      >
        {fit && isAcid && <TabsTrigger value="sequencer">303 Sequencer</TabsTrigger>}
        {isAcid && <TabsTrigger value="classic">Classic Models</TabsTrigger>}
        <TabsTrigger value="oscillators">Oscillators</TabsTrigger>
        <TabsTrigger value="mixer">Mixer</TabsTrigger>
        <TabsTrigger value="wavefolder">Wavefolder</TabsTrigger>
        <TabsTrigger value="filters">Filters</TabsTrigger>
        <TabsTrigger value="envelopes">Envelopes</TabsTrigger>
        <TabsTrigger value="lpg">Lowpass Gate</TabsTrigger>
        <TabsTrigger value="lfos">Mod LFO</TabsTrigger>
        <TabsTrigger value="global">Master / Control</TabsTrigger>
        <TabsTrigger value="matrix">Mod Matrix</TabsTrigger>
        {!phone && <TabsTrigger value="fx">Effects</TabsTrigger>}
        {!phone && <TabsTrigger value="arp">Arpeggiator</TabsTrigger>}
        <TabsTrigger value="chords">Chords / Scale</TabsTrigger>
        <TabsTrigger value="touch">Touch Synth</TabsTrigger>
        <TabsTrigger value="xy">X-Y Pads</TabsTrigger>
      </TabsList>
      <Pages>
        {isAcid && (
          <TabsContent value="classic">
            <AcidModels track={track} />
          </TabsContent>
        )}
        {fit && isAcid && (
          <TabsContent value="sequencer">
            <AcidSequencer track={track} />
          </TabsContent>
        )}
        {/* Stays mounted while other tabs are open so Touch loops keep playing as you turn knobs elsewhere. */}
        <TabsContent value="touch" forceMount className="pt-3 data-[state=inactive]:hidden">
          <TouchSynth track={track} fit={fit} shown={page === "touch"} />
        </TabsContent>
        <TabsContent value="xy" className="space-y-3 pt-3">
          <div className="synth-xy-grid grid min-w-0 gap-5 @xl:grid-cols-2 @4xl:grid-cols-3">
            <div className="synth-xy-block min-w-0 space-y-3">
              <h3 className="label-xs">FILTER</h3>
              <SynthXYPad
                x={{
                  label: "Cutoff",
                  value: patch.cutoff,
                  min: 40,
                  max: 16000,
                  step: 1,
                  logarithmic: true,
                  unit: "Hz",
                }}
                y={{ label: "Resonance", value: patch.resonance, min: 0, max: 28, step: 0.5 }}
                onChange={(cutoff, resonance) => set({ cutoff, resonance })}
              />
              <p className="font-mono text-xs text-muted-foreground">
                CUTOFF {Math.round(patch.cutoff)} Hz · RES {patch.resonance.toFixed(1)}
              </p>
              <div className="synth-xy-knobs flex gap-2">
                <Knob
                  label="CUTOFF"
                  midiTarget={{ id: track.id, param: "synth:cutoff" }}
                  min={40}
                  max={16000}
                  step={10}
                  value={patch.cutoff}
                  onChange={(v) => set({ cutoff: v })}
                />
                <Knob
                  label="RES"
                  midiTarget={{ id: track.id, param: "synth:resonance" }}
                  min={0}
                  max={28}
                  step={0.5}
                  value={patch.resonance}
                  onChange={(v) => set({ resonance: v })}
                />
              </div>
            </div>
            {(
              [
                { title: "SPACE", x: "delay", y: "reverb", xLabel: "Delay", yLabel: "Reverb" },
                {
                  title: "TEXTURE",
                  x: "distortion",
                  y: "chorus",
                  xLabel: "Distortion",
                  yLabel: "Chorus",
                },
              ] as const
            ).map((pad) => (
              <div key={pad.title} className="synth-xy-block min-w-0 space-y-3">
                <h3 className="label-xs">{pad.title}</h3>
                <SynthXYPad
                  x={{
                    label: pad.xLabel,
                    value: patch.fx[pad.x],
                    min: 0,
                    max: 1,
                    step: 0.01,
                    unit: "%",
                  }}
                  y={{
                    label: pad.yLabel,
                    value: patch.fx[pad.y],
                    min: 0,
                    max: 1,
                    step: 0.01,
                    unit: "%",
                  }}
                  onChange={(x, y) => set({ fx: { ...patch.fx, [pad.x]: x, [pad.y]: y } })}
                />
                <p className="whitespace-nowrap font-mono text-xs uppercase text-muted-foreground">
                  {pad.xLabel} {Math.round(patch.fx[pad.x] * 100)}% · {pad.yLabel}{" "}
                  {Math.round(patch.fx[pad.y] * 100)}%
                </p>
                <div className="synth-xy-knobs flex gap-2">
                  <Knob
                    label={pad.xLabel.toUpperCase()}
                    midiTarget={{ id: track.id, param: `synth:fx:${pad.x}` }}
                    value={patch.fx[pad.x]}
                    onChange={(v) => set({ fx: { ...patch.fx, [pad.x]: v } })}
                  />
                  <Knob
                    label={pad.yLabel.toUpperCase()}
                    midiTarget={{ id: track.id, param: `synth:fx:${pad.y}` }}
                    value={patch.fx[pad.y]}
                    onChange={(v) => set({ fx: { ...patch.fx, [pad.y]: v } })}
                  />
                </div>
              </div>
            ))}
          </div>
        </TabsContent>
        <TabsContent value="oscillators" className="synth-osc-page pt-3">
          {/* Piano engine: modelled piano layer that plays through the same filter/envelope/effects */}
          <div
            className="synth-osc-module synth-card mb-3 rounded-[3px] border border-border bg-surface/80"
            aria-label="Piano engine"
          >
            <div className="flex flex-wrap items-center gap-2 synth-card-head border-b border-border px-2 py-1">
              <span
                className={`size-1.5 rounded-full ${patch.piano ? "bg-primary" : "bg-muted-foreground/40"}`}
              />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-widest">
                Piano engine
              </span>
              <div className="ml-auto flex flex-wrap gap-0.5">
                {PIANO_MODELS.map((m) => (
                  <button
                    key={m.id}
                    title={m.label}
                    onClick={() =>
                      set({
                        piano: { model: m.id as PianoModel, level: patch.piano?.level ?? 1 },
                      })
                    }
                    className={`synth-head-key rounded-[2px] border px-1.5 py-0.5 font-mono text-[8px] uppercase ${patch.piano?.model === m.id ? "border-primary bg-primary/20 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
                  >
                    {m.short}
                  </button>
                ))}
              </div>
              <Switch
                checked={!!patch.piano}
                onCheckedChange={(v) =>
                  set({
                    piano: v ? { model: patch.piano?.model ?? "grand", level: 1 } : undefined,
                  })
                }
                aria-label="Piano engine on"
              />
            </div>
            <div className="flex flex-wrap items-end gap-3 p-2">
              {patch.piano ? (
                <>
                  <Knob
                    label="LEVEL"
                    min={0}
                    max={1.5}
                    value={patch.piano.level}
                    onChange={(v) => set({ piano: { ...patch.piano!, level: v } })}
                  />
                  <p className="max-w-sm font-mono text-[10px] text-muted-foreground">
                    {PIANO_MODELS.find((m) => m.id === patch.piano?.model)?.label}: modelled strings
                    or tines, brighter the harder you play. Mix it with the oscillators or play it
                    alone.
                  </p>
                </>
              ) : (
                <p className="font-mono text-[10px] text-muted-foreground">
                  Off. Pick a piano above to add a modelled grand, upright or electric piano to this
                  sound.
                </p>
              )}
            </div>
          </div>
          {/* Oscillators + noise */}
          <div className="synth-osc-grid grid min-w-0 gap-3 @2xl:grid-cols-2">
            {patch.oscillators.map((osc, i) => (
              <div
                key={i}
                className="synth-osc-module synth-card rounded-[3px] border border-border bg-surface/80"
              >
                <div className="flex flex-wrap items-center gap-2 synth-card-head border-b border-border px-2 py-1">
                  <span
                    className={`size-1.5 rounded-full ${osc.on ? "bg-primary" : "bg-muted-foreground/40"}`}
                  />
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-widest">
                    Osc {i + 1}
                  </span>
                  <div className="ml-auto flex gap-0.5">
                    {WAVES.map((w) => (
                      <button
                        key={w}
                        title={w}
                        onClick={() =>
                          set({
                            oscillators: patch.oscillators.map((o, j) =>
                              j === i ? { ...o, wave: w } : o,
                            ),
                          })
                        }
                        className={`synth-head-key rounded-[2px] border px-1.5 py-0.5 font-mono text-[8px] uppercase ${osc.wave === w ? "border-primary bg-primary/20 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
                      >
                        {w === "sawtooth"
                          ? "saw"
                          : w === "triangle"
                            ? "tri"
                            : w === "wavetable"
                              ? "wt"
                              : w.slice(0, 4)}
                      </button>
                    ))}
                  </div>
                  <Switch
                    checked={osc.on}
                    onCheckedChange={(v) =>
                      set({
                        oscillators: patch.oscillators.map((o, j) =>
                          j === i ? { ...o, on: v } : o,
                        ),
                      })
                    }
                    aria-label={`Oscillator ${i + 1} on`}
                  />
                </div>
                <div className="flex flex-wrap items-end gap-2 p-2">
                  <Knob
                    label="OCT"
                    midiTarget={{ id: track.id, param: `synth:osc:${i}:octave` }}
                    min={-3}
                    max={3}
                    step={1}
                    value={osc.octave ?? 0}
                    onChange={(v) =>
                      set({
                        oscillators: patch.oscillators.map((o, j) =>
                          j === i ? { ...o, octave: v } : o,
                        ),
                      })
                    }
                  />
                  <Knob
                    label="SEMI"
                    midiTarget={{ id: track.id, param: `synth:osc:${i}:semitone` }}
                    min={-12}
                    max={12}
                    step={1}
                    value={osc.semitone ?? 0}
                    onChange={(v) =>
                      set({
                        oscillators: patch.oscillators.map((o, j) =>
                          j === i ? { ...o, semitone: v } : o,
                        ),
                      })
                    }
                  />
                  <Knob
                    label="FINE"
                    midiTarget={{ id: track.id, param: `synth:osc:${i}:fine` }}
                    min={-50}
                    max={50}
                    step={1}
                    value={osc.fine ?? 0}
                    onChange={(v) =>
                      set({
                        oscillators: patch.oscillators.map((o, j) =>
                          j === i ? { ...o, fine: v } : o,
                        ),
                      })
                    }
                  />
                  <Knob
                    label="DETUNE"
                    midiTarget={{ id: track.id, param: `synth:osc:${i}:detune` }}
                    min={-50}
                    max={50}
                    step={1}
                    value={osc.detune ?? 0}
                    onChange={(v) =>
                      set({
                        oscillators: patch.oscillators.map((o, j) =>
                          j === i ? { ...o, detune: v } : o,
                        ),
                      })
                    }
                  />
                  <Knob
                    label="PHASE"
                    midiTarget={{ id: track.id, param: `synth:osc:${i}:phase` }}
                    value={osc.phase ?? 0}
                    onChange={(v) =>
                      set({
                        oscillators: patch.oscillators.map((o, j) =>
                          j === i ? { ...o, phase: v } : o,
                        ),
                      })
                    }
                  />
                  <Knob
                    label="LEVEL"
                    midiTarget={{ id: track.id, param: `synth:osc:${i}:level` }}
                    value={osc.level}
                    onChange={(v) =>
                      set({
                        oscillators: patch.oscillators.map((o, j) =>
                          j === i ? { ...o, level: v } : o,
                        ),
                      })
                    }
                  />
                  <Knob
                    label="PAN"
                    midiTarget={{ id: track.id, param: `synth:osc:${i}:pan` }}
                    min={-1}
                    max={1}
                    value={osc.pan ?? 0}
                    onChange={(v) =>
                      set({
                        oscillators: patch.oscillators.map((o, j) =>
                          j === i ? { ...o, pan: v } : o,
                        ),
                      })
                    }
                  />
                  <Knob
                    label="PW"
                    midiTarget={{ id: track.id, param: `synth:osc:${i}:pulseWidth` }}
                    min={0.05}
                    max={0.95}
                    value={osc.pulseWidth ?? 0.5}
                    onChange={(v) =>
                      set({
                        oscillators: patch.oscillators.map((o, j) =>
                          j === i ? { ...o, pulseWidth: v } : o,
                        ),
                      })
                    }
                  />
                  <label className="flex flex-col items-center gap-1">
                    <span className="label-xs text-[9px]">SYNC</span>
                    <Switch
                      checked={Boolean(osc.sync)}
                      onCheckedChange={(v) =>
                        set({
                          oscillators: patch.oscillators.map((o, j) =>
                            j === i ? { ...o, sync: v } : o,
                          ),
                        })
                      }
                    />
                  </label>
                </div>
              </div>
            ))}
            <div className="synth-noise-card synth-card rounded-[3px] border border-border bg-surface/80">
              <div className="flex items-center gap-2 synth-card-head border-b border-border px-2 py-1">
                <span
                  className={`size-1.5 rounded-full ${patch.noise > 0 ? "bg-primary" : "bg-muted-foreground/40"}`}
                />
                <span className="font-mono text-[10px] font-semibold uppercase tracking-widest">
                  Noise
                </span>
              </div>
              <div className="p-2">
                <Knob
                  label="LEVEL"
                  midiTarget={{ id: track.id, param: "synth:noise" }}
                  value={patch.noise}
                  onChange={(v) => set({ noise: v })}
                />
              </div>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="mixer" className="pt-3">
          <SynthCard title="Mixer">
            {patch.oscillators.map((osc, i) => (
              <Knob
                key={i}
                label={`OSC ${i + 1}`}
                ariaLabel={`Oscillator ${i + 1} level`}
                midiTarget={{ id: track.id, param: `synth:osc:${i}:level` }}
                value={osc.level}
                onChange={(v) =>
                  set({
                    oscillators: patch.oscillators.map((o, j) =>
                      j === i ? { ...o, level: v } : o,
                    ),
                  })
                }
              />
            ))}
            <Knob
              label="NOISE"
              ariaLabel="Noise level"
              midiTarget={{ id: track.id, param: "synth:noise" }}
              value={patch.noise}
              onChange={(v) => set({ noise: v })}
            />
            {patch.piano && (
              <Knob
                label="PIANO"
                ariaLabel="Piano engine level"
                min={0}
                max={1.5}
                value={patch.piano.level}
                onChange={(v) => set({ piano: { ...patch.piano!, level: v } })}
              />
            )}
          </SynthCard>
        </TabsContent>

        <TabsContent value="wavefolder" className="pt-3">
          <SynthCard
            title="Wavefolder"
            lamp={wavefolder.on}
            note="Folds the oscillator mix back on itself before the filter for bright, metallic tones. Switching it on or off is heard from the next note."
            head={
              <Switch
                checked={wavefolder.on}
                onCheckedChange={(v) => set({ wavefolder: { ...wavefolder, on: v } })}
                aria-label="Wavefolder on"
              />
            }
          >
            <Knob
              label="FOLD"
              midiTarget={{ id: track.id, param: "synth:wavefolder:amount" }}
              value={wavefolder.amount}
              onChange={(v) => set({ wavefolder: { ...wavefolder, amount: v } })}
            />
            <Knob
              label="MIX"
              midiTarget={{ id: track.id, param: "synth:wavefolder:mix" }}
              value={wavefolder.mix}
              onChange={(v) => set({ wavefolder: { ...wavefolder, mix: v } })}
            />
          </SynthCard>
        </TabsContent>

        <TabsContent value="lpg" className="pt-3">
          <SynthCard
            title="Lowpass Gate"
            lamp={lpg.on}
            note="Follows the Amplifier Envelope: the tone closes as each note fades, like a plucked or struck sound. Switching it on or off is heard from the next note."
            head={
              <Switch
                checked={lpg.on}
                onCheckedChange={(v) => set({ lpg: { ...lpg, on: v } })}
                aria-label="Lowpass gate on"
              />
            }
          >
            <Knob
              label="AMOUNT"
              midiTarget={{ id: track.id, param: "synth:lpg:amount" }}
              value={lpg.amount}
              onChange={(v) => set({ lpg: { ...lpg, amount: v } })}
            />
            <Knob
              label="TONE"
              midiTarget={{ id: track.id, param: "synth:lpg:tone" }}
              min={200}
              max={18000}
              step={10}
              value={lpg.tone}
              onChange={(v) => set({ lpg: { ...lpg, tone: v } })}
            />
            <Knob
              label="RES"
              ariaLabel="Lowpass gate resonance"
              midiTarget={{ id: track.id, param: "synth:lpg:resonance" }}
              min={0}
              max={18}
              step={0.5}
              value={lpg.resonance}
              onChange={(v) => set({ lpg: { ...lpg, resonance: v } })}
            />
          </SynthCard>
        </TabsContent>

        <TabsContent value="filters" className="space-y-3 pt-3">
          <div className="synth-card rounded-[3px] border border-border bg-surface/80">
            <div className="flex items-center gap-2 synth-card-head border-b border-border px-2 py-1">
              <span className="size-1.5 rounded-full bg-primary" />
              <span className="font-mono text-[10px] font-semibold uppercase tracking-widest">
                Filter
              </span>
              <Select
                value={patch.filterType}
                onValueChange={(v) => set({ filterType: v as BiquadFilterType })}
              >
                <SelectTrigger className="ml-auto h-6 w-28 text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["lowpass", "highpass", "bandpass", "notch"].map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-wrap items-end gap-2 p-2">
              <Knob
                label="CUTOFF"
                midiTarget={{ id: track.id, param: "synth:cutoff" }}
                min={40}
                max={16000}
                step={10}
                value={patch.cutoff}
                onChange={(v) => set({ cutoff: v })}
              />
              <Knob
                label="RES"
                midiTarget={{ id: track.id, param: "synth:resonance" }}
                min={0}
                max={28}
                step={0.5}
                value={patch.resonance}
                onChange={(v) => set({ resonance: v })}
              />
              <Knob
                label="DRIVE"
                midiTarget={{ id: track.id, param: "synth:drive" }}
                value={patch.drive}
                onChange={(v) => set({ drive: v })}
              />
              <Knob
                label="KEY"
                midiTarget={{ id: track.id, param: "synth:keyTracking" }}
                value={patch.keyTracking ?? 0}
                onChange={(v) => set({ keyTracking: v })}
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-border px-2 py-1.5">
              <Switch
                checked={Boolean(patch.filter2?.on)}
                onCheckedChange={(v) => set({ filter2: { ...f2, on: v } })}
                aria-label="Filter 2 on"
              />
              <span className="font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
                Filter 2
              </span>
              <Select
                value={f2.type}
                onValueChange={(v) => set({ filter2: { ...f2, type: v as BiquadFilterType } })}
              >
                <SelectTrigger className="h-6 w-24 text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["lowpass", "highpass", "bandpass", "notch", "peaking"].map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={f2.routing}
                onValueChange={(v) =>
                  set({ filter2: { ...f2, routing: v as "series" | "parallel" } })
                }
              >
                <SelectTrigger className="h-6 w-24 text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="series">series</SelectItem>
                  <SelectItem value="parallel">parallel</SelectItem>
                </SelectContent>
              </Select>
              <Knob
                label="CUT"
                midiTarget={{ id: track.id, param: "synth:filter2:cutoff" }}
                min={40}
                max={16000}
                step={10}
                value={f2.cutoff}
                onChange={(v) => set({ filter2: { ...f2, cutoff: v } })}
              />
              <Knob
                label="RES"
                midiTarget={{ id: track.id, param: "synth:filter2:resonance" }}
                min={0}
                max={28}
                step={0.5}
                value={f2.resonance}
                onChange={(v) => set({ filter2: { ...f2, resonance: v } })}
              />
            </div>
          </div>
        </TabsContent>
        <TabsContent value="lfos" className="pt-3">
          <SynthLfoControls
            trackId={track.id}
            lfos={patch.lfos}
            onChange={(lfos) => set({ lfos })}
          />
        </TabsContent>

        {/* Envelope graphs */}
        <TabsContent value="envelopes" className="pt-3">
          <div className="grid min-w-0 gap-3 @3xl:grid-cols-3">
            <div className="synth-card rounded-[3px] border border-border bg-surface/80">
              <div className="synth-card-head border-b border-border px-2 py-1">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-widest">
                  Amplifier Envelope
                </span>
              </div>
              <div className="space-y-1 p-2">
                <EnvelopeGraph env={patch.amp} />
                <div className="synth-env-row grid grid-cols-4 justify-items-center gap-x-1 gap-y-2">
                  {(["attack", "decay", "sustain", "release"] as const).map((k) => (
                    <Knob
                      key={k}
                      shape="fader"
                      className="w-full min-w-0"
                      ariaLabel={k}
                      label={k.toUpperCase()}
                      midiTarget={{ id: track.id, param: `synth:amp:${k}` }}
                      min={0}
                      max={k === "sustain" ? 1 : 3}
                      value={patch.amp[k]}
                      onChange={(v) => set({ amp: { ...patch.amp, [k]: v } })}
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="synth-card rounded-[3px] border border-border bg-surface/80">
              <div className="synth-card-head border-b border-border px-2 py-1">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-widest">
                  Filter Envelope
                </span>
              </div>
              <div className="space-y-1 p-2">
                <EnvelopeGraph env={patch.filterEnv} />
                <div className="synth-env-row grid grid-cols-4 justify-items-center gap-x-1 gap-y-2">
                  {(["attack", "decay", "sustain", "release"] as const).map((k) => (
                    <Knob
                      key={k}
                      shape="fader"
                      className="w-full min-w-0"
                      ariaLabel={k}
                      label={k.toUpperCase()}
                      midiTarget={{ id: track.id, param: `synth:filterEnv:${k}` }}
                      min={0}
                      max={k === "sustain" ? 1 : 3}
                      value={patch.filterEnv[k]}
                      onChange={(v) => set({ filterEnv: { ...patch.filterEnv, [k]: v } })}
                    />
                  ))}
                  <Knob
                    label="AMT"
                    midiTarget={{ id: track.id, param: "synth:filterEnv:amount" }}
                    min={-6000}
                    max={6000}
                    step={50}
                    value={patch.filterEnv.amount}
                    onChange={(v) => set({ filterEnv: { ...patch.filterEnv, amount: v } })}
                  />
                </div>
              </div>
            </div>
            <div className="synth-card rounded-[3px] border border-border bg-surface/80">
              <div className="synth-card-head border-b border-border px-2 py-1">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-widest">
                  Mod Envelope
                </span>
              </div>
              <div className="space-y-1 p-2">
                <EnvelopeGraph env={modEnv} />
                <div className="synth-env-row grid grid-cols-4 justify-items-center gap-x-1 gap-y-2">
                  {(["attack", "decay", "sustain", "release"] as const).map((k) => (
                    <Knob
                      key={k}
                      shape="fader"
                      className="w-full min-w-0"
                      ariaLabel={k}
                      label={k.toUpperCase()}
                      midiTarget={{ id: track.id, param: `synth:modEnv:${k}` }}
                      min={0}
                      max={k === "sustain" ? 1 : 3}
                      value={modEnv[k]}
                      onChange={(v) => set({ modEnv: { ...modEnv, [k]: v } })}
                    />
                  ))}
                </div>
                <p className="text-[9px] text-muted-foreground">
                  Heard through the Mod Matrix below.
                </p>
              </div>
            </div>
          </div>
        </TabsContent>

        {/* Master, voice variation and control */}
        <TabsContent value="global" className="pt-3">
          <div className="grid min-w-0 gap-3 @3xl:grid-cols-3">
            <SynthCard title="Master">
              <Knob
                label="VOLUME"
                ariaLabel="Master volume"
                midiTarget={{ id: track.id, param: "synth:master:level" }}
                min={0}
                max={1.5}
                defaultValue={1}
                value={master.level}
                onChange={(v) => set({ master: { ...master, level: v } })}
              />
              <Knob
                label="TUNE"
                ariaLabel="Master tune"
                midiTarget={{ id: track.id, param: "synth:master:tune" }}
                min={-100}
                max={100}
                step={1}
                unit="c"
                defaultValue={0}
                value={master.tune}
                onChange={(v) => set({ master: { ...master, tune: v } })}
              />
            </SynthCard>
            <SynthCard title="Voice Variation">
              <Knob
                label="VOICES"
                midiTarget={{ id: track.id, param: "synth:unison:voices" }}
                min={1}
                max={7}
                step={1}
                value={patch.unison.voices}
                onChange={(v) => set({ unison: { ...patch.unison, voices: Math.round(v) } })}
              />
              <Knob
                label="DETUNE"
                midiTarget={{ id: track.id, param: "synth:unison:detune" }}
                min={0}
                max={60}
                step={1}
                value={patch.unison.detune}
                onChange={(v) => set({ unison: { ...patch.unison, detune: v } })}
              />
              <Knob
                label="WIDTH"
                midiTarget={{ id: track.id, param: "synth:unison:width" }}
                value={patch.unison.width}
                onChange={(v) => set({ unison: { ...patch.unison, width: v } })}
              />
              <Knob
                label="ANALOG"
                midiTarget={{ id: track.id, param: "synth:analog" }}
                value={patch.analog ?? 0}
                onChange={(v) => set({ analog: v })}
              />
            </SynthCard>
            <SynthCard title="Control">
              <div className="flex gap-1">
                {(["poly", "mono", "legato"] as const).map((mode) => (
                  <Button
                    key={mode}
                    size="sm"
                    variant={(patch.voiceMode ?? "poly") === mode ? "default" : "ghost"}
                    className="h-6 px-2 text-[10px] capitalize"
                    onClick={() => set({ voiceMode: mode })}
                  >
                    {mode}
                  </Button>
                ))}
              </div>
              <Knob
                label="GLIDE"
                midiTarget={{ id: track.id, param: "synth:glide" }}
                min={0}
                max={0.5}
                value={patch.glide}
                onChange={(v) => set({ glide: v })}
              />
              <Select
                value={patch.glideMode ?? "always"}
                onValueChange={(v) => set({ glideMode: v as "always" | "legato" })}
              >
                <SelectTrigger className="h-6 w-24 text-[10px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="always">glide always</SelectItem>
                  <SelectItem value="legato">glide legato</SelectItem>
                </SelectContent>
              </Select>
              <Knob
                label="VEL SENS"
                midiTarget={{ id: track.id, param: "synth:velocitySens" }}
                value={patch.velocitySens ?? 1}
                onChange={(v) => set({ velocitySens: v })}
              />
            </SynthCard>
          </div>
        </TabsContent>

        <TabsContent value="matrix" className="space-y-3 pt-3">
          <div className="panel flex flex-wrap items-center gap-4 p-3">
            <span className="label-xs w-full">
              Macros — assign them below, then perform with them
            </span>
            {[0, 1, 2, 3].map((i) => (
              <Knob
                key={i}
                label={`MACRO ${i + 1}`}
                midiTarget={{ id: track.id, param: `synth:macro:${i}` }}
                value={macros[i] ?? 0}
                onChange={(v) => set({ macros: macros.map((m, j) => (j === i ? v : m)) })}
              />
            ))}
          </div>
          <div className="panel space-y-2 p-3">
            <div className="flex items-center justify-between">
              <span className="label-xs">Modulation matrix</span>
              <Button
                size="sm"
                variant="secondary"
                onClick={() =>
                  set({
                    modMatrix: [
                      ...matrix,
                      { id: uid(), on: true, source: "lfo1", dest: "cutoff", amount: 0.3 },
                    ],
                  })
                }
              >
                <Plus className="size-3.5" /> ADD ROUTE
              </Button>
            </div>
            {matrix.length === 0 && (
              <p className="text-xs text-muted-foreground">
                No routes yet. Add one to make an LFO, the mod envelope, velocity, key position or a
                macro move part of the sound.
              </p>
            )}
            {matrix.map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border p-2"
              >
                <Switch
                  checked={r.on}
                  onCheckedChange={(v) =>
                    set({ modMatrix: matrix.map((x) => (x.id === r.id ? { ...x, on: v } : x)) })
                  }
                />
                <Select
                  value={r.source}
                  onValueChange={(v) =>
                    set({
                      modMatrix: matrix.map((x) =>
                        x.id === r.id ? { ...x, source: v as ModSource } : x,
                      ),
                    })
                  }
                >
                  <SelectTrigger className="w-32">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MOD_SOURCES.map((sc) => (
                      <SelectItem key={sc} value={sc}>
                        {sc}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="font-mono text-[10px] text-muted-foreground">→</span>
                <Select
                  value={r.dest}
                  onValueChange={(v) =>
                    set({
                      modMatrix: matrix.map((x) =>
                        x.id === r.id ? { ...x, dest: v as ModDest } : x,
                      ),
                    })
                  }
                >
                  <SelectTrigger className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MOD_DESTS.map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Knob
                  label="AMOUNT"
                  ariaLabel={`Route ${r.source} to ${r.dest} amount`}
                  layout="inline"
                  size={34}
                  min={-1}
                  max={1}
                  step={0.01}
                  defaultValue={0}
                  value={r.amount}
                  format={(v) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2))}
                  onChange={(v) =>
                    set({
                      modMatrix: matrix.map((x) => (x.id === r.id ? { ...x, amount: v } : x)),
                    })
                  }
                />
                {FIXED_ONLY.includes(r.dest) &&
                  ![
                    "velocity",
                    "keytrack",
                    "random",
                    "macro1",
                    "macro2",
                    "macro3",
                    "macro4",
                  ].includes(r.source) && (
                    <span role="status" className="font-mono text-[9px] text-destructive">
                      no effect: {r.dest} only takes velocity, key, random or a macro
                    </span>
                  )}
                <Button
                  size="icon"
                  variant="ghost"
                  className="ml-auto size-7"
                  onClick={() => set({ modMatrix: matrix.filter((x) => x.id !== r.id) })}
                  aria-label="Remove route"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
            <p className="text-[10px] text-muted-foreground">
              Pitch, cutoff, filter 2, resonance, level and pan follow their source continuously.
              Pulse width, wavetable morph, FM and unison detune are set once at the start of each
              note, so use velocity, key position, random or a macro for those.
            </p>
          </div>
        </TabsContent>

        <TabsContent value="fx" className="pt-3">
          <div className="panel flex flex-wrap gap-3 p-3">
            {(
              [
                ["DIST", "distortion"],
                ["SAT", "saturation"],
                ["CHORUS", "chorus"],
                ["FLANGER", "flanger"],
                ["PHASER", "phaser"],
                ["DELAY", "delay"],
                ["FEEDBK", "delayFeedback"],
                ["REVERB", "reverb"],
                ["CRUSH", "bitcrush"],
              ] as const
            ).map(([label, key]) => (
              <Knob
                key={key}
                label={label}
                midiTarget={{ id: track.id, param: `synth:fx:${key}` }}
                value={patch.fx[key] ?? 0}
                onChange={(v) => set({ fx: { ...patch.fx, [key]: v } })}
              />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="arp" className="pt-3">
          <div className="panel flex flex-wrap items-center gap-4 p-3">
            <div className="flex items-center gap-2">
              <Switch
                checked={patch.arp.on}
                onCheckedChange={(v) => set({ arp: { ...patch.arp, on: v } })}
              />
              <span className="font-display text-xs font-semibold">ARPEGGIATOR</span>
            </div>
            <Select
              value={patch.arp.direction}
              onValueChange={(v) => set({ arp: { ...patch.arp, direction: v as never } })}
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["up", "down", "updown", "random", "alternate", "chord"].map((d) => (
                  <SelectItem key={d} value={d}>
                    {d === "chord" ? "chord (all keys)" : d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Knob
              label="OCTAVES"
              min={1}
              max={4}
              step={1}
              value={patch.arp.octaves}
              onChange={(v) => set({ arp: { ...patch.arp, octaves: Math.round(v) } })}
            />
            <Knob
              label="GATE"
              value={patch.arp.gate}
              onChange={(v) => set({ arp: { ...patch.arp, gate: v } })}
            />
            <label className="flex flex-col gap-1">
              <span className="label-xs">RATE</span>
              <Select
                value={
                  ARP_RATES.find((r) => Math.abs(r.rate - patch.arp.rate) < 0.01)?.label ?? "custom"
                }
                onValueChange={(v) => {
                  const r = ARP_RATES.find((x) => x.label === v);
                  if (r) set({ arp: { ...patch.arp, rate: r.rate } });
                }}
              >
                <SelectTrigger className="w-28" aria-label="Arp rate">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ARP_RATES.map((r) => (
                    <SelectItem key={r.label} value={r.label}>
                      {r.label}
                    </SelectItem>
                  ))}
                  {!ARP_RATES.some((r) => Math.abs(r.rate - patch.arp.rate) < 0.01) && (
                    <SelectItem value="custom">{patch.arp.rate.toFixed(2)}× 1/16</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </label>
            <Knob
              label="SWING"
              value={patch.arp.swing ?? 0}
              onChange={(v) => set({ arp: { ...patch.arp, swing: v } })}
            />
            <label className="flex items-center gap-2">
              <span className="label-xs">TEMPO SYNC</span>
              <Switch
                checked={patch.arp.sync ?? true}
                onCheckedChange={(v) => set({ arp: { ...patch.arp, sync: v } })}
              />
            </label>
          </div>
          <div className="panel mt-3 flex flex-wrap items-end gap-4 p-3">
            <label className="flex flex-col gap-1">
              <span className="label-xs">RHYTHM</span>
              <Select
                value={
                  ARP_RHYTHMS.find((r) => r.steps === (patch.arp.rhythm ?? ""))?.id ?? "custom"
                }
                onValueChange={(v) => {
                  const r = ARP_RHYTHMS.find((x) => x.id === v);
                  if (r) set({ arp: { ...patch.arp, rhythm: r.steps || undefined } });
                }}
              >
                <SelectTrigger className="w-40" aria-label="Arp rhythm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ARP_RHYTHMS.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {r.label}
                    </SelectItem>
                  ))}
                  {!ARP_RHYTHMS.some((r) => r.steps === (patch.arp.rhythm ?? "")) && (
                    <SelectItem value="custom">Custom</SelectItem>
                  )}
                </SelectContent>
              </Select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="label-xs">NOTE PATTERN</span>
              <Select
                value={
                  ARP_NOTE_PATTERNS.find(
                    (n) => n.notes.join(",") === (patch.arp.notes ?? []).join(","),
                  )?.id ?? "custom"
                }
                onValueChange={(v) => {
                  const n = ARP_NOTE_PATTERNS.find((x) => x.id === v);
                  if (n)
                    set({
                      arp: { ...patch.arp, notes: n.notes.length ? [...n.notes] : undefined },
                    });
                }}
              >
                <SelectTrigger className="w-44" aria-label="Arp note pattern">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ARP_NOTE_PATTERNS.map((n) => (
                    <SelectItem key={n.id} value={n.id}>
                      {n.label}
                    </SelectItem>
                  ))}
                  {!ARP_NOTE_PATTERNS.some(
                    (n) => n.notes.join(",") === (patch.arp.notes ?? []).join(","),
                  ) && <SelectItem value="custom">Custom</SelectItem>}
                </SelectContent>
              </Select>
            </label>
            <ArpRhythmStrip steps={patch.arp.rhythm ?? ""} notes={patch.arp.notes ?? []} />
          </div>
        </TabsContent>

        <TabsContent value="chords" className="pt-3">
          <ChordScale trackId={track.id} onPlay={(midi) => previewNote(track.id, midi)} />
        </TabsContent>
      </Pages>
    </Tabs>
  );

  if (phone) {
    const classic = !special;
    const screens: [PhoneSynthScreen, string][] = classic
      ? [
          ["play", "PLAY"],
          ["sound", "SOUND"],
          ["lfos", "LFO"],
          ["fx", "FX"],
          ["arp", "ARP"],
          ...(isAcid ? ([["seq", "SEQ"]] as [PhoneSynthScreen, string][]) : []),
          ["roll", "ROLL"],
        ]
      : [
          ["play", "PLAY"],
          ["sound", "SOUND"],
          ["roll", "ROLL"],
        ];
    const shown = screens.some(([id]) => id === screen) ? screen : "play";
    const open = (next: PhoneSynthScreen) => {
      setScreen(next);
      if (next === "fx" || next === "arp" || next === "lfos") setPage(next);
      else if (next === "sound" && (page === "fx" || page === "arp")) setPage("oscillators");
    };
    const pagesShown = shown === "sound" || shown === "fx" || shown === "arp" || shown === "lfos";
    const PlayViewport = patch.guitar ? PhoneGuitarScroll : PhoneKeyboardScroll;
    return (
      <div
        className="pz-synth studio-wallpaper hardware-device synth-hardware"
        data-studio-panel="synth"
        data-learn-buttons={learnButtons ? "on" : "off"}
        data-synth-style={synthStyle}
        data-synth-screen={shown}
        style={skinBackground(skin)}
        {...drop}
      >
        <div className="pz-inst-bar">
          <Button
            variant="outline"
            className="pz-back"
            aria-label="Back to sounds"
            onClick={() => setPanel(null)}
          >
            <ChevronLeft />
          </Button>
          <div role="tablist" aria-label="Synth screens" className="pz-inst-tabs">
            {screens.map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={shown === id}
                onClick={() => open(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="pz-inst-preset">{presetNavigator}</div>
          <Dialog>
            <DialogTrigger asChild>
              <Button
                variant="outline"
                className="pz-back"
                aria-label="More synth options"
                title="Channel, synth model, save preset, favorites, colours and MIDI learn"
              >
                <MoreHorizontal />
              </Button>
            </DialogTrigger>
            <DialogContent className="phone-strip-dialog pz-synth-more flex max-h-[88dvh] w-[min(96vw,640px)] max-w-[96vw] flex-col gap-2 overflow-hidden p-3">
              <DialogHeader className="space-y-0">
                <DialogTitle className="truncate pr-10 text-sm font-bold uppercase tracking-wider">
                  {track.name} — more
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Pick the synth channel and model, save or reset the sound, favorites, colours and
                  MIDI learn
                </DialogDescription>
              </DialogHeader>
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-1">
                {channels}
                <div className="flex flex-wrap items-center gap-2">
                  <HardwareBypass track={track} />
                  {auditionButton}
                  {initializeButton}
                  <Button
                    variant={learnButtons ? "secondary" : "outline"}
                    aria-pressed={learnButtons}
                    title="Show the MIDI LEARN button under every knob"
                    onClick={() => setLearnButtons((on) => !on)}
                  >
                    <Cable className="size-4" aria-hidden="true" /> MIDI learn buttons
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">{savePresetControls}</div>
                {favorites}
                <PitchWheels trackId={track.id} />
                {skinControls}
                {midiLearn}
              </div>
            </DialogContent>
          </Dialog>
        </div>
        {channelLevel}
        {shown === "play" && (
          <PlayViewport>
            <div className="pz-synth-play">
              <div className="pz-synth-controls">
                {classic ? (
                  <>
                    <div className="pz-synth-knobs" role="group" aria-label="Main sound knobs">
                      <Knob
                        size={38}
                        label="CUTOFF"
                        midiTarget={{ id: track.id, param: "synth:cutoff" }}
                        min={40}
                        max={16000}
                        step={10}
                        value={patch.cutoff}
                        onChange={(v) => set({ cutoff: v })}
                      />
                      <Knob
                        size={38}
                        label="RES"
                        midiTarget={{ id: track.id, param: "synth:resonance" }}
                        min={0}
                        max={28}
                        step={0.5}
                        value={patch.resonance}
                        onChange={(v) => set({ resonance: v })}
                      />
                      <Knob
                        size={38}
                        label="ATTACK"
                        midiTarget={{ id: track.id, param: "synth:amp:attack" }}
                        min={0}
                        max={3}
                        value={patch.amp.attack}
                        onChange={(v) => set({ amp: { ...patch.amp, attack: v } })}
                      />
                      <Knob
                        size={38}
                        label="RELEASE"
                        midiTarget={{ id: track.id, param: "synth:amp:release" }}
                        min={0}
                        max={3}
                        value={patch.amp.release}
                        onChange={(v) => set({ amp: { ...patch.amp, release: v } })}
                      />
                      <Knob
                        size={38}
                        label="DETUNE"
                        midiTarget={{ id: track.id, param: "synth:unison:detune" }}
                        min={0}
                        max={60}
                        step={1}
                        value={patch.unison.detune}
                        onChange={(v) => set({ unison: { ...patch.unison, detune: v } })}
                      />
                      <Knob
                        size={38}
                        label="DRIVE"
                        midiTarget={{ id: track.id, param: "synth:drive" }}
                        value={patch.drive}
                        onChange={(v) => set({ drive: v })}
                      />
                      <Knob
                        size={38}
                        label="REVERB"
                        midiTarget={{ id: track.id, param: "synth:fx:reverb" }}
                        value={patch.fx.reverb ?? 0}
                        onChange={(v) => set({ fx: { ...patch.fx, reverb: v } })}
                      />
                      <Knob
                        size={38}
                        label="VOLUME"
                        value={track.volume}
                        onChange={(v) => updateTrack(track.id, { volume: v })}
                      />
                    </div>
                    <div className="pz-synth-xy">
                      <SynthXYPad
                        x={{
                          label: "Cutoff",
                          value: patch.cutoff,
                          min: 40,
                          max: 16000,
                          step: 1,
                          logarithmic: true,
                          unit: "Hz",
                        }}
                        y={{
                          label: "Resonance",
                          value: patch.resonance,
                          min: 0,
                          max: 28,
                          step: 0.5,
                        }}
                        onChange={(cutoff, resonance) => set({ cutoff, resonance })}
                      />
                    </div>
                  </>
                ) : (
                  <div className="pz-synth-knobs" role="group" aria-label="Main sound knobs">
                    <Knob
                      size={38}
                      label="VOLUME"
                      value={track.volume}
                      onChange={(v) => updateTrack(track.id, { volume: v })}
                    />
                    {patch.guitar && (
                      <Button
                        variant="secondary"
                        className="min-h-11"
                        aria-pressed={guitarKeys}
                        onClick={() => setGuitarKeys((v) => !v)}
                      >
                        {guitarKeys ? "Show guitar neck" : "Show keyboard"}
                      </Button>
                    )}
                    <p>
                      {patch.guitar
                        ? "Guitar and bass"
                        : patch.granular
                          ? "Granular Synth"
                          : "Modular Tech"}{" "}
                      sound controls are on the SOUND tab.
                    </p>
                  </div>
                )}
                <div className="pz-synth-side">
                  <SynthHoldButton track={track} />
                  {auditionButton}
                </div>
              </div>
              {patch.guitar && !guitarKeys ? (
                <div className="pz-synth-keys" data-neck aria-label="Guitar neck">
                  <GuitarNeckFor track={track} />
                </div>
              ) : (
                <div className="pz-synth-keys" aria-label="Synth keyboard">
                  <Keyboard track={track} skinKey="synth-keyboard" compact />
                </div>
              )}
            </div>
          </PlayViewport>
        )}
        {/* Stays mounted on every screen so Touch loops keep playing while you play keys or edit notes. */}
        <div className="pz-synth-pages @container" hidden={!pagesShown}>
          {pages}
        </div>
        {shown === "seq" && (
          <div className="pz-synth-scroll">
            <AcidSequencer track={track} />
          </div>
        )}
        {shown === "roll" && (
          <div className="pz-synth-scroll pz-synth-roll">
            <PianoRoll
              track={track}
              openTrackMenu={false}
              compact
              onPhoneClose={() => open("play")}
            />
          </div>
        )}
      </div>
    );
  }

  if (fit) {
    return (
      <div
        className="studio-wallpaper hardware-device synth-hardware synth-fit-panel flex min-h-0 min-w-0 flex-1 flex-col gap-2 rounded-md p-2"
        data-studio-panel="synth"
        data-learn-buttons={learnButtons ? "on" : "off"}
        data-synth-style={synthStyle}
        style={skinBackground(skin)}
        {...drop}
      >
        <div className="synth-preset-deck synth-fit-deck flex min-w-0 shrink-0 flex-wrap items-center gap-2">
          <div className="synth-fit-row flex min-w-0 flex-[1_1_auto] items-center gap-2">
            {channels}
            {badge}
          </div>
          <div className="synth-fit-row flex min-w-0 flex-[1_1_auto] items-center gap-2">
            <HardwareBypass track={track} />
            <SynthHoldButton track={track} />
            {presetNavigator}
            {auditionButton}
            {keyboardToggle}
            <Button
              variant={learnButtons ? "secondary" : "outline"}
              size="sm"
              aria-pressed={learnButtons}
              aria-label="MIDI learn buttons"
              title="Show the MIDI LEARN button under every knob"
              onClick={() => setLearnButtons((on) => !on)}
            >
              <Cable className="size-4" aria-hidden="true" />
              <span className="synth-fit-label">MIDI learn</span>
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  title="Favorite preset keys"
                  aria-label="Favorites"
                >
                  <Star className="size-4" aria-hidden="true" />
                  <span className="synth-fit-label">Favorites</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[min(92vw,640px)]" align="start">
                {favorites}
              </PopoverContent>
            </Popover>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  title="Save preset, initialize, colours and MIDI learn"
                  aria-label="Save and setup"
                >
                  <MoreHorizontal className="size-4" aria-hidden="true" />
                  <span className="synth-fit-label">Save &amp; setup</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="max-h-[80dvh] w-[min(92vw,640px)] space-y-3 overflow-y-auto"
                align="end"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {savePresetControls}
                  {initializeButton}
                </div>
                {skinControls}
                {midiLearn}
              </PopoverContent>
            </Popover>
          </div>
        </div>
        {channelLevel}
        {pages}
        {keysShown && (
          <div
            className="synth-fit-keys flex h-60 min-w-0 shrink-0 gap-2"
            aria-label="Synth keyboard"
          >
            <PitchWheels trackId={track.id} compact />
            <div className="min-w-0 flex-1">
              <Keyboard track={track} skinKey="synth-keyboard" compact />
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className="studio-wallpaper hardware-device synth-hardware @container space-y-4 rounded-md p-3"
      data-studio-panel="synth"
      data-synth-style={synthStyle}
      style={skinBackground(skin)}
      {...drop}
    >
      {badge}
      {skinControls}
      {midiLearn}
      <div className="synth-preset-deck flex flex-wrap items-center gap-2">
        <HardwareBypass track={track} />
        <SynthHoldButton track={track} />
        {presetNavigator}
        {savePresetControls}
        {auditionButton}
        {keyboardToggle}
        {initializeButton}
      </div>
      {channelLevel}
      {favorites}

      <PitchWheels trackId={track.id} />
      {isAcid && <AcidSequencer track={track} />}
      {pages}
      {showKeyboard && (
        <div className="min-w-0 border-t border-border pt-3" aria-label="Synth keyboard">
          <Keyboard track={track} skinKey="synth-keyboard" />
        </div>
      )}
    </div>
  );
}

/** Computer layout: the open page shrinks to fit the space left between header and keyboard. */
/** One named synth section: lamp + title bar, optional switch, then its controls. */
function SynthCard({
  title,
  lamp,
  head,
  note,
  children,
}: {
  title: string;
  lamp?: boolean;
  head?: ReactNode;
  note?: string;
  children: ReactNode;
}) {
  return (
    <section
      className="synth-card rounded-[3px] border border-border bg-surface/80"
      aria-label={title}
    >
      <div className="flex items-center gap-2 synth-card-head border-b border-border px-2 py-1">
        {lamp !== undefined && (
          <span
            className={`size-1.5 rounded-full ${lamp ? "bg-primary" : "bg-muted-foreground/40"}`}
          />
        )}
        <span className="font-mono text-[10px] font-semibold uppercase tracking-widest">
          {title}
        </span>
        {head && <div className="ml-auto">{head}</div>}
      </div>
      <div className="flex flex-wrap items-end gap-3 p-2">{children}</div>
      {note && <p className="px-2 pb-2 text-[9px] text-muted-foreground">{note}</p>}
    </section>
  );
}

function FitPages({ children }: { children: ReactNode }) {
  // Pages grow into spare room on a big screen so knobs, keys and sliders are never left small.
  return (
    <FitToBox label="Synth page" minScale={0.9} maxScale={1.3}>
      {children}
    </FitToBox>
  );
}

function ReadableAcidPages({ children }: { children: ReactNode }) {
  return (
    <FitToBox label="Synth page" minScale={1} maxScale={1.15}>
      {children}
    </FitToBox>
  );
}

function PlainPages({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

const ARP_RATES = [
  { label: "1/4", rate: 0.25 },
  { label: "1/8 dotted", rate: 1 / 3 },
  { label: "1/8", rate: 0.5 },
  { label: "1/16 dotted", rate: 0.667 },
  { label: "1/8 triplet", rate: 0.75 },
  { label: "1/16", rate: 1 },
  { label: "1/16 triplet", rate: 1.5 },
  { label: "1/32", rate: 2 },
  { label: "1/32 triplet", rate: 3 },
  { label: "1/64", rate: 4 },
];

/** The arp's rhythm as lit steps (bright = accent, dim = held), with the note-pattern offsets below. */
function ArpRhythmStrip({ steps, notes }: { steps: string; notes: number[] }) {
  const cells = (steps || "x".repeat(16)).split("");
  return (
    <div className="min-w-0" aria-label="Arp rhythm steps">
      <div className="flex gap-0.5">
        {cells.map((c, i) => (
          <span
            key={i}
            title={c === "X" ? "Accent" : c === "x" ? "Note" : c === "-" ? "Hold" : "Rest"}
            data-step={c === "X" ? "accent" : c === "x" ? "note" : c === "-" ? "hold" : "rest"}
            className="arp-step h-4 w-3"
          />
        ))}
      </div>
      <p className="mt-1 font-mono text-[10px] text-muted-foreground">
        {notes.length
          ? `Notes: ${notes.map((n) => (n > 0 ? `+${n}` : `${n}`)).join(" ")}`
          : "Notes: the keys you hold"}
      </p>
    </div>
  );
}

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const SCALES: Record<string, number[]> = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
  "Harmonic Minor": [0, 2, 3, 5, 7, 8, 11],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Phrygian: [0, 1, 3, 5, 7, 8, 10],
  Lydian: [0, 2, 4, 6, 7, 9, 11],
  Mixolydian: [0, 2, 4, 5, 7, 9, 10],
  "Minor Pent": [0, 3, 5, 7, 10],
  Blues: [0, 3, 5, 6, 7, 10],
};
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII"];
/** Stacked-thirds chord tones (semitones above the scale root) for a scale degree. */
const QUALITY = (steps: number[], index: number, size: 3 | 4 | 5) => {
  const pick = (n: number) => {
    const deg = index + n;
    return (steps[deg % steps.length] ?? 0) + 12 * Math.floor(deg / steps.length);
  };
  const tones = [pick(0), pick(2), pick(4)];
  if (size >= 4) tones.push(pick(6));
  if (size >= 5) tones.push(pick(8));
  return tones;
};

function chordLabel(intervals: number[]) {
  const rel = intervals.map((t) => t - (intervals[0] ?? 0));
  const third = rel[1];
  const fifth = rel[2];
  const seventh = rel[3];
  let name = third === 3 ? "m" : third === 4 ? "" : "sus";
  if (fifth === 6) name = third === 3 ? "dim" : "b5";
  if (fifth === 8 && third === 4) name = "aug";
  if (seventh !== undefined)
    name += seventh === 11 ? "maj7" : seventh === 10 ? "7" : seventh === 9 ? "6" : "7";
  return name || "maj";
}

function ChordScale({ trackId, onPlay }: { trackId: string; onPlay: (midi: number) => void }) {
  const [root, setRoot] = useState(0);
  const [scaleName, setScaleName] = useState("Minor");
  const [octave, setOctave] = useState(4);
  const [size, setSize] = useState<3 | 4 | 5>(3);
  const [inversion, setInversion] = useState(0);
  const [spread, setSpread] = useState(false);
  const [strum, setStrum] = useState(0);
  const [held, setHeld] = useState<number[]>([]);
  const steps = SCALES[scaleName] ?? SCALES["Minor"]!;
  const base = (octave + 1) * 12 + root;

  const voice = (degree: number) => {
    let tones = QUALITY(steps, degree, size);
    for (let i = 0; i < inversion; i++) {
      const [low, ...rest] = tones;
      tones = [...rest, (low ?? 0) + 12];
    }
    if (spread) tones = tones.map((t, i) => (i % 2 === 1 ? t + 12 : t));
    return tones.map((t) => base + t);
  };

  const playNotes = (notes: number[]) => {
    setHeld(notes);
    notes.forEach((midi, i) => {
      if (strum > 0) window.setTimeout(() => onPlay(midi), i * strum);
      else onPlay(midi);
    });
    window.setTimeout(() => setHeld([]), 300 + strum * notes.length);
  };

  const noteName = (midi: number) =>
    `${NOTE_NAMES[((midi % 12) + 12) % 12]}${Math.floor(midi / 12) - 1}`;
  const scaleNotes = steps.map((s) => base + s).concat(base + 12);

  return (
    <div className="space-y-3">
      <div className="panel flex flex-wrap items-end gap-3 p-3">
        <label className="space-y-1">
          <span className="label-xs">ROOT</span>
          <Select value={String(root)} onValueChange={(v) => setRoot(Number(v))}>
            <SelectTrigger className="h-9 w-20">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NOTE_NAMES.map((n, i) => (
                <SelectItem key={n} value={String(i)}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="space-y-1">
          <span className="label-xs">SCALE</span>
          <Select value={scaleName} onValueChange={setScaleName}>
            <SelectTrigger className="h-9 w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.keys(SCALES).map((n) => (
                <SelectItem key={n} value={n}>
                  {n}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <label className="space-y-1">
          <span className="label-xs">CHORD SIZE</span>
          <Select value={String(size)} onValueChange={(v) => setSize(Number(v) as 3 | 4 | 5)}>
            <SelectTrigger className="h-9 w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="3">Triad</SelectItem>
              <SelectItem value="4">7th</SelectItem>
              <SelectItem value="5">9th</SelectItem>
            </SelectContent>
          </Select>
        </label>
        <label className="space-y-1">
          <span className="label-xs">INVERSION</span>
          <Select value={String(inversion)} onValueChange={(v) => setInversion(Number(v))}>
            <SelectTrigger className="h-9 w-28">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[0, 1, 2, 3].map((i) => (
                <SelectItem key={i} value={String(i)}>
                  {i === 0 ? "Root" : `${i}${i === 1 ? "st" : i === 2 ? "nd" : "rd"}`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <div className="flex items-center gap-2">
          <span className="label-xs">OCTAVE</span>
          <Slider
            className="w-28"
            value={[octave]}
            min={1}
            max={7}
            step={1}
            onValueChange={([v = 4]) => setOctave(v)}
          />
          <span className="font-mono text-xs text-primary">C{octave}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="label-xs">STRUM</span>
          <Slider
            className="w-28"
            value={[strum]}
            min={0}
            max={120}
            step={5}
            onValueChange={([v = 0]) => setStrum(v)}
          />
          <span className="font-mono text-xs text-primary">{strum}ms</span>
        </div>
        <label className="flex items-center gap-2">
          <span className="label-xs">SPREAD</span>
          <Switch checked={spread} onCheckedChange={setSpread} />
        </label>
      </div>

      <div className="panel space-y-2 p-3">
        <span className="label-xs">
          CHORDS IN {NOTE_NAMES[root]} {scaleName.toUpperCase()}
        </span>
        <div className="flex flex-wrap gap-2">
          {steps.map((_, degree) => {
            const notes = voice(degree);
            const rel = QUALITY(steps, degree, size);
            const rootName = NOTE_NAMES[(((base + (steps[degree] ?? 0)) % 12) + 12) % 12];
            const active = held.length > 0 && held[0] === notes[0];
            return (
              <Button
                key={degree}
                variant={active ? "default" : "secondary"}
                className="h-14 min-w-20 flex-col gap-0.5 px-3"
                onPointerDown={() => playNotes(notes)}
              >
                <span className="font-display text-sm font-semibold">
                  {rootName}
                  {chordLabel(rel)}
                </span>
                <span className="font-mono text-[10px] opacity-70">
                  {ROMAN[degree] ?? degree + 1}
                </span>
              </Button>
            );
          })}
        </div>
      </div>

      <div className="panel space-y-2 p-3">
        <span className="label-xs">SCALE NOTES</span>
        <div className="flex flex-wrap gap-1.5">
          {scaleNotes.map((midi) => (
            <Button
              key={midi}
              size="sm"
              variant={held.includes(midi) ? "default" : "outline"}
              className="h-10 min-w-12 font-mono text-[11px]"
              onPointerDown={() => playNotes([midi])}
            >
              {noteName(midi)}
            </Button>
          ))}
        </div>
        <p className="label-xs">
          Plays through this synth patch on track {trackId.slice(0, 4)} · chord size, inversion,
          spread and strum shape the voicing.
        </p>
      </div>
    </div>
  );
}
