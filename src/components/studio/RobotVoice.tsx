import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Dices,
  Download,
  Grid2x2,
  Play,
  Plus,
  Save,
  Square,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { clipStartVolume, samplePeak } from "@/lib/synclab/tool-levels";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Knob } from "./Knob";
import { GeneratedWaveform } from "./GeneratedWaveform";
import { starPreset } from "./FavoriteStar";
import { getEngine } from "@/lib/synclab/audio-engine";
import { downloadBlob, encodeWav } from "@/lib/synclab/bounce";
import { peaksOf } from "@/lib/synclab/stems";
import { getPlayStep } from "@/lib/synclab/playhead";
import { stepsPerBar } from "@/lib/synclab/timebase";
import { useStudioFields } from "@/lib/synclab/store";
import { useStarred } from "@/lib/synclab/starred-presets";
import { savedWhere, useMyPresets, withMyPreset, writeMyPresets } from "@/lib/synclab/my-presets";
import { getPadBank, setPadBank } from "@/lib/synclab/pad-session";
import { firstFreePad, makePad, padName } from "@/lib/synclab/pad-make";
import {
  DEFAULT_ROBOT_VOICE,
  ROBOT_CHORDS,
  ROBOT_MELODIES,
  ROBOT_RANGES,
  ROBOT_TEXT_MAX,
  ROBOT_WAVES,
  normalizeRobotVoice,
  renderRobotSpeech,
  type RobotKnob,
  type RobotSpeech,
  type RobotVoice as Voice,
} from "@/lib/synclab/robot-speech";
import {
  ROBOT_PHRASE_COUNT,
  ROBOT_PHRASE_GROUPS,
  searchRobotPhrases,
  type RobotPhraseGroupId,
} from "@/lib/synclab/robot-phrases";
import {
  ROBOT_GRIDS,
  ROBOT_VOICES,
  ROBOT_VOICE_GROUPS,
  randomRobotVoice,
  robotGridSeconds,
  robotNoteName,
  type RobotGridId,
} from "@/lib/synclab/robot-voices";
import "./robot-voice.css";

const PHRASE_STARS = "robot-phrases";
const VOICE_STARS = "robot-voices";
const MY_PHRASES = "robot-voice-phrases";
const MY_VOICES = "robot-voice-voices";
const SEARCH_LIMIT = 48;

const KNOBS: { key: RobotKnob; label: string; name: string; step: number }[] = [
  { key: "note", label: "PITCH", name: "Pitch", step: 1 },
  { key: "size", label: "SIZE", name: "Size of the robot", step: 0.01 },
  { key: "speed", label: "SPEED", name: "Talking speed", step: 0.01 },
  { key: "bright", label: "BRIGHT", name: "Brightness", step: 0.01 },
  { key: "vibrato", label: "VIBRATO", name: "Vibrato", step: 0.01 },
  { key: "metal", label: "METAL", name: "Metal tube", step: 0.01 },
  { key: "ring", label: "RING", name: "Ring modulator", step: 0.01 },
  { key: "grit", label: "GRIT", name: "Lo-fi grit", step: 0.01 },
  { key: "gate", label: "GATE", name: "Gate", step: 0.01 },
];
const knobText = (key: RobotKnob, v: number) =>
  key === "gate"
    ? v === 0
      ? "Off"
      : `${Math.round(-60 + v * 36)} dB`
    : key === "note"
      ? robotNoteName(v)
      : key === "size"
        ? v < 0.95
          ? `Big ${Math.round((1 - v) * 100)}`
          : v > 1.05
            ? `Small ${Math.round((v - 1) * 100)}`
            : "Normal"
        : key === "speed"
          ? `${Math.round(v * 100)}%`
          : `${Math.round(v * 100)}`;

function Chip({
  label,
  active,
  starred,
  onPick,
  onStar,
  onRemove,
}: {
  label: string;
  active: boolean;
  starred?: boolean;
  onPick: () => void;
  onStar?: () => void;
  onRemove?: () => void;
}) {
  return (
    <li className="robot-chip" data-on={active}>
      <button type="button" className="robot-chip-main" aria-pressed={active} onClick={onPick}>
        {label}
      </button>
      {onStar && (
        <button
          type="button"
          className="robot-chip-side"
          aria-pressed={!!starred}
          aria-label={starred ? `Remove ${label} from favorites` : `Favorite ${label}`}
          title={starred ? "Remove from favorites" : "Favorite · saved on this device"}
          onClick={onStar}
        >
          <Star className={`size-4${starred ? " fill-current" : ""}`} aria-hidden="true" />
        </button>
      )}
      {onRemove && (
        <button
          type="button"
          className="robot-chip-side"
          aria-label={`Delete ${label}`}
          onClick={onRemove}
        >
          <Trash2 className="size-4" aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

/** Hundreds of robot sayings and dozens of robot voices, made by a built-in talking machine. */
export function RobotVoice() {
  const { tracks, transport, addTrack, addClip, setPanel, updateTrack } = useStudioFields([
    "tracks",
    "transport",
    "addTrack",
    "addClip",
    "setPanel",
    "updateTrack",
  ]);
  const [text, setText] = useState("We are the machines");
  const [voice, setVoice] = useState<Voice>(() => ROBOT_VOICES[0]?.voice ?? DEFAULT_ROBOT_VOICE);
  const [voiceKey, setVoiceKey] = useState<string | null>(ROBOT_VOICES[0]?.id ?? null);
  const [phraseGroup, setPhraseGroup] = useState<RobotPhraseGroupId | "fav" | "mine">("robots");
  const [voiceGroup, setVoiceGroup] = useState<string>(ROBOT_VOICE_GROUPS[0] ?? "");
  const [query, setQuery] = useState("");
  const [grid, setGrid] = useState<RobotGridId>("free");
  const [made, setMade] = useState<RobotSpeech | null>(null);
  const [playing, setPlaying] = useState(false);
  const [voiceName, setVoiceName] = useState("");
  const [seed, setSeed] = useState(1);
  const starredPhrases = useStarred(PHRASE_STARS);
  const starredVoices = useStarred(VOICE_STARS);
  const myPhrases = useMyPresets<string>(MY_PHRASES);
  const myVoices = useMyPresets<Voice>(MY_VOICES);
  const source = useRef<AudioBufferSourceNode | null>(null);
  const hearNext = useRef(false);
  const robotTrack = useRef<string | null>(null);
  const bpm = transport.bpm || 120;
  const gridSeconds = robotGridSeconds(grid, bpm);

  const stop = useCallback(() => {
    const s = source.current;
    source.current = null;
    if (s) {
      s.onended = null;
      try {
        s.stop();
      } catch {
        /* already ended */
      }
    }
    setPlaying(false);
  }, []);
  useEffect(() => stop, [stop]);

  /** Plays straight to the speakers through the master; the song keeps playing. */
  const play = useCallback(
    (speech: RobotSpeech) => {
      stop();
      if (!speech.data.length) return;
      const engine = getEngine();
      const ctx = engine.init();
      if (ctx.state !== "running") void ctx.resume();
      const buffer = ctx.createBuffer(1, speech.data.length, speech.sampleRate);
      buffer.getChannelData(0).set(speech.data);
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      // Heard at the level it will have in the song, so trying voices never lights the clip warning.
      const level = ctx.createGain();
      level.gain.value = clipStartVolume(samplePeak(speech.data));
      node.connect(level);
      level.connect(engine.master ?? ctx.destination);
      node.onended = () => {
        if (source.current === node) {
          source.current = null;
          setPlaying(false);
        }
      };
      node.start();
      source.current = node;
      setPlaying(true);
    },
    [stop],
  );

  // The voice is worked out a moment after the last change, so dragging a knob stays smooth.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const speech = renderRobotSpeech(text, voice, undefined, { grid: gridSeconds });
      setMade(speech);
      if (hearNext.current) {
        hearNext.current = false;
        play(speech);
      }
    }, 160);
    return () => window.clearTimeout(timer);
  }, [text, voice, gridSeconds, play]);

  /** Wakes the sound output inside the tap, so the audition that follows is allowed to play. */
  const hear = () => {
    hearNext.current = true;
    const ctx = getEngine().init();
    if (ctx.state !== "running") void ctx.resume();
  };
  const say = (words: string) => {
    hear();
    if (words === text && made) play(made);
    setText(words);
  };
  const loadVoice = (key: string, next: Voice) => {
    hear();
    setVoiceKey(key);
    setVoice(normalizeRobotVoice(next));
  };
  const edit = (patch: Partial<Voice>) => {
    setVoiceKey(null);
    setVoice((v) => normalizeRobotVoice({ ...v, ...patch }));
  };

  const phrases = useMemo(() => {
    const q = query.trim();
    if (q) return searchRobotPhrases(q).slice(0, SEARCH_LIMIT);
    if (phraseGroup === "fav") return starredPhrases;
    if (phraseGroup === "mine") return myPhrases.map((p) => p.data);
    return searchRobotPhrases("", phraseGroup);
  }, [query, phraseGroup, starredPhrases, myPhrases]);
  const found = query.trim() ? searchRobotPhrases(query.trim()).length : 0;

  const voices = useMemo(() => {
    if (voiceGroup === "fav") return ROBOT_VOICES.filter((v) => starredVoices.includes(v.id));
    if (voiceGroup === "mine") return [];
    return ROBOT_VOICES.filter((v) => v.group === voiceGroup);
  }, [voiceGroup, starredVoices]);
  const currentVoice = ROBOT_VOICES.find((v) => v.id === voiceKey);
  const currentName =
    currentVoice?.name ??
    myVoices.find((v) => `my:${v.id}` === voiceKey)?.name ??
    (voiceKey?.startsWith("random:") ? `Random voice ${voiceKey.slice(7)}` : "Your own settings");
  const step = (dir: 1 | -1) => {
    const at = ROBOT_VOICES.findIndex((v) => v.id === voiceKey);
    const next =
      ROBOT_VOICES[(Math.max(0, at) + dir + ROBOT_VOICES.length) % ROBOT_VOICES.length] ??
      ROBOT_VOICES[0];
    if (!next) return;
    setVoiceGroup(next.group);
    loadVoice(next.id, next.voice);
  };

  const savePhrase = async () => {
    const words = text.trim();
    if (!words) return;
    if (myPhrases.some((p) => p.data.toLowerCase() === words.toLowerCase())) {
      toast.message("Those words are already in My phrases");
      return;
    }
    const where = await writeMyPresets(
      MY_PHRASES,
      withMyPreset(myPhrases, words, words, crypto.randomUUID()),
    );
    toast.success("Words saved to My phrases", { description: savedWhere(where) });
  };
  const saveVoice = async () => {
    const name = voiceName.trim();
    if (!name) {
      toast.message("Give the voice a name first");
      return;
    }
    const id = crypto.randomUUID();
    const list = withMyPreset(myVoices, name, voice, id);
    const where = await writeMyPresets(MY_VOICES, list);
    const saved = list.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (saved) setVoiceKey(`my:${saved.id}`);
    setVoiceName("");
    setVoiceGroup("mine");
    toast.success(`${name} saved to My voices`, { description: savedWhere(where) });
  };

  const label = text.trim().slice(0, 28) || "Robot voice";
  const wav = (speech: RobotSpeech) =>
    encodeWav({ left: speech.data, right: speech.data, sampleRate: speech.sampleRate });

  const addToSong = async () => {
    if (!made?.data.length) return;
    const url = URL.createObjectURL(wav(made));
    await getEngine().ensureBuffer(url);
    const existing = tracks.find((t) => t.id === robotTrack.current && t.kind === "audio");
    const id = existing?.id ?? addTrack("audio", "ROBOT VOICE", undefined, { keepPanel: true });
    // A new channel starts with headroom; one that already exists keeps the level you set.
    if (!existing) updateTrack(id, { volume: clipStartVolume(samplePeak(made.data)) });
    robotTrack.current = id;
    const start = Math.max(0, Math.round(getPlayStep()));
    const duration = made.data.length / made.sampleRate;
    addClip(id, {
      id: `robot-${Date.now()}`,
      name: label,
      url,
      peaks: peaksOf(made.data),
      duration,
      start,
      offset: 0,
      length: duration,
    });
    toast.success(`“${label}” added to the song`, {
      description: `On the ROBOT VOICE channel at bar ${Math.floor(start / stepsPerBar()) + 1}. Move the playhead to place the next one somewhere else.`,
    });
  };

  const sendToPad = async () => {
    if (!made?.data.length) return;
    const bank = getPadBank();
    const free = firstFreePad(bank);
    if (free < 0) {
      toast.error("All 64 pads are loaded", {
        description: "Delete a pad in the Pad Sampler, then send the voice again.",
      });
      return;
    }
    try {
      const file = new File([wav(made)], `${label}.wav`, { type: "audio/wav" });
      const loaded = await getEngine().loadSampleFile(file, label);
      setPadBank({ ...getPadBank(), [free]: makePad(loaded) });
      toast.success(`“${label}” is on pad ${padName(free)}`, {
        description:
          "Hold the pad to hear it; set the pad to One-shot to play it whole with a tap.",
        action: { label: "Open Pad Sampler", onClick: () => setPanel("pads") },
      });
    } catch {
      toast.error("The voice couldn't be put on a pad", { description: "Try again." });
    }
  };

  const download = () => {
    if (!made?.data.length) return;
    downloadBlob(wav(made), `robot-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.wav`);
  };

  const seconds = made ? made.data.length / made.sampleRate : 0;
  const empty = !made?.data.length;

  return (
    <section
      data-metal-tool="robotvoice"
      className="studio-metal robot-voice space-y-4 rounded-md border border-border bg-surface-1 p-4"
    >
      <header>
        <h2 className="font-mono text-sm font-bold tracking-[0.18em]">ROBOT VOICE GENERATOR</h2>
        <p className="text-xs text-muted-foreground">
          {ROBOT_PHRASE_COUNT} ready-made robot sayings and {ROBOT_VOICES.length} robot and
          vocoder-style voices for electro beats, plus any words you type. A talking machine built
          into SYNCLAB makes every voice: not a recording of a person and not AI, so it is free and
          unlimited. It speaks English and sounds like a machine on purpose.
        </p>
      </header>

      <div className="robot-screen bg-surface-2" aria-live="polite">
        <div className="robot-screen-top">
          <span className="robot-screen-voice">{currentName}</span>
          <span>
            {robotNoteName(voice.note)} · {seconds.toFixed(1)} s
          </span>
        </div>
        {empty ? (
          <p className="robot-screen-empty">Type some words or pick a saying.</p>
        ) : (
          <>
            <GeneratedWaveform data={made.data} label="Robot voice waveform" />
            <p className="robot-screen-words" aria-label="Words the robot says">
              {made.words.map((w, i) => (
                <span key={`${w.text}-${i}`} data-guessed={made.guessed.includes(w.text)}>
                  {w.text}
                </span>
              ))}
            </p>
          </>
        )}
        {!!made?.guessed.length && (
          <p className="robot-screen-note">
            Not in the robot’s word list, so read letter by letter:{" "}
            {[...new Set(made.guessed)].join(", ")}. Spell it the way it sounds if it comes out
            wrong.
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {playing ? (
          <Button size="lg" variant="destructive" className="min-h-12" onClick={stop}>
            <Square className="size-4 fill-current" /> Stop
          </Button>
        ) : (
          <Button
            size="lg"
            className="min-h-12"
            disabled={empty}
            onClick={() => made && play(made)}
          >
            <Play className="size-4" /> Hear it
          </Button>
        )}
        <Button
          size="lg"
          variant="secondary"
          className="min-h-12"
          disabled={empty}
          onClick={() => void addToSong()}
        >
          <Plus className="size-4" /> Add to song
        </Button>
        <Button
          size="lg"
          variant="secondary"
          className="min-h-12"
          disabled={empty}
          onClick={() => void sendToPad()}
        >
          <Grid2x2 className="size-4" /> Send to Pad Sampler
        </Button>
        <Button
          size="lg"
          variant="outline"
          className="min-h-12"
          disabled={empty}
          onClick={download}
        >
          <Download className="size-4" /> Download WAV
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="robot-card bg-surface-2">
          <h3>WORDS</h3>
          <div className="flex items-center gap-2">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={ROBOT_TEXT_MAX}
              aria-label="Words for the robot to say"
              placeholder="Type what the robot says"
              className="min-h-11 min-w-0 flex-1 rounded-md border border-border bg-surface-1 px-3 text-sm"
            />
            <Button
              size="sm"
              variant="outline"
              className="min-h-11 shrink-0"
              disabled={!text.trim()}
              onClick={() => void savePhrase()}
            >
              <Save className="size-4" /> Save words
            </Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Select
              value={phraseGroup}
              onValueChange={(v) => {
                setQuery("");
                setPhraseGroup(v as typeof phraseGroup);
              }}
            >
              <SelectTrigger className="h-11" aria-label="Kind of saying">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fav">★ Favorites ({starredPhrases.length})</SelectItem>
                <SelectItem value="mine">My phrases ({myPhrases.length})</SelectItem>
                {ROBOT_PHRASE_GROUPS.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.label} ({g.phrases.length})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search all sayings"
              placeholder={`Search all ${ROBOT_PHRASE_COUNT} sayings`}
              className="min-h-11 min-w-0 rounded-md border border-border bg-surface-1 px-3 text-sm"
            />
          </div>
          {query.trim() && (
            <p className="text-xs text-muted-foreground">
              {found === 0
                ? "No saying has those words. Type them in the box above and the robot will say them."
                : found > SEARCH_LIMIT
                  ? `Showing the first ${SEARCH_LIMIT} of ${found} sayings.`
                  : `${found} sayings found.`}
            </p>
          )}
          {!query.trim() && phrases.length === 0 && (
            <p className="text-xs text-muted-foreground">
              {phraseGroup === "fav"
                ? "No favorites yet. Tap the star beside a saying to keep it here."
                : "Nothing saved yet. Type words above and press Save words."}
            </p>
          )}
          <ul className="robot-chips" aria-label="Robot sayings">
            {phrases.map((p) => {
              const mine =
                phraseGroup === "mine" && !query.trim()
                  ? myPhrases.find((m) => m.data === p)
                  : undefined;
              return (
                <Chip
                  key={p}
                  label={p}
                  active={p === text}
                  starred={starredPhrases.includes(p)}
                  onPick={() => say(p)}
                  onStar={() => starPreset(PHRASE_STARS, p)}
                  {...(mine
                    ? {
                        onRemove: () =>
                          void writeMyPresets(
                            MY_PHRASES,
                            myPhrases.filter((m) => m.id !== mine.id),
                          ),
                      }
                    : {})}
                />
              );
            })}
          </ul>
        </div>

        <div className="robot-card bg-surface-2">
          <h3>VOICE</h3>
          <div className="flex items-center gap-2">
            <Button
              size="icon"
              variant="outline"
              className="size-11 shrink-0"
              aria-label="Previous voice"
              onClick={() => step(-1)}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Select value={voiceGroup} onValueChange={setVoiceGroup}>
              <SelectTrigger className="h-11 min-w-0 flex-1" aria-label="Kind of voice">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fav">★ Favorites ({starredVoices.length})</SelectItem>
                <SelectItem value="mine">My voices ({myVoices.length})</SelectItem>
                {ROBOT_VOICE_GROUPS.map((g) => (
                  <SelectItem key={g} value={g}>
                    {g} ({ROBOT_VOICES.filter((v) => v.group === g).length})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              size="icon"
              variant="outline"
              className="size-11 shrink-0"
              aria-label="Next voice"
              onClick={() => step(1)}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
          {voiceGroup === "fav" && voices.length === 0 && (
            <p className="text-xs text-muted-foreground">
              No favorites yet. Tap the star beside a voice to keep it here.
            </p>
          )}
          {voiceGroup === "mine" && myVoices.length === 0 && (
            <p className="text-xs text-muted-foreground">
              Nothing saved yet. Set the knobs, name the voice below and press Save voice.
            </p>
          )}
          <ul className="robot-chips" aria-label="Robot voices">
            {voiceGroup === "mine"
              ? myVoices.map((v) => (
                  <Chip
                    key={v.id}
                    label={v.name}
                    active={voiceKey === `my:${v.id}`}
                    onPick={() => loadVoice(`my:${v.id}`, v.data)}
                    onRemove={() =>
                      void writeMyPresets(
                        MY_VOICES,
                        myVoices.filter((m) => m.id !== v.id),
                      )
                    }
                  />
                ))
              : voices.map((v) => (
                  <Chip
                    key={v.id}
                    label={v.name}
                    active={voiceKey === v.id}
                    starred={starredVoices.includes(v.id)}
                    onPick={() => loadVoice(v.id, v.voice)}
                    onStar={() => starPreset(VOICE_STARS, v.id)}
                  />
                ))}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              className="min-h-11"
              onClick={() => {
                loadVoice(`random:${seed}`, randomRobotVoice(seed + Date.now()));
                setSeed((s) => s + 1);
              }}
            >
              <Dices className="size-4" /> New random voice
            </Button>
            <input
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              maxLength={40}
              aria-label="Name for this voice"
              placeholder="Name this voice"
              className="min-h-11 min-w-0 flex-1 rounded-md border border-border bg-surface-1 px-3 text-sm"
            />
            <Button
              size="sm"
              variant="outline"
              className="min-h-11 shrink-0"
              onClick={() => void saveVoice()}
            >
              <Save className="size-4" /> Save voice
            </Button>
          </div>
        </div>
      </div>

      <div className="robot-card bg-surface-2">
        <h3>SOUND CONTROLS</h3>
        <div className="robot-knobs" role="group" aria-label="Robot voice knobs">
          {KNOBS.map((k) => (
            <Knob
              key={k.key}
              label={k.label}
              ariaLabel={k.name}
              value={voice[k.key]}
              min={ROBOT_RANGES[k.key][0]}
              max={ROBOT_RANGES[k.key][1]}
              step={k.step}
              size={48}
              defaultValue={DEFAULT_ROBOT_VOICE[k.key]}
              format={(v) => knobText(k.key, v)}
              onChange={(v) => edit({ [k.key]: v })}
              onCommit={hear}
            />
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="robot-field">
            <span>Synth wave</span>
            <Select
              value={voice.wave}
              onValueChange={(v) => {
                hear();
                edit({ wave: v as Voice["wave"] });
              }}
            >
              <SelectTrigger className="h-11" aria-label="Synth wave">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROBOT_WAVES.map((w) => (
                  <SelectItem key={w.id} value={w.id}>
                    {w.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="robot-field">
            <span>Vocoder chord</span>
            <Select
              value={voice.chord}
              onValueChange={(v) => {
                hear();
                edit({ chord: v as Voice["chord"] });
              }}
            >
              <SelectTrigger className="h-11" aria-label="Vocoder chord">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROBOT_CHORDS.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="robot-field">
            <span>Melody of the words</span>
            <Select
              value={voice.melody}
              onValueChange={(v) => {
                hear();
                edit({ melody: v as Voice["melody"] });
              }}
            >
              <SelectTrigger className="h-11" aria-label="Melody of the words">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROBOT_MELODIES.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          <label className="robot-field">
            <span>Timing at {bpm} BPM</span>
            <Select
              value={grid}
              onValueChange={(v) => {
                hear();
                setGrid(v as RobotGridId);
              }}
            >
              <SelectTrigger className="h-11" aria-label="Word timing">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROBOT_GRIDS.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
        </div>
        <p className="text-xs text-muted-foreground">
          PITCH is the note the robot speaks on. A chord makes the vocoder sound: a synth chord
          shaped into words. SIZE makes a giant or a tiny robot, METAL adds a tube ring, RING a
          growl and GRIT the crunch of an old speech chip. GATE quiets noise between spoken sounds;
          turn it up for a tighter cutoff, or down to Off to keep the whole voice. The song keeps
          playing while you try voices.
        </p>
      </div>
    </section>
  );
}
