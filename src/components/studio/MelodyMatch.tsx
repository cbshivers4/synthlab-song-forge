import { DETROIT_ARPS } from "@/lib/synclab/arp-pattern";
import {
  DRUM_KIT_VOLUME,
  DRUM_SOUND_VOLUME,
  clipStartVolume,
  matchSynthVolume,
  samplePeak,
} from "@/lib/synclab/tool-levels";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { braceForStall } from "@/lib/synclab/smooth-control";
import {
  AudioLines,
  Bot,
  Drum,
  Mic2,
  Music2,
  Play,
  RefreshCw,
  Save,
  Sparkles,
  Square,
  Wand2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AiUsesLeft, announceAiUse } from "./AiUsesLeft";
import { GeneratedWaveform } from "./GeneratedWaveform";
import { Knob } from "./Knob";
import { MatchPresetMenu } from "./MatchPresetMenu";
import {
  DRUM_MATCH_PRESETS,
  MATCH_STARTERS,
  matchStarter,
  SYNTH_MATCH_PRESETS,
  VOICE_MATCH_PRESETS,
  allSounds,
  cutoffHz,
  cutoffPos,
  fillSynthSet,
  matchPatch,
  sameSettings,
  synthControls,
  synthSet,
  type DrumSet,
  type MatchPreset,
  type SynthControl,
  type SynthPart,
  type SynthSet,
  type VoiceSet,
} from "@/lib/synclab/melody-match-presets";
import { PatternWaveform } from "./PatternWaveform";
import { useStudio } from "@/lib/synclab/store";
import { usePlan } from "@/lib/synclab/plan";
import { playLoopNow } from "@/lib/synclab/melody-match-live";
import { getEngine } from "@/lib/synclab/audio-engine";
import { songContentBars } from "@/lib/synclab/bass-fit";
import { stepSeconds, stepsPerBar } from "@/lib/synclab/timebase";
import { DRUM_KITS } from "@/lib/synclab/presets";
import { DRUM_PAD_ORDER, matchedKitPads } from "@/lib/synclab/drum-kit-load";
import type { DrumKitId } from "@/lib/synclab/types";
import { TEST_MODE } from "@/lib/synclab/test-mode";
import { holdSongOpen } from "@/lib/synclab/recording-region";
import { savedWhere, useMyPresets, withMyPreset, writeMyPresets } from "@/lib/synclab/my-presets";
import {
  DEFAULT_PHRASE_VOICE,
  PHRASE_ACCENTS,
  PHRASE_VOICES,
  type PhraseAccent,
  type PhraseVoiceId,
} from "@/lib/synclab/phrase-voices";
import {
  CHANT_IDEAS,
  DRUM_STYLES,
  arpeggio,
  arpeggioStyleName,
  chordStyleName,
  counterMelody,
  detectKey,
  drumPattern,
  drumSounds,
  fxPattern,
  fxStyleName,
  keyName,
  melodyCandidates,
  melodyOf,
  padChords,
  stabs,
  stabStyleName,
  vocalLine,
  withoutSounds,
  type DrumStyleId,
  type MatchHit,
  type MatchNote,
  type SongKey,
} from "@/lib/synclab/melody-match";
import {
  SAMPLE_DEFAULTS,
  VOICE_DEFAULTS,
  VOICE_STYLES,
  clipSource,
  decodeSpoken,
  decodeVocalSample,
  renderChop,
  renderVoice,
  renderWords,
  shapedSample,
  voiceToneHz,
  type SpokenSample,
  type VoiceControls,
  type VoiceStyleId,
  type WordsMode,
} from "@/lib/synclab/melody-match-render";
import {
  BASS_STYLES,
  bassFromBeat,
  bassStyleName,
  beatCandidates,
  beatFromHits,
  beatMelody,
  beatOf,
  pickSource,
  songKeyNotes,
  type BassStyleId,
} from "@/lib/synclab/beat-match";
import { speakPhraseFn } from "@/utils/vocal-phrase.functions";
import "./melody-match.css";

type PartKey = "voice" | "chop" | "drums" | SynthPart;
type ClipSource = ReturnType<typeof clipSource>;

const SOUND_GROUPS: Record<SynthPart, string[]> = {
  chords: ["Pad", "Strings", "Keyboard", "Piano", "Organ", "Stabs", "Brass"],
  answer: ["Lead", "Pluck", "Plucks", "Bells", "Keyboard", "Woodwind", "Synth"],
  arp: ["Arpeggio", "Sequence", "Pluck", "Plucks", "Bells", "Percussive"],
  stabs: ["Stabs", "Brass", "Rave", "Dub", "Detroit Techno", "Poly Synth", "Acid Bass"],
  fx: ["FX", "Industrial", "Robotic", "Rave", "Retro", "Detroit Techno", "Detroit Electro"],
  bass: ["Bass", "Detroit Electro", "Ghetto Tech", "Poly Synth · Bass"],
  lead: ["Lead", "Detroit Electro", "Pluck", "Bells", "Keyboard", "Synth", "Detroit Classics"],
};
const KEY_NOTES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
/** The key a beat starts in when the song has no synth notes to take it from. */
const DEFAULT_BEAT_KEY: SongKey = { root: 5, minor: true };
/** Every synth sound in the app for one part's preset menu, the part's own kinds of sound first. */
const SOUND_ID = "sound:";
const soundMenus = new Map<
  SynthPart,
  NonNullable<Parameters<typeof MatchPresetMenu<SynthSet>>[0]["more"]>
>();
const soundMenu = (part: SynthPart) => {
  let menu = soundMenus.get(part);
  if (!menu) {
    menu = {
      groups: allSounds(SOUND_GROUPS[part]).map((g) => ({
        label: `All synths · ${g.category}`,
        items: g.names.map((name): MatchPreset<null> => ({
          id: SOUND_ID + name,
          name,
          data: null,
        })),
      })),
      load: (id) => (id.startsWith(SOUND_ID) ? synthSet(id.slice(SOUND_ID.length)) : undefined),
      current: (value) =>
        sameSettings(synthSet(value.sound), value) ? SOUND_ID + value.sound : undefined,
    };
    soundMenus.set(part, menu);
  }
  return menu;
};
/** The sound-design knobs of a synth part, in panel order; a sound shows the ones it answers to. */
const SYNTH_KNOBS: {
  id: SynthControl;
  label: string;
  name: string;
  min: number;
  max: number;
  step: number;
  format: (v: number) => string;
}[] = [
  {
    id: "octave",
    label: "OCTAVE",
    name: "octave",
    min: -2,
    max: 2,
    step: 1,
    format: (v) => octText(v),
  },
  {
    id: "level",
    label: "VOLUME",
    name: "volume",
    min: 0,
    max: 1.5,
    step: 0.01,
    format: (v) => pctText(v),
  },
  {
    id: "cutoff",
    label: "BRIGHT",
    name: "brightness",
    min: 0,
    max: 1,
    step: 0.01,
    format: (v) => hzText(cutoffHz(v)),
  },
  {
    id: "resonance",
    label: "RESONANCE",
    name: "resonance",
    min: 0,
    max: 28,
    step: 0.1,
    format: (v) => v.toFixed(1),
  },
  {
    id: "envAmount",
    label: "FILTER ENV",
    name: "filter envelope",
    min: -6000,
    max: 6000,
    step: 50,
    format: (v) => `${v > 0 ? "+" : ""}${Math.round(v)}`,
  },
  {
    id: "drive",
    label: "DRIVE",
    name: "drive",
    min: 0,
    max: 1,
    step: 0.01,
    format: (v) => pctText(v),
  },
  {
    id: "attack",
    label: "ATTACK",
    name: "attack",
    min: 0,
    max: 2,
    step: 0.005,
    format: (v) => secText(v),
  },
  {
    id: "decay",
    label: "DECAY",
    name: "decay",
    min: 0.01,
    max: 3,
    step: 0.01,
    format: (v) => secText(v),
  },
  {
    id: "sustain",
    label: "SUSTAIN",
    name: "sustain",
    min: 0,
    max: 1,
    step: 0.01,
    format: (v) => pctText(v),
  },
  {
    id: "release",
    label: "RELEASE",
    name: "release",
    min: 0.02,
    max: 4,
    step: 0.01,
    format: (v) => secText(v),
  },
  {
    id: "detune",
    label: "DETUNE",
    name: "detune",
    min: 0,
    max: 60,
    step: 1,
    format: (v) => `${Math.round(v)}c`,
  },
  {
    id: "glide",
    label: "GLIDE",
    name: "glide",
    min: 0,
    max: 0.5,
    step: 0.005,
    format: (v) => secText(v),
  },
  {
    id: "chorus",
    label: "CHORUS",
    name: "chorus",
    min: 0,
    max: 1,
    step: 0.01,
    format: (v) => pctText(v),
  },
  {
    id: "delay",
    label: "ECHO",
    name: "echo",
    min: 0,
    max: 1,
    step: 0.01,
    format: (v) => pctText(v),
  },
  {
    id: "reverb",
    label: "REVERB",
    name: "reverb",
    min: 0,
    max: 1,
    step: 0.01,
    format: (v) => pctText(v),
  },
];
/** Dial size for every Melody Match knob. */
const KNOB_SIZE = 60;
const hzText = (hz: number) => (hz >= 1000 ? `${(hz / 1000).toFixed(1)}k` : `${Math.round(hz)}`);
const secText = (v: number) => (v < 1 ? `${Math.round(v * 1000)}ms` : `${v.toFixed(1)}s`);
const octText = (v: number) => (v > 0 ? `+${v}` : `${v}`);
const pctText = (v: number) => `${Math.round(v * 100)}%`;
const PHRASE_SCOPE = "melody-match-phrases";

function Card({
  icon,
  title,
  about,
  children,
  className = "",
}: {
  icon: ReactNode;
  title: string;
  about: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`match-gear-card flex flex-col gap-3 rounded-md border border-border bg-surface-2 p-3 ${className}`}
    >
      <div className="match-gear-label flex items-start gap-2">
        <span className="mt-1 text-primary">{icon}</span>
        <div className="min-w-0">
          <h3 className="match-card-title">{title}</h3>
          <p className="match-card-about">{about}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

/** A part worked out for the current settings, ready to become a channel or update one. */
type Made =
  | { kind: "notes"; notes: MatchNote[]; steps: number; set: SynthSet }
  | { kind: "drums"; hits: MatchHit[]; steps: number; kits: Record<string, DrumKitId> }
  | { kind: "audio"; src: ClipSource; steps: number; clipName: string; peak: number };

interface Settings {
  seed: Record<PartKey, number>;
  voice: VoiceStyleId;
  /** typed words on the voice part, or null for the wordless singer/robot */
  words: WordsMode | null;
  drumStyle: DrumStyleId;
  drumKits: Record<string, DrumKitId>;
  bassStyle: BassStyleId;
  /** the key picked for a beat, or null to take it from the song's own synth parts */
  beatKey: SongKey | null;
  /** drum sounds left out of the whole beat */
  drumOff: string[];
  robot: boolean;
  voiceCtl: VoiceControls;
  chopCtl: VoiceControls;
  synths: Record<SynthPart, SynthSet>;
}
interface Spoken {
  sample: SpokenSample;
  text: string;
  /** text + voice + accent it was made with */
  made: string;
}
const PREVIEW_NAME = "PREVIEW · ";

function SpeakerPicker({
  speaker,
  accent,
  onSpeaker,
  onAccent,
}: {
  speaker: PhraseVoiceId;
  accent: PhraseAccent | null;
  onSpeaker: (v: PhraseVoiceId) => void;
  onAccent: (a: PhraseAccent | null) => void;
}) {
  return (
    <>
      <Select value={speaker} onValueChange={(v) => onSpeaker(v as PhraseVoiceId)}>
        <SelectTrigger aria-label="Speaking voice" className="min-h-11 w-56">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(["Women", "Men"] as const).map((group) => (
            <SelectGroup key={group}>
              <SelectLabel>{group}</SelectLabel>
              {PHRASE_VOICES.filter((v) => v.group === group).map((v) => (
                <SelectItem key={v.id} value={v.id}>
                  {v.name} · {v.about}
                </SelectItem>
              ))}
            </SelectGroup>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={accent ?? "none"}
        onValueChange={(v) => onAccent(v === "none" ? null : (v as PhraseAccent))}
      >
        <SelectTrigger aria-label="Accent" className="min-h-11 w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Own accent</SelectItem>
          {PHRASE_ACCENTS.map((a) => (
            <SelectItem key={a} value={a}>
              {a} accent
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </>
  );
}

/** OCTAVE, BRIGHT, VIBRATO and BREATH for a voice; every move is heard at once. */
function VoiceKnobs({
  name,
  value,
  full,
  vibratoDefault,
  onChange,
  release = false,
}: {
  name: string;
  value: VoiceControls;
  /** false hides VIBRATO and BREATH (the wordless robot has neither) */
  full: boolean;
  vibratoDefault: number;
  onChange: (change: Partial<VoiceControls>) => void;
  release?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-start gap-4" role="group" aria-label={`${name} controls`}>
      <Knob
        size={KNOB_SIZE}
        label="OCTAVE"
        value={value.octave}
        min={-1}
        max={1}
        step={1}
        defaultValue={0}
        format={octText}
        ariaLabel={`${name} octave`}
        onChange={(v) => onChange({ octave: v })}
      />
      <Knob
        size={KNOB_SIZE}
        label="BRIGHT"
        value={value.bright}
        min={0}
        max={1}
        step={0.01}
        defaultValue={1}
        format={(v) => hzText(voiceToneHz(v))}
        ariaLabel={`${name} brightness`}
        onChange={(v) => onChange({ bright: v })}
      />
      {full && (
        <>
          <Knob
            size={KNOB_SIZE}
            label="VIBRATO"
            value={value.vibrato}
            min={0}
            max={1}
            step={0.01}
            defaultValue={vibratoDefault}
            format={pctText}
            ariaLabel={`${name} vibrato`}
            onChange={(v) => onChange({ vibrato: v })}
          />
          <Knob
            size={KNOB_SIZE}
            label="BREATH"
            value={value.breath}
            min={0}
            max={1}
            step={0.01}
            defaultValue={vibratoDefault}
            format={pctText}
            ariaLabel={`${name} breath`}
            onChange={(v) => onChange({ breath: v })}
          />
        </>
      )}
      <Knob
        size={KNOB_SIZE}
        label="PITCH"
        value={value.pitch ?? 0}
        min={-12}
        max={12}
        step={1}
        defaultValue={0}
        format={(v) => `${octText(v)} st`}
        ariaLabel={`${name} pitch`}
        onChange={(v) => onChange({ pitch: v })}
      />
      <div
        className="flex flex-wrap items-start gap-4"
        role="group"
        aria-label={`${name} vocoder controls`}
      >
        <Button
          size="sm"
          variant={value.vocoder ? "default" : "outline"}
          className="min-h-11"
          aria-pressed={!!value.vocoder}
          onClick={() => onChange({ vocoder: !value.vocoder })}
        >
          Vocoder
        </Button>
        <Knob
          size={KNOB_SIZE}
          label="CHARACTER"
          value={value.formant ?? 0}
          min={-12}
          max={12}
          step={1}
          defaultValue={0}
          format={(v) => `${octText(v)} st`}
          ariaLabel={`${name} vocoder character`}
          onChange={(v) => onChange({ formant: v, vocoder: true })}
        />
        <Knob
          size={KNOB_SIZE}
          label="VOCODER MIX"
          value={value.vocoderMix ?? 1}
          min={0}
          max={1}
          step={0.01}
          defaultValue={1}
          format={pctText}
          ariaLabel={`${name} vocoder mix`}
          onChange={(v) => onChange({ vocoderMix: v, vocoder: true })}
        />
      </div>
      {release && (
        <Knob
          size={KNOB_SIZE}
          label="RELEASE"
          value={value.release ?? 0.008}
          min={0.001}
          max={2}
          step={0.005}
          defaultValue={0.008}
          format={secText}
          ariaLabel={`${name} release`}
          onChange={(v) => onChange({ release: v })}
        />
      )}
    </div>
  );
}

/** How long a voice knob must rest before its audio is rendered again. */
const VOICE_SETTLE_MS = 180;

export function MelodyMatch() {
  const {
    tracks,
    transport,
    selectedId,
    addTrack,
    updateTrack,
    removeTrack,
    addClip,
    togglePlay,
    stop: stopSong,
    setTransport,
  } = useStudio();
  const { requirePremium } = usePlan();
  const speak = useServerFn(speakPhraseFn);
  const barSteps = stepsPerBar();

  const [cfg, setCfg] = useState<Settings>(() => ({
    seed: {
      voice: 0,
      chop: 0,
      drums: 0,
      chords: 0,
      answer: 0,
      arp: 0,
      stabs: 0,
      fx: 0,
      bass: 0,
      lead: 0,
    },
    voice: "ah",
    words: null,
    drumStyle: "ghettotech",
    drumKits: {},
    bassStyle: "electrofunk",
    beatKey: null,
    drumOff: [],
    robot: false,
    voiceCtl: VOICE_DEFAULTS,
    chopCtl: SAMPLE_DEFAULTS,
    synths: {
      chords: synthSet("Warehouse Pad"),
      answer: synthSet("Bell Pluck"),
      arp: synthSet("Metro Pluck"),
      stabs: synthSet("SYNCE 4 Detroit Chord Stab"),
      fx: synthSet("Riser FX"),
      bass: synthSet("Electro Tech Bass"),
      lead: synthSet("Cybotron Lead"),
    },
  }));

  const [starterId, setStarterId] = useState(MATCH_STARTERS[0]?.id ?? "");
  const starterPreview = useRef<string | null>(null);
  const starterPlaying = useRef(false);
  /** Which choice the preview channel's notes were built from. */
  const starterBuilt = useRef<string | null>(null);
  const [starterOn, setStarterOn] = useState(false);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const candidates = useMemo(() => {
    const melodies = melodyCandidates(tracks);
    const starter = tracks.find((t) => t.id === starterPreview.current);
    return starter && !melodies.some((t) => t.id === starter.id) ? [starter, ...melodies] : melodies;
  }, [tracks]);
  const beats = useMemo(() => beatCandidates(tracks), [tracks]);
  const source = useMemo(
    () => tracks.find((t) => t.id === sourceId && t.id === starterPreview.current) ??
      pickSource(tracks, sourceId, selectedId),
    [tracks, sourceId, selectedId],
  );
  // Adding a part selects its new channel; keep matching what was chosen first.
  useEffect(() => {
    if (source && sourceId !== source.id && sourceId !== starterPreview.current) setSourceId(source.id);
  }, [source, sourceId]);
  /** Matching a drum beat: the melody is written from the beat instead of read from a synth. */
  const sourceBeat = useMemo(
    () => (source?.kind === "drum" ? beatOf(source, barSteps) : null),
    [source?.kind, source?.pads, source?.steps, barSteps], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const autoKey = useMemo(() => {
    const notes = sourceBeat ? songKeyNotes(tracks) : [];
    return notes.length ? detectKey(notes) : DEFAULT_BEAT_KEY;
  }, [sourceBeat, tracks]);
  const beatKey = cfg.beatKey ?? autoKey;
  const mel = useMemo(
    () =>
      sourceBeat
        ? beatMelody(sourceBeat, beatKey, barSteps, cfg.seed.lead)
        : source
          ? melodyOf(source, barSteps)
          : null,
    [sourceBeat, beatKey, cfg.seed.lead, source?.notes, source?.steps, barSteps], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const key = useMemo(
    () => (sourceBeat ? beatKey : mel ? detectKey(mel.notes) : null),
    [sourceBeat, beatKey, mel],
  );
  // The newest settings, song and spoken voices, read by work that finishes after a render.
  const cfgRef = useRef(cfg);
  const [spoken, setSpokenState] = useState<{ chop?: Spoken; voice?: Spoken }>({});
  const spokenRef = useRef(spoken);
  const live = {
    mel,
    key,
    tracks,
    bpm: transport.bpm,
    playing: transport.playing,
    beat: sourceBeat,
    autoKey,
  };
  const now = useRef(live);
  now.current = live;
  /** The melody and key for the newest settings (a beat's melody follows its key and version). */
  const songNow = () => {
    const { beat, autoKey: auto } = now.current;
    if (!beat) return { m: now.current.mel, k: now.current.key };
    const k = cfgRef.current.beatKey ?? auto;
    return { m: beatMelody(beat, k, barSteps, cfgRef.current.seed.lead), k };
  };

  const [phrase, setPhrase] = useState("");
  const [lyrics, setLyrics] = useState("");
  const [speaker, setSpeaker] = useState<PhraseVoiceId>(DEFAULT_PHRASE_VOICE);
  const [accent, setAccent] = useState<PhraseAccent | null>(null);
  const myPhrases = useMyPresets<string>(PHRASE_SCOPE);
  const [speaking, setSpeaking] = useState<"chop" | "voice" | null>(null);
  const [hearing, setHearing] = useState(false);
  const sampleInput = useRef<HTMLInputElement>(null);
  const [loadingSample, setLoadingSample] = useState(false);
  const hearRef = useRef<{ stop: () => void } | null>(null);
  useEffect(() => () => hearRef.current?.stop(), []);

  // Every part can be heard at the same time: one preview channel per part.
  const previews = useRef<Partial<Record<PartKey, string>>>({});
  const [on, setOn] = useState<Partial<Record<PartKey, boolean>>>({});
  const [working, setWorking] = useState<Partial<Record<PartKey, boolean>>>({});
  const seen = useRef(new Set<string>());
  const startedSong = useRef(0);
  const jobs = useRef<Partial<Record<PartKey, { running: boolean; again: boolean }>>>({});
  for (const id of Object.values(previews.current))
    if (tracks.some((t) => t.id === id)) seen.current.add(id);
  const removeRef = useRef(removeTrack);
  removeRef.current = removeTrack;
  // Leaving the panel discards previews that were not added.
  useEffect(
    () => () => {
      for (const id of Object.values(previews.current)) removeRef.current(id);
      if (starterPreview.current) removeRef.current(starterPreview.current);
    },
    [],
  );

  // Parts being tried keep going round with the song, even with Loop off (never while recording).
  const trying = starterOn || Object.values(on).some(Boolean);
  useEffect(() => {
    holdSongOpen(trying && !transport.recording);
  }, [trying, transport.recording]);
  useEffect(() => () => holdSongOpen(false), []);

  // A new drum channel gets its pads from the store; the hits are written once they exist.
  const pendingDrums = useRef(
    new Map<string, { hits: MatchHit[]; steps: number; kits: Record<string, DrumKitId> }>(),
  );
  const writeDrums = (
    id: string,
    hits: MatchHit[],
    steps: number,
    kits: Record<string, DrumKitId>,
  ) => {
    const t = now.current.tracks.find((x) => x.id === id);
    if (!t?.pads) {
      pendingDrums.current.set(id, { hits, steps, kits });
      return;
    }
    pendingDrums.current.delete(id);
    updateTrack(id, {
      steps,
      pads: matchedKitPads(t.pads, kits).map((pad) => {
        const row = new Array<number>(steps).fill(0);
        for (const h of hits) if (h.kind === pad.kind) row[h.step] = h.velocity;
        return { ...pad, steps: row };
      }),
    });
  };
  useEffect(() => {
    for (const [id, p] of [...pendingDrums.current])
      if (tracks.find((x) => x.id === id)?.pads) writeDrums(id, p.hits, p.steps, p.kits);
  }, [tracks]); // eslint-disable-line react-hooks/exhaustive-deps

  const notesPatch = (m: Extract<Made, { kind: "notes" }>) => {
    return {
      steps: m.steps,
      patch: matchPatch(m.set),
      notes: m.notes.map((n, k) => ({
        ...n,
        pitch: Math.min(120, Math.max(12, n.pitch + 12 * m.set.octave)),
        id: `mm-${Date.now()}-${k}`,
      })),
    };
  };
  /** One clip per repeat of the melody, as far as the song's music reaches. */
  const tiled = (m: Extract<Made, { kind: "audio" }>) => {
    const bars = Math.max(
      m.steps / barSteps,
      songContentBars(now.current.tracks, barSteps, stepSeconds(now.current.bpm), transport.bars),
    );
    const repeats = Math.min(64, Math.max(1, Math.ceil((bars * barSteps) / m.steps)));
    return Array.from({ length: repeats }, (_, k) => ({
      id: `mm-${Date.now()}-${k}`,
      name: m.clipName,
      url: m.src.url,
      peaks: m.src.peaks,
      duration: m.src.duration,
      start: k * m.steps,
      offset: 0,
      length: m.src.duration,
    }));
  };
  /** A voice made or changed mid-loop is heard from where the song is, not from the next loop. */
  const hearNow = (id: string, m: Extract<Made, { kind: "audio" }>) =>
    requestAnimationFrame(() => playLoopNow(id, m.src.url, m.steps, m.src.duration));

  const allowFullPhrase = (m: Made) => {
    if (m.kind !== "audio" || transport.recording) return;
    const end = transport.loopEnd ?? transport.bars * barSteps;
    if (m.steps > end)
      setTransport({
        bars: Math.max(transport.bars, Math.ceil(m.steps / barSteps)),
        loopEnd: m.steps,
      });
  };
  /** Makes the part as a new channel and returns its id. */
  // Every new part starts with headroom (tool-levels.ts), so stacked parts stay under the clip light.
  const create = (m: Made, trackName: string, part?: PartKey) => {
    allowFullPhrase(m);
    const name = trackName.slice(0, 40);
    if (m.kind === "notes") {
      const id = addTrack("instrument", name, m.set.sound, { keepPanel: true });
      updateTrack(id, { ...notesPatch(m), volume: matchSynthVolume(part) });
      return id;
    }
    if (m.kind === "drums") {
      const id = addTrack("drum", name, undefined, { keepPanel: true });
      updateTrack(id, { volume: part === "drums" ? DRUM_KIT_VOLUME : DRUM_SOUND_VOLUME });
      pendingDrums.current.set(id, { hits: m.hits, steps: m.steps, kits: m.kits });
      return id;
    }
    const id = addTrack("audio", name, undefined, { keepPanel: true });
    updateTrack(id, { volume: clipStartVolume(m.peak) });
    for (const clip of tiled(m)) addClip(id, clip);
    hearNow(id, m);
    return id;
  };
  /** Changes a preview channel in place, so nothing stops while it is tweaked. */
  const applyTo = (id: string, m: Made) => {
    allowFullPhrase(m);
    if (m.kind === "notes") updateTrack(id, notesPatch(m));
    else if (m.kind === "drums") writeDrums(id, m.hits, m.steps, m.kits);
    else {
      updateTrack(id, { clips: tiled(m) });
      hearNow(id, m);
    }
  };

  const drumName = () =>
    `${DRUM_STYLES.find((s) => s.id === cfgRef.current.drumStyle)?.label.toUpperCase()} DRUMS`;
  const nameOf = (part: PartKey): string => {
    const c = cfgRef.current;
    if (part === "voice")
      return c.words && spokenRef.current.voice
        ? c.words === "sing"
          ? "SUNG WORDS"
          : "SPOKEN WORDS"
        : c.voice === "robot"
          ? "ROBOT VOICE"
          : "SINGER";
    if (part === "chop") return c.robot ? "ROBOT VOCAL SAMPLE" : "VOCAL SAMPLE";
    if (part === "drums") return drumName();
    return {
      chords: "MATCH CHORDS",
      answer: "ANSWER MELODY",
      arp: "MATCH ARPEGGIO",
      stabs: "MATCH STABS",
      fx: "MATCH FX",
      bass: "MATCH BASSLINE",
      lead: "BEAT MELODY",
    }[part];
  };

  // The robot speaks on the song's home note, low in the voice.
  const homeNote = (k: { root: number }) => 45 + ((k.root - 45 + 120) % 12);

  /** Rendered audio as a clip source the engine has already decoded, so its first bar is never missed. */
  const ready = async (buf: AudioBuffer) => {
    const src = clipSource(buf);
    await getEngine().ensureBuffer(src.url);
    const peak = samplePeak(
      ...Array.from({ length: buf.numberOfChannels }, (_, ch) => buf.getChannelData(ch)),
    );
    return { src, peak };
  };
  const drumHits = (c = cfgRef.current) => {
    const m = now.current.mel;
    return m ? drumPattern(m, barSteps, c.drumStyle, c.seed.drums) : [];
  };

  /** Works the part out for the newest settings (voices are rendered to audio first). */
  const prepare = async (part: PartKey): Promise<Made | null> => {
    const { bpm } = now.current;
    const { m, k } = songNow();
    const c = cfgRef.current;
    if (!m || !k) return null;
    const s = c.seed[part];
    if (part === "voice") {
      const words = c.words && spokenRef.current.voice;
      const buf =
        words && c.words
          ? await renderWords(
              words.sample,
              vocalLine(m),
              bpm,
              m.steps,
              c.words,
              c.voiceCtl,
              words.text,
            )
          : await renderVoice(vocalLine(m), bpm, m.steps, c.voice, c.voiceCtl);
      return {
        kind: "audio",
        ...(await ready(buf)),
        steps: Math.round(buf.duration / stepSeconds(bpm)),
        clipName: words ? words.text : nameOf("voice"),
      };
    }
    if (part === "chop") {
      const sp = spokenRef.current.chop;
      if (!sp) return null;
      const shaped = shapedSample(sp.sample, c.chopCtl, c.robot ? homeNote(k) : null);
      const buf = await renderChop(shaped.sample, [], bpm, m.steps, c.chopCtl, shaped.rate);
      return {
        kind: "audio",
        ...(await ready(buf)),
        steps: Math.round(buf.duration / stepSeconds(bpm)),
        clipName: sp.text,
      };
    }
    if (part === "drums")
      return {
        kind: "drums",
        hits: withoutSounds(drumHits(c), c.drumOff),
        steps: m.steps,
        kits: c.drumKits,
      };
    if (part === "lead" && !now.current.beat) return null;
    const notes =
      part === "lead"
        ? m.notes
        : part === "bass"
          ? bassFromBeat(
              m,
              k,
              // The beat being matched, otherwise Melody Match's own drums for this melody.
              now.current.beat ??
                beatFromHits(
                  drumPattern(m, barSteps, c.drumStyle, c.seed.drums),
                  m.steps,
                  barSteps,
                ),
              barSteps,
              c.bassStyle,
              s,
            )
          : part === "chords"
            ? padChords(m, k, barSteps, s)
            : part === "answer"
              ? counterMelody(m, k, barSteps, s)
              : part === "arp"
                ? arpeggio(m, k, barSteps, s)
                : part === "stabs"
                  ? stabs(m, k, barSteps, s)
                  : fxPattern(m, k, barSteps, s);
    return { kind: "notes", notes, steps: m.steps, set: c.synths[part] };
  };

  /** Plays the part with the song, or changes it in place when it is already playing. */
  const play = async (part: PartKey) => {
    getEngine().init();
    const job = (jobs.current[part] ??= { running: false, again: false });
    if (job.running) {
      job.again = true;
      return;
    }
    job.running = true;
    setWorking((w) => ({ ...w, [part]: true }));
    try {
      do {
        job.again = false;
        // Voices are rendered to audio, which keeps the page busy: queue the song ahead first.
        if (part === "voice" || part === "chop") braceForStall();
        const made = await prepare(part);
        if (!made) break;
        const id = previews.current[part];
        const gone = !id || (seen.current.has(id) && !now.current.tracks.some((t) => t.id === id));
        if (id && !gone) applyTo(id, made);
        else {
          holdSongOpen(!transport.recording);
          previews.current[part] = create(made, `${PREVIEW_NAME}${nameOf(part)}`, part);
          setOn((x) => ({ ...x, [part]: true }));
        }
        if (!now.current.playing && Date.now() - startedSong.current > 800) {
          startedSong.current = Date.now();
          togglePlay();
        }
      } while (job.again);
    } catch {
      toast.error("That part couldn't be made", { description: "Try again." });
    } finally {
      job.running = false;
      setWorking((w) => ({ ...w, [part]: false }));
    }
  };

  const settle = useRef<Partial<Record<PartKey, number>>>({});
  useEffect(() => {
    const timers = settle.current;
    return () => {
      for (const id of Object.values(timers)) window.clearTimeout(id);
    };
  }, []);
  /** Changes settings and plays the part they belong to straight away. */
  const change = (patch: Partial<Settings>, part?: PartKey) => {
    cfgRef.current = { ...cfgRef.current, ...patch };
    setCfg(cfgRef.current);
    if (!part) return;
    // A voice is re-rendered as audio, so it waits for the hand to rest on the knob; rendering on
    // every small move kept the page busy and made the playing song stutter. Notes change at once.
    if (part !== "voice" && part !== "chop") {
      void play(part);
      return;
    }
    window.clearTimeout(settle.current[part]);
    settle.current[part] = window.setTimeout(() => void play(part), VOICE_SETTLE_MS);
  };
  const setSynth = (part: SynthPart, patch: Partial<SynthSet>) => {
    const sets = cfgRef.current.synths;
    change({ synths: { ...sets, [part]: { ...sets[part], ...patch } } }, part);
  };
  const setSpoken = (which: "chop" | "voice", value: Spoken) => {
    spokenRef.current = { ...spokenRef.current, [which]: value };
    setSpokenState(spokenRef.current);
  };

  const stopPreview = (part: PartKey) => {
    const id = previews.current[part];
    if (id) removeTrack(id);
    delete previews.current[part];
    setOn((x) => ({ ...x, [part]: false }));
    // The song only stops when this panel started it and nothing is being previewed any more.
    if (startedSong.current && !starterPlaying.current && Object.keys(previews.current).length === 0) {
      startedSong.current = 0;
      if (now.current.playing) stopSong();
    }
  };
  /** Write the chosen phrase into the preview channel (made when missing); never changes mute or playback. */
  const buildStarter = (choice: string): string => {
    const phrase = matchStarter(choice, barSteps);
    const made: Made = {
      kind: "notes", ...phrase,
      set: cfgRef.current.synths[choice.startsWith("arp:") ? "arp" : "lead"],
    };
    let id = starterPreview.current;
    if (id && now.current.tracks.some((t) => t.id === id)) {
      applyTo(id, made);
    } else {
      id = create(made, `${PREVIEW_NAME}STARTING MELODY`, "lead");
      starterPreview.current = id;
    }
    starterBuilt.current = choice;
    setSourceId(id);
    return id;
  };
  /** Audition the starting phrase in place; Stop leaves its notes available for matching. */
  const startStarter = (choice = starterId) => {
    getEngine().init();
    updateTrack(buildStarter(choice), { muted: false });
    starterPlaying.current = true;
    setStarterOn(true);
    holdSongOpen(!transport.recording);
    if (!now.current.playing) {
      startedSong.current = Date.now();
      togglePlay();
    }
  };
  const stopStarter = () => {
    if (starterPreview.current) updateTrack(starterPreview.current, { muted: true });
    starterPlaying.current = false;
    setStarterOn(false);
    if (startedSong.current && Object.keys(previews.current).length === 0) {
      startedSong.current = 0;
      if (now.current.playing) stopSong();
    }
  };
  const keepStarter = () => {
    const had = starterPreview.current;
    if (!had || !now.current.tracks.some((t) => t.id === had)) startStarter();
    // Stopped, then another choice picked: the kept notes must be the ones now shown.
    else if (starterBuilt.current !== starterId) buildStarter(starterId);
    const id = starterPreview.current;
    if (!id) return;
    updateTrack(id, { name: "MELODY MATCH START", muted: false });
    starterPreview.current = null;
    starterBuilt.current = null;
    starterPlaying.current = false;
    setStarterOn(false);
    startedSong.current = 0;
    // The kept melody is a normal channel now: the song ends normally unless a part is still being tried.
    holdSongOpen(Object.values(on).some(Boolean) && !transport.recording);
    toast.success("Melody added — build your parts below");
  };
  const add = async (part: PartKey) => {
    const name = nameOf(part);
    const id = previews.current[part];
    if (id && now.current.tracks.some((t) => t.id === id)) {
      // What is playing stays exactly as it is and becomes a normal channel.
      updateTrack(id, { name: name.slice(0, 40) });
      delete previews.current[part];
      setOn((x) => ({ ...x, [part]: false }));
    } else {
      getEngine().init();
      setWorking((w) => ({ ...w, [part]: true }));
      try {
        const made = await prepare(part);
        if (!made) return;
        create(made, name, part);
      } catch {
        toast.error("That part couldn't be made", { description: "Try again." });
        return;
      } finally {
        setWorking((w) => ({ ...w, [part]: false }));
      }
    }
    toast.success(`${name} added to the timeline`);
  };
  /** One drum sound of the beat on a channel of its own. */
  const addDrumSound = (kind: string, label: string) => {
    const m = now.current.mel;
    if (!m) return;
    const name = `${label.toUpperCase()} · ${drumName()}`;
    create(
      {
        kind: "drums",
        hits: drumHits().filter((h) => h.kind === kind),
        steps: m.steps,
        kits: cfgRef.current.drumKits,
      },
      name,
    );
    toast.success(`${label} added to the timeline on its own channel`);
  };
  /** A new beat melody or key changes what every part fits: parts being tried follow along. */
  const changeSong = (patch: Partial<Settings>) => {
    const lead = previews.current.lead ? ("lead" as const) : undefined;
    change(patch, lead);
    for (const p of Object.keys(previews.current) as PartKey[]) if (p !== "lead") void play(p);
  };
  const another = (part: PartKey) => {
    const seed = { ...cfgRef.current.seed, [part]: cfgRef.current.seed[part] + 1 };
    if (part === "lead") changeSong({ seed });
    else change({ seed }, part);
  };

  const savePhrase = async () => {
    const text = phrase.trim();
    if (!text) return;
    if (myPhrases.some((p) => p.data.toLowerCase() === text.toLowerCase())) {
      toast.message("Those words are already in My phrases");
      return;
    }
    const where = await writeMyPresets(
      PHRASE_SCOPE,
      withMyPreset(myPhrases, text, text, crypto.randomUUID()),
    );
    toast.success("Words saved to My phrases", { description: savedWhere(where) });
  };
  const removePhrase = (id: string) =>
    void writeMyPresets(
      PHRASE_SCOPE,
      myPhrases.filter((p) => p.id !== id),
    );

  const buttons = (part: PartKey, variations = true) => (
    <div className={`${part === "drums" ? "mt-0" : "mt-auto"} flex flex-wrap items-center gap-2`}>
      {on[part] ? (
        <Button
          size="sm"
          variant="destructive"
          className="min-h-9"
          onClick={() => stopPreview(part)}
        >
          <Square className="size-4 fill-current" /> Stop preview
        </Button>
      ) : (
        <Button
          size="sm"
          variant="secondary"
          className="min-h-9"
          onClick={() => void play(part)}
          title="Plays it along with your song from the playhead"
        >
          <Play className="size-4" /> Preview with song
        </Button>
      )}
      <Button size="sm" className="min-h-9" onClick={() => void add(part)}>
        Add to song
      </Button>
      {variations && (
        <Button size="sm" variant="outline" className="min-h-9" onClick={() => another(part)}>
          <RefreshCw className="size-4" /> Another one
        </Button>
      )}
      {working[part] && (
        <span className="animate-pulse text-xs text-muted-foreground">Making it…</span>
      )}
    </div>
  );

  const madeWith = (text: string) => `${text}|${speaker}|${accent ?? ""}`;
  const loadSample = async (file: File) => {
    getEngine().init();
    setLoadingSample(true);
    try {
      const sample = await decodeVocalSample(await file.arrayBuffer());
      setSpoken("chop", { sample, text: file.name, made: `file:${file.name}` });
      change({}, "chop");
    } catch {
      toast.error("Couldn't open this audio file. Try WAV, MP3 or M4A supported by your browser.");
    } finally {
      setLoadingSample(false);
    }
  };
  /** Has AI speak the words (1 AI use), then plays the part they belong to. */
  const makeVoice = async (which: "chop" | "voice", raw: string, words?: WordsMode) => {
    const text = raw.trim();
    if (!text || speaking || !requirePremium("Spoken vocal samples")) return;
    setSpeaking(which);
    try {
      const res = await speak({ data: { text, voice: speaker, accent } });
      announceAiUse();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSpoken(which, { sample: await decodeSpoken(res.mp3), text, made: madeWith(text) });
      change(words ? { words } : {}, which);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      toast.error(
        /unauthor|401|sign in|jwt|session/i.test(msg)
          ? "Sign in to make a spoken voice, then try again."
          : "The voice couldn't be made. Check your connection and try again.",
      );
    } finally {
      setSpeaking(null);
    }
  };
  /** Say or sing the typed words: words already made are reused, new ones are spoken first. */
  const applyWords = (words: WordsMode) => {
    if (spoken.voice?.made === madeWith(lyrics.trim())) change({ words }, "voice");
    else void makeVoice("voice", lyrics, words);
  };

  const chopSample = () => {
    const sp = spoken.chop;
    if (!sp || !key) return null;
    return shapedSample(sp.sample, cfg.chopCtl, cfg.robot ? homeNote(key) : null);
  };
  const hear = () => {
    if (hearing) {
      hearRef.current?.stop();
      return;
    }
    const shaped = chopSample();
    if (!shaped) return;
    const { sample } = shaped;
    const ctx = getEngine().init();
    const buf = ctx.createBuffer(1, sample.data.length, sample.sampleRate);
    buf.copyToChannel(new Float32Array(sample.data), 0);
    const node = ctx.createBufferSource();
    node.buffer = buf;
    node.playbackRate.value = shaped.rate;
    const g = ctx.createGain();
    g.gain.value = 0.8;
    node.connect(g).connect(ctx.destination);
    const stop = () => {
      node.onended = null;
      try {
        node.stop();
      } catch {
        /* already ended */
      }
      g.disconnect();
      hearRef.current = null;
      setHearing(false);
    };
    node.onended = stop;
    node.start();
    hearRef.current = { stop };
    setHearing(true);
  };

  const { voice, drumStyle, robot, voiceCtl, chopCtl, synths, seed } = cfg;
  const wordsOn = cfg.words !== null && !!spoken.voice;
  const beat = useMemo(
    () => (mel ? drumPattern(mel, barSteps, drumStyle, seed.drums) : []),
    [mel, barSteps, drumStyle, seed.drums],
  );
  const beatSounds = useMemo(() => drumSounds(beat), [beat]);
  const heardBeat = useMemo(() => withoutSounds(beat, cfg.drumOff), [beat, cfg.drumOff]);
  const shownSample = useMemo(
    () => chopSample()?.sample ?? null,
    [
      spoken.chop,
      robot,
      key,
      chopCtl.octave,
      chopCtl.breath,
      chopCtl.pitch,
      chopCtl.vocoder,
      chopCtl.formant,
      chopCtl.vocoderMix,
    ], // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** One synth part: preset menu, sound, knobs and its preview/add buttons. */
  const synthModule = (part: SynthPart, label: string, hint: string, extra?: ReactNode) => {
    const set = synths[part];
    const shown = synthControls(set.sound);
    const own = synthSet(set.sound);
    return (
      <div
        key={part}
        className="match-synth-module space-y-2 border-t border-border pt-2 first:border-0"
        role="group"
        aria-label={label}
      >
        <p className="match-part-title">
          <span className="match-part-name">{label}</span>{" "}
          <span className="match-part-hint" data-testid={`${part}-hint`}>
            · {hint}
          </span>
        </p>
        <MatchPresetMenu<SynthSet>
          scope={`melody-match:${part}`}
          label={label}
          factory={SYNTH_MATCH_PRESETS[part]}
          value={set}
          onLoad={(d) => setSynth(part, d)}
          more={soundMenu(part)}
          fill={fillSynthSet}
        />
        <div className="match-knobs" role="group" aria-label={`${label} sound design`}>
          {SYNTH_KNOBS.filter((k) => shown.includes(k.id)).map((k) => (
            <Knob
              key={k.id}
              size={KNOB_SIZE}
              label={k.label}
              value={k.id === "cutoff" ? cutoffPos(set.cutoff) : set[k.id]}
              min={k.min}
              max={k.max}
              step={k.step}
              defaultValue={k.id === "cutoff" ? cutoffPos(own.cutoff) : own[k.id]}
              format={k.format}
              ariaLabel={`${label} ${k.name}`}
              onChange={(v) => setSynth(part, { [k.id]: k.id === "cutoff" ? cutoffHz(v) : v })}
            />
          ))}
        </div>
        {shown.length < 3 && (
          <p className="text-xs text-muted-foreground">
            This is a Modular Tech sound: its tone is set by its own modules, so only OCTAVE works
            here. Add it to the song and open the channel to shape it.
          </p>
        )}
        {part === "arp" && (
          <Select
            value={DETROIT_ARPS[seed.arp % DETROIT_ARPS.length]!.id}
            onValueChange={(id) => {
              const index = DETROIT_ARPS.findIndex((p) => p.id === id);
              if (index >= 0) change({ seed: { ...cfgRef.current.seed, arp: index } }, "arp");
            }}
          >
            <SelectTrigger aria-label="Detroit electro arpeggio" className="min-h-11 w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DETROIT_ARPS.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {extra}
        {buttons(part)}
      </div>
    );
  };

  return (
    <section className="studio-ai-readable melody-match-gear space-y-4 rounded-md border border-border bg-surface-1 p-4">
      <header className="flex items-start gap-2">
        <Wand2 className="mt-0.5 size-5 text-primary" />
        <div className="min-w-0">
          <h2 className="font-mono text-sm font-bold tracking-[0.18em]">MELODY MATCH</h2>
          <p className="text-xs text-muted-foreground">
            Adds parts written to fit a melody or a drum beat already in your song: a bassline, a
            voice, a repeated vocal sample, drums, chords, an answering melody, an arpeggio, stabs
            and FX sounds. Pick a beat and it writes the melody too. Listen with the song first,
            then add what you like. Each part lands on its own channel.
          </p>
        </div>
      </header>

      <Card
        icon={<Music2 className="size-4" />}
        title="START WITH A MELODY"
        about="Choose a melody or arpeggio. Start and stop to listen first, then add it as editable notes and build matching parts. Existing tracks stay untouched."
      >
        <div className="flex flex-wrap items-center gap-2">
          <Select value={starterId} onValueChange={(id) => {
            setStarterId(id);
            if (starterPlaying.current) startStarter(id);
          }}>
            <SelectTrigger aria-label="Starting melody" className="min-h-11 w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {MATCH_STARTERS.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button className="min-h-11" onClick={() => startStarter()} disabled={starterOn && transport.playing}>
            <Play className="size-4 fill-current" /> Start melody
          </Button>
          <Button className="min-h-11" variant="secondary" onClick={stopStarter} disabled={!starterOn}>
            <Square className="size-4 fill-current" /> Stop melody
          </Button>
          <Button className="min-h-11" onClick={keepStarter}>
            Start with this melody
          </Button>
        </div>
      </Card>
      {!source || !mel || !key ? (
        <p className="rounded-md border border-border bg-surface-2 p-3 text-sm">
          Start with a melody above, or pick an existing melody or beat from your song.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Matching</span>
            <Select value={source.id} onValueChange={setSourceId}>
              <SelectTrigger aria-label="Melody or beat to match" className="min-h-11 w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {candidates.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Melodies</SelectLabel>
                    {candidates.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
                {beats.length > 0 && (
                  <SelectGroup>
                    <SelectLabel>Beats</SelectLabel>
                    {beats.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.name} (beat)
                      </SelectItem>
                    ))}
                  </SelectGroup>
                )}
              </SelectContent>
            </Select>
            {sourceBeat && (
              <>
                <Select
                  value={String(key.root)}
                  onValueChange={(v) => changeSong({ beatKey: { ...key, root: Number(v) } })}
                >
                  <SelectTrigger aria-label="Home note for the beat" className="min-h-11 w-20">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {KEY_NOTES.map((name, i) => (
                      <SelectItem key={name} value={String(i)}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select
                  value={key.minor ? "minor" : "major"}
                  onValueChange={(v) => changeSong({ beatKey: { ...key, minor: v === "minor" } })}
                >
                  <SelectTrigger aria-label="Minor or major" className="min-h-11 w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="minor">Minor (dark)</SelectItem>
                    <SelectItem value="major">Major (bright)</SelectItem>
                  </SelectContent>
                </Select>
              </>
            )}
            <span className="font-mono text-muted-foreground" data-testid="match-summary">
              {keyName(key)} · {mel.steps / barSteps} {mel.steps / barSteps === 1 ? "bar" : "bars"}{" "}
              · {transport.bpm} BPM
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <Card
              icon={<AudioLines className="size-4" />}
              title={sourceBeat ? "BASSLINE & MELODY FROM YOUR BEAT" : "BASSLINE FOR YOUR MELODY"}
              className="self-start"
              about={
                sourceBeat
                  ? "A bassline and a lead melody written around your beat's kicks and backbeat: heavy on the one, pushed off the beat, with ghost notes, octave pops and a second half that answers the first. Every other part on this page follows this melody."
                  : "A bassline in your melody's key that follows its chords and locks to the drums on this page. Pick a beat in the menu above to have the melody written too."
              }
            >
              {synthModule(
                "bass",
                "Bassline",
                bassStyleName(cfg.bassStyle),
                <div className="flex flex-wrap gap-2" role="group" aria-label="Bassline style">
                  {BASS_STYLES.map((b) => (
                    <Button
                      key={b.id}
                      size="sm"
                      variant={cfg.bassStyle === b.id ? "default" : "outline"}
                      aria-pressed={cfg.bassStyle === b.id}
                      className="min-h-9"
                      onClick={() => change({ bassStyle: b.id }, "bass")}
                    >
                      {b.label}
                    </Button>
                  ))}
                </div>,
              )}
              {sourceBeat &&
                synthModule(
                  "lead",
                  "Melody from your beat",
                  `${mel.notes.length} notes · call and response`,
                )}
            </Card>

            <Card
              icon={voice === "robot" ? <Bot className="size-4" /> : <Mic2 className="size-4" />}
              title="VOICE ON YOUR MELODY"
              about="A singer or a robot follows your melody's notes. Leave it wordless, or type words below and have a voice say them or sing them on your melody."
            >
              <MatchPresetMenu<VoiceSet>
                scope="melody-match:voice"
                label="Voice"
                factory={VOICE_MATCH_PRESETS}
                value={{ voice, ...voiceCtl }}
                onLoad={({ voice: style, ...controls }) =>
                  change({ voice: style, voiceCtl: controls, words: null }, "voice")
                }
              />
              <div className="flex flex-wrap gap-2" role="group" aria-label="Voice">
                {VOICE_STYLES.map((v) => (
                  <Button
                    key={v.id}
                    size="sm"
                    variant={!wordsOn && voice === v.id ? "default" : "outline"}
                    aria-pressed={!wordsOn && voice === v.id}
                    className="min-h-9"
                    onClick={() => change({ voice: v.id, words: null }, "voice")}
                  >
                    {v.label}
                  </Button>
                ))}
              </div>
              <div
                className="space-y-2 border-t border-border pt-2"
                role="group"
                aria-label="Words for the voice"
              >
                <p className="text-xs font-semibold">Your words</p>
                <input
                  value={lyrics}
                  onChange={(e) => setLyrics(e.target.value)}
                  maxLength={80}
                  aria-label="Words to sing or say"
                  placeholder="Type what it should sing or say"
                  className="min-h-11 w-full min-w-0 rounded-md border border-border bg-surface-1 px-3 text-sm"
                />
                {TEST_MODE ? (
                  <p className="text-xs text-muted-foreground">
                    Typed words are switched off in test mode — nothing is sent.
                  </p>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <SpeakerPicker
                        speaker={speaker}
                        accent={accent}
                        onSpeaker={setSpeaker}
                        onAccent={setAccent}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          ["say", "Say it"],
                          ["sing", "Sing it on my melody"],
                        ] as const
                      ).map(([mode, label]) => (
                        <Button
                          key={mode}
                          size="sm"
                          variant={wordsOn && cfg.words === mode ? "default" : "outline"}
                          aria-pressed={wordsOn && cfg.words === mode}
                          className="min-h-9"
                          disabled={!lyrics.trim() || speaking !== null}
                          onClick={() => applyWords(mode)}
                        >
                          {label}
                        </Button>
                      ))}
                      {speaking === "voice" && (
                        <span className="animate-pulse text-xs text-muted-foreground">
                          Making the voice…
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      New words use 1 AI use (Powered by ElevenLabs); switching between Say and Sing
                      or turning the knobs does not. Words are fitted to your melody’s rhythm. Sung
                      words are the spoken voice put on your melody's notes by the app, so they
                      sound robotic, not like a human singer. Word boundaries are estimated; long
                      phrases in short beats can sound rushed.
                    </p>
                  </>
                )}
                {wordsOn && spoken.voice && (
                  <p className="text-xs" data-testid="voice-words">
                    Now {cfg.words === "sing" ? "singing" : "saying"}: “{spoken.voice.text}”
                  </p>
                )}
              </div>
              <VoiceKnobs
                name="Voice"
                value={voiceCtl}
                full={wordsOn || voice !== "robot"}
                vibratoDefault={0.5}
                onChange={(c) =>
                  change({ voiceCtl: { ...cfgRef.current.voiceCtl, ...c } }, "voice")
                }
              />
              <p className="text-xs text-muted-foreground">
                Say plays all your words together; Sing follows melody notes without cutting off
                words. Longer verses get more bars before repeating. Vocoder uses your voice to
                shape a synth tone; PITCH changes the note, CHARACTER changes its colour, and
                VOCODER MIX blends it with the voice. Knobs reuse the voice — no extra AI use.
              </p>
              {buttons("voice", false)}
            </Card>

            <Card
              icon={<Sparkles className="size-4" />}
              title="REPEATED VOCAL SAMPLE"
              about="Your complete phrase or verse, repeated on the beat after every word finishes. Pick a phrase or type your own; AI speaks it for you."
            >
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={sampleInput}
                  type="file"
                  accept="audio/*,.wav,.mp3,.m4a,.aiff,.flac,.ogg"
                  className="hidden"
                  aria-label="Your vocal sample file"
                  onChange={(e) => {
                    const file = e.currentTarget.files?.[0];
                    e.currentTarget.value = "";
                    if (file) void loadSample(file);
                  }}
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-11"
                  disabled={loadingSample}
                  onClick={() => sampleInput.current?.click()}
                >
                  {loadingSample ? "Opening sample…" : "Load your own sample"}
                </Button>
                <span className="text-[11px] text-muted-foreground">
                  From your phone or computer · no AI use
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Phrase ideas">
                {CHANT_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    aria-pressed={phrase === idea}
                    onClick={() => setPhrase(idea)}
                    className={`min-h-9 rounded-md border px-2.5 text-xs ${phrase === idea ? "border-primary text-foreground" : "border-border text-muted-foreground hover:text-foreground"}`}
                  >
                    {idea}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <input
                  value={phrase}
                  onChange={(e) => setPhrase(e.target.value)}
                  maxLength={80}
                  aria-label="Words to say"
                  placeholder="Words to say (a few words work best)"
                  className="min-h-11 min-w-0 flex-1 rounded-md border border-border bg-surface-1 px-3 text-sm"
                />
                <Button
                  size="sm"
                  variant="outline"
                  className="min-h-11 shrink-0"
                  disabled={!phrase.trim()}
                  onClick={() => void savePhrase()}
                >
                  <Save className="size-4" /> Save words
                </Button>
              </div>
              {myPhrases.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold text-muted-foreground">My phrases</p>
                  <ul className="flex flex-wrap gap-1.5" aria-label="My phrases">
                    {myPhrases.map((p) => (
                      <li
                        key={p.id}
                        className={`flex min-w-0 items-center rounded-md border ${phrase === p.data ? "border-primary" : "border-border"}`}
                      >
                        <button
                          type="button"
                          aria-pressed={phrase === p.data}
                          onClick={() => setPhrase(p.data)}
                          className="min-h-9 min-w-0 truncate px-2.5 text-left text-xs"
                        >
                          {p.data}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete saved words: ${p.data}`}
                          onClick={() => removePhrase(p.id)}
                          className="grid min-h-9 w-8 shrink-0 place-items-center text-muted-foreground hover:text-foreground"
                        >
                          <X className="size-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <SpeakerPicker
                  speaker={speaker}
                  accent={accent}
                  onSpeaker={setSpeaker}
                  onAccent={setAccent}
                />
                <Button
                  size="sm"
                  variant={robot ? "default" : "outline"}
                  aria-pressed={robot}
                  className="min-h-9"
                  onClick={() => change({ robot: !cfgRef.current.robot }, "chop")}
                >
                  <Bot className="size-4" /> Robot
                </Button>
              </div>
              <p className="text-[11px] text-muted-foreground">
                These are AI voices described by how they sound. An accent is the same AI voice
                speaking with that accent, not a person from that country.
              </p>
              {TEST_MODE ? (
                <p className="text-xs text-muted-foreground">
                  The spoken voice is switched off in test mode — nothing is sent.
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    className="min-h-9"
                    disabled={!phrase.trim() || speaking !== null}
                    onClick={() => void makeVoice("chop", phrase)}
                  >
                    <Sparkles className="size-4" />
                    {speaking === "chop"
                      ? "Making the voice…"
                      : spoken.chop
                        ? "Say it again"
                        : "Make the voice"}
                  </Button>
                  <span className="text-[11px] text-muted-foreground">
                    1 AI use per voice · Powered by ElevenLabs
                  </span>
                </div>
              )}
              {!TEST_MODE && <AiUsesLeft />}
              {spoken.chop && shownSample && (
                <>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      className="min-h-9 shrink-0"
                      onClick={hear}
                      aria-label={hearing ? "Stop the voice" : "Hear the voice on its own"}
                    >
                      {hearing ? (
                        <Square className="size-4 fill-current" />
                      ) : (
                        <Play className="size-4" />
                      )}
                    </Button>
                    <div className="min-w-0 flex-1">
                      <GeneratedWaveform
                        data={shownSample.data}
                        label={`Spoken voice: ${spoken.chop.text}`}
                      />
                    </div>
                  </div>
                  <VoiceKnobs
                    name="Vocal sample"
                    release
                    value={chopCtl}
                    full
                    vibratoDefault={0}
                    onChange={(c) =>
                      change({ chopCtl: { ...cfgRef.current.chopCtl, ...c } }, "chop")
                    }
                  />
                  <p className="text-xs text-muted-foreground">
                    Sample: {spoken.chop.text}. Each repeat plays the complete verse. RELEASE
                    smooths the ending without cutting off words.
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    OCTAVE re-pitches the voice like a sampler key (higher is also faster); with
                    Robot on it moves the robot's note instead.
                  </p>
                  {buttons("chop", false)}
                </>
              )}
            </Card>

            <Card
              icon={<Drum className="size-4" />}
              title="DRUMS FOR YOUR MELODY"
              className="self-start"
              about="A new beat that plays around your melody: it marks the melody's off-beat notes, answers where the melody rests and rolls into the repeat."
            >
              <MatchPresetMenu<DrumSet>
                scope="melody-match:drums"
                label="Drum"
                factory={DRUM_MATCH_PRESETS}
                value={{ style: drumStyle, seed: seed.drums, kits: cfg.drumKits }}
                onLoad={(d) =>
                  change(
                    {
                      drumKits: d.kits ?? cfgRef.current.drumKits,
                      drumStyle: d.style,
                      seed: { ...cfgRef.current.seed, drums: d.seed },
                    },
                    "drums",
                  )
                }
              />
              <Select
                value={
                  new Set(DRUM_PAD_ORDER.map((kind) => cfg.drumKits[kind] ?? "909")).size === 1
                    ? (cfg.drumKits["kick"] ?? "909")
                    : "mixed"
                }
                onValueChange={(v) => {
                  const kit = v as DrumKitId;
                  change(
                    { drumKits: Object.fromEntries(DRUM_PAD_ORDER.map((kind) => [kind, kit])) },
                    "drums",
                  );
                }}
              >
                <SelectTrigger aria-label="Whole drum kit" className="min-h-11">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="mixed" disabled>
                    Mixed kits
                  </SelectItem>
                  {DRUM_KITS.map((k) => (
                    <SelectItem key={k.id} value={k.id}>
                      {k.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-sm font-semibold">
                Choose a whole kit, or mix different kits for each drum below. Sounds are modelled,
                not original hardware recordings.
              </p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Drum style">
                {DRUM_STYLES.map((s) => (
                  <Button
                    key={s.id}
                    size="sm"
                    variant={drumStyle === s.id ? "default" : "outline"}
                    aria-pressed={drumStyle === s.id}
                    className="min-h-9"
                    onClick={() => change({ drumStyle: s.id }, "drums")}
                  >
                    {s.label}
                  </Button>
                ))}
              </div>
              <PatternWaveform
                bpm={transport.bpm}
                label="Drum beat waveform"
                pattern={{ hits: heardBeat, steps: mel.steps, kits: cfg.drumKits }}
              />
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-muted-foreground">
                  Separate drum sounds — untick one to leave it out of the beat, or add it to the
                  song on a channel of its own
                </p>
                <ul className="space-y-1" aria-label="Separate drum sounds">
                  {beatSounds.map((sound) => {
                    const off = cfg.drumOff.includes(sound.kind);
                    return (
                      <li
                        key={sound.kind}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"
                      >
                        <label className="flex min-h-9 min-w-0 items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            className="size-4 shrink-0 accent-primary"
                            checked={!off}
                            aria-label={`${sound.label} in the beat`}
                            onChange={() =>
                              change(
                                {
                                  drumOff: off
                                    ? cfg.drumOff.filter((k) => k !== sound.kind)
                                    : [...cfg.drumOff, sound.kind],
                                },
                                "drums",
                              )
                            }
                          />
                          <span className="truncate">{sound.label}</span>
                        </label>
                        <Select
                          value={cfg.drumKits[sound.kind] ?? "909"}
                          onValueChange={(v) =>
                            change(
                              {
                                drumKits: {
                                  ...cfgRef.current.drumKits,
                                  [sound.kind]: v as DrumKitId,
                                },
                              },
                              "drums",
                            )
                          }
                        >
                          <SelectTrigger
                            aria-label={`${sound.label} drum kit`}
                            className="min-h-11 w-40"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {DRUM_KITS.map((k) => (
                              <SelectItem key={k.id} value={k.id}>
                                {k.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <svg
                          viewBox={`0 0 ${mel.steps} 4`}
                          preserveAspectRatio="none"
                          role="img"
                          aria-label={`${sound.label}: ${sound.hits.length} hits`}
                          className={`h-5 w-full rounded-sm bg-surface-1 ${off ? "opacity-40" : ""}`}
                        >
                          {sound.hits.map((h) => (
                            <rect
                              key={h.step}
                              x={h.step + 0.1}
                              y={4 - 4 * h.velocity}
                              width={0.8}
                              height={4 * h.velocity}
                              className="fill-primary"
                            />
                          ))}
                        </svg>
                        <Button
                          size="sm"
                          variant="outline"
                          className="min-h-9 shrink-0"
                          aria-label={`Add ${sound.label} to song`}
                          onClick={() => addDrumSound(sound.kind, sound.label)}
                        >
                          Add to song
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </div>
              {buttons("drums")}
            </Card>

            <Card
              icon={<Music2 className="size-4" />}
              title="MORE SYNTHS"
              about="Extra synth parts in your melody's key. Pick each part's sound and shape it with the knobs; every part lands on its own channel with notes you can still edit."
            >
              {(
                [
                  ["chords", "Chords", chordStyleName(seed.chords)],
                  ["answer", "Answer melody", "A second line in the melody's gaps"],
                  ["arp", "Arpeggio", arpeggioStyleName(seed.arp)],
                  ["stabs", "Stabs", stabStyleName(seed.stabs)],
                  ["fx", "FX sounds", fxStyleName(seed.fx)],
                ] as const
              ).map(([part, label, hint]) => synthModule(part, label, hint))}
            </Card>
          </div>
          <p className="text-xs text-muted-foreground">
            Turning a knob or picking something plays that part straight away, and parts you are
            trying keep playing together until you press Stop preview. Voices land as audio made for
            the current tempo; if you change the tempo later, add them again. Drums and synth parts
            are ordinary notes you can edit.
          </p>
        </>
      )}
    </section>
  );
}
