import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Bot, Drum, Mic2, Music2, Play, RefreshCw, Sparkles, Square, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AiUsesLeft, announceAiUse } from "./AiUsesLeft";
import { GeneratedWaveform } from "./GeneratedWaveform";
import { PatternWaveform } from "./PatternWaveform";
import { PreviewButtons } from "./PreviewButtons";
import { useStudio } from "@/lib/synclab/store";
import { usePlan } from "@/lib/synclab/plan";
import { usePreviewTrack } from "@/lib/synclab/use-preview-track";
import { getEngine } from "@/lib/synclab/audio-engine";
import { songContentBars } from "@/lib/synclab/bass-fit";
import { stepSeconds, stepsPerBar } from "@/lib/synclab/timebase";
import { TEST_MODE } from "@/lib/synclab/test-mode";
import {
  CHANT_IDEAS,
  DRUM_STYLES,
  arpeggio,
  chopPattern,
  counterMelody,
  detectKey,
  drumPattern,
  keyName,
  melodyCandidates,
  melodyOf,
  padChords,
  pickMelodyTrack,
  vocalLine,
  type DrumStyleId,
  type MatchHit,
  type MatchNote,
} from "@/lib/synclab/melody-match";
import {
  VOICE_STYLES,
  clipSource,
  decodeSpoken,
  renderChop,
  renderVoice,
  robotSample,
  type SpokenSample,
  type VoiceStyleId,
} from "@/lib/synclab/melody-match-render";
import { speakPhraseFn } from "@/utils/vocal-phrase.functions";

type PartKey = "voice" | "chop" | "drums" | "chords" | "answer" | "arp";
type ClipSource = ReturnType<typeof clipSource>;
/** Makes the part as a channel with the given name and returns its id. */
type Builder = (trackName: string) => string;

const SYNTH_SOUNDS: Record<"chords" | "answer" | "arp", string> = {
  chords: "Warehouse Pad",
  answer: "Bell Pluck",
  arp: "Metro Pluck",
};

function Card({
  icon,
  title,
  about,
  children,
}: {
  icon: ReactNode;
  title: string;
  about: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-md border border-border bg-surface-2 p-3">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 text-primary">{icon}</span>
        <div className="min-w-0">
          <h3 className="font-mono text-xs font-bold tracking-[0.16em]">{title}</h3>
          <p className="text-xs text-muted-foreground">{about}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

export function MelodyMatch() {
  const { tracks, transport, selectedId, addTrack, updateTrack, addClip } = useStudio();
  const { requirePremium } = usePlan();
  const speak = useServerFn(speakPhraseFn);
  const pv = usePreviewTrack();
  const barSteps = stepsPerBar();

  const [sourceId, setSourceId] = useState<string | null>(null);
  const candidates = useMemo(() => melodyCandidates(tracks), [tracks]);
  const source = useMemo(
    () => pickMelodyTrack(tracks, sourceId ?? selectedId),
    [tracks, sourceId, selectedId],
  );
  // Adding a part selects its new channel; keep matching the melody that was chosen first.
  useEffect(() => {
    if (source && sourceId !== source.id) setSourceId(source.id);
  }, [source, sourceId]);
  const mel = useMemo(
    () => (source ? melodyOf(source, barSteps) : null),
    [source?.notes, source?.steps, barSteps], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const key = useMemo(() => (mel ? detectKey(mel.notes) : null), [mel]);

  const [seed, setSeed] = useState<Record<PartKey, number>>({
    voice: 0,
    chop: 0,
    drums: 0,
    chords: 0,
    answer: 0,
    arp: 0,
  });
  const [active, setActive] = useState<PartKey | null>(null);
  const [working, setWorking] = useState<PartKey | null>(null);
  const [voice, setVoice] = useState<VoiceStyleId>("ah");
  const [drumStyle, setDrumStyle] = useState<DrumStyleId>("ghettotech");
  const [phrase, setPhrase] = useState("");
  const [speaker, setSpeaker] = useState<"woman" | "man">("woman");
  const [robot, setRobot] = useState(false);
  const [spoken, setSpoken] = useState<{ sample: SpokenSample; text: string } | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [hearing, setHearing] = useState(false);
  const hearRef = useRef<{ stop: () => void } | null>(null);
  useEffect(() => () => hearRef.current?.stop(), []);

  // A new drum channel gets its pads from the store; the hits are written once they exist.
  const pendingDrums = useRef<{ id: string; hits: MatchHit[]; steps: number } | null>(null);
  useEffect(() => {
    const p = pendingDrums.current;
    const t = p && tracks.find((x) => x.id === p.id);
    if (!p || !t?.pads) return;
    pendingDrums.current = null;
    updateTrack(p.id, {
      steps: p.steps,
      pads: t.pads.map((pad) => {
        const steps = new Array<number>(p.steps).fill(0);
        for (const h of p.hits) if (h.kind === pad.kind) steps[h.step] = h.velocity;
        return { ...pad, steps };
      }),
    });
  }, [tracks, updateTrack]);

  const notesBuilder =
    (notes: MatchNote[], steps: number, sound: string): Builder =>
    (trackName) => {
      const id = addTrack("instrument", trackName, sound, { keepPanel: true });
      updateTrack(id, {
        steps,
        notes: notes.map((n, k) => ({ ...n, id: `mm-${Date.now()}-${k}` })),
      });
      return id;
    };
  const drumsBuilder =
    (hits: MatchHit[], steps: number): Builder =>
    (trackName) => {
      const id = addTrack("drum", trackName, undefined, { keepPanel: true });
      pendingDrums.current = { id, hits, steps };
      return id;
    };
  /** One clip per repeat of the melody, as far as the song's music reaches. */
  const clipBuilder =
    (src: ClipSource, steps: number, clipName: string): Builder =>
    (trackName) => {
      const id = addTrack("audio", trackName, undefined, { keepPanel: true });
      const bars = Math.max(
        steps / barSteps,
        songContentBars(tracks, barSteps, stepSeconds(transport.bpm), transport.bars),
      );
      const repeats = Math.min(64, Math.max(1, Math.ceil((bars * barSteps) / steps)));
      for (let k = 0; k < repeats; k++)
        addClip(id, {
          id: `mm-${Date.now()}-${k}`,
          name: clipName,
          url: src.url,
          peaks: src.peaks,
          duration: src.duration,
          start: k * steps,
          offset: 0,
          length: src.duration,
        });
      return id;
    };

  const names: Record<PartKey, string> = {
    voice: voice === "robot" ? "ROBOT VOICE" : "SINGER",
    chop: robot ? "ROBOT VOCAL SAMPLE" : "VOCAL SAMPLE",
    drums: `${DRUM_STYLES.find((s) => s.id === drumStyle)?.label.toUpperCase()} DRUMS`,
    chords: "MATCH CHORDS",
    answer: "ANSWER MELODY",
    arp: "MATCH ARPEGGIO",
  };

  const chopSample = () => {
    if (!spoken || !key) return null;
    // The robot speaks on the song's home note, low in the voice.
    return robot ? robotSample(spoken.sample, 45 + ((key.root - 45 + 120) % 12)) : spoken.sample;
  };

  /** Rendered audio as a clip source the engine has already decoded, so its first bar is never missed. */
  const ready = async (buf: AudioBuffer) => {
    const src = clipSource(buf);
    await getEngine().ensureBuffer(src.url);
    return src;
  };

  /** Builds the part for the current settings (voices are rendered to audio first). */
  const prepare = async (part: PartKey, s = seed[part]): Promise<Builder | null> => {
    if (!mel || !key) return null;
    if (part === "voice") {
      const buf = await renderVoice(vocalLine(mel), transport.bpm, mel.steps, voice);
      return clipBuilder(await ready(buf), mel.steps, names.voice);
    }
    if (part === "chop") {
      const sample = chopSample();
      if (!sample) return null;
      const buf = await renderChop(
        sample,
        chopPattern(mel.steps, barSteps, s),
        transport.bpm,
        mel.steps,
      );
      return clipBuilder(await ready(buf), mel.steps, spoken?.text ?? names.chop);
    }
    if (part === "drums") return drumsBuilder(drumPattern(mel, barSteps, drumStyle, s), mel.steps);
    if (part === "chords")
      return notesBuilder(padChords(mel, key, barSteps), mel.steps, SYNTH_SOUNDS.chords);
    if (part === "answer")
      return notesBuilder(counterMelody(mel, key, barSteps, s), mel.steps, SYNTH_SOUNDS.answer);
    return notesBuilder(arpeggio(mel, key, barSteps, s), mel.steps, SYNTH_SOUNDS.arp);
  };

  const preview = async (part: PartKey, s = seed[part]) => {
    getEngine().init();
    setWorking(part);
    try {
      const build = await prepare(part, s);
      if (!build) return;
      pv.start((n) => build(n(names[part])));
      setActive(part);
    } catch {
      toast.error("That part couldn't be made", { description: "Try again." });
    } finally {
      setWorking(null);
    }
  };
  const add = async (part: PartKey) => {
    const name = names[part];
    if (!(active === part && pv.keep(name))) {
      getEngine().init();
      setWorking(part);
      try {
        const build = await prepare(part);
        if (!build) return;
        if (active) pv.stop();
        build(name);
      } catch {
        toast.error("That part couldn't be made", { description: "Try again." });
        return;
      } finally {
        setWorking(null);
      }
    }
    setActive(null);
    toast.success(`${name} added to the timeline`);
  };
  const another = (part: PartKey) => {
    const next = seed[part] + 1;
    setSeed((x) => ({ ...x, [part]: next }));
    if (active === part) void preview(part, next);
  };
  const stopPreview = () => {
    pv.stop();
    setActive(null);
  };

  const buttons = (part: PartKey, variations = true) => (
    <div className="mt-auto flex flex-wrap items-center gap-2">
      <PreviewButtons
        size="sm"
        pv={{ ...pv, stop: stopPreview }}
        active={pv.previewing && active === part}
        onPreview={() => void preview(part)}
        onAdd={() => void add(part)}
        addLabel="Add to song"
      />
      {variations && (
        <Button size="sm" variant="outline" className="min-h-9" onClick={() => another(part)}>
          <RefreshCw className="size-4" /> Another one
        </Button>
      )}
      {working === part && (
        <span className="animate-pulse text-xs text-muted-foreground">Making it…</span>
      )}
    </div>
  );

  const makeVoice = async () => {
    const text = phrase.trim();
    if (!text || speaking || !requirePremium("Spoken vocal samples")) return;
    setSpeaking(true);
    try {
      const res = await speak({ data: { text, voice: speaker } });
      announceAiUse();
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setSpoken({ sample: await decodeSpoken(res.mp3), text });
      if (active === "chop") stopPreview();
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      toast.error(
        /unauthor|401|sign in|jwt|session/i.test(msg)
          ? "Sign in to make a spoken voice, then try again."
          : "The voice couldn't be made. Check your connection and try again.",
      );
    } finally {
      setSpeaking(false);
    }
  };

  const hear = () => {
    if (hearing) {
      hearRef.current?.stop();
      return;
    }
    const sample = chopSample();
    if (!sample) return;
    const ctx = getEngine().init();
    const buf = ctx.createBuffer(1, sample.data.length, sample.sampleRate);
    buf.copyToChannel(new Float32Array(sample.data), 0);
    const node = ctx.createBufferSource();
    node.buffer = buf;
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

  const shownSample = useMemo(
    () => (spoken && key ? chopSample() : null),
    [spoken, robot, key], // eslint-disable-line react-hooks/exhaustive-deps
  );

  return (
    <section className="space-y-4 rounded-md border border-border bg-surface-1 p-4">
      <header className="flex items-start gap-2">
        <Wand2 className="mt-0.5 size-5 text-primary" />
        <div className="min-w-0">
          <h2 className="font-mono text-sm font-bold tracking-[0.18em]">MELODY MATCH</h2>
          <p className="text-xs text-muted-foreground">
            Adds parts written to fit a melody already in your song: a voice, a repeated vocal
            sample, drums, chords, an answering melody and an arpeggio. Listen with the song first,
            then add what you like. Each part lands on its own channel.
          </p>
        </div>
      </header>

      {!source || !mel || !key ? (
        <p className="rounded-md border border-border bg-surface-2 p-3 text-sm">
          There is no melody to match yet. Play or draw a few notes on a synth channel (or add one
          from the Melody Generator), then come back here.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-muted-foreground">Matching</span>
            <Select value={source.id} onValueChange={setSourceId}>
              <SelectTrigger aria-label="Melody to match" className="min-h-11 w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {candidates.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="font-mono text-muted-foreground" data-testid="match-summary">
              {keyName(key)} · {mel.steps / barSteps} {mel.steps / barSteps === 1 ? "bar" : "bars"}{" "}
              · {transport.bpm} BPM
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <Card
              icon={voice === "robot" ? <Bot className="size-4" /> : <Mic2 className="size-4" />}
              title="VOICE ON YOUR MELODY"
              about="A singer or a robot sings your melody's notes — no words, so there is nothing to write or sing. It is a voice made by the app, not a recorded person."
            >
              <div className="flex flex-wrap gap-2" role="group" aria-label="Voice">
                {VOICE_STYLES.map((v) => (
                  <Button
                    key={v.id}
                    size="sm"
                    variant={voice === v.id ? "default" : "outline"}
                    aria-pressed={voice === v.id}
                    className="min-h-9"
                    onClick={() => {
                      setVoice(v.id);
                      if (active === "voice") stopPreview();
                    }}
                  >
                    {v.label}
                  </Button>
                ))}
              </div>
              {buttons("voice", false)}
            </Card>

            <Card
              icon={<Sparkles className="size-4" />}
              title="REPEATED VOCAL SAMPLE"
              about="A short spoken phrase, repeated and stuttered on the beat like the vocal samples in Detroit ghetto tech. Pick a phrase or type your own; AI speaks it for you."
            >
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
              <input
                value={phrase}
                onChange={(e) => setPhrase(e.target.value)}
                maxLength={80}
                aria-label="Words to say"
                placeholder="Words to say (a few words work best)"
                className="min-h-11 rounded-md border border-border bg-surface-1 px-3 text-sm"
              />
              <div className="flex flex-wrap items-center gap-2">
                {(["woman", "man"] as const).map((who) => (
                  <Button
                    key={who}
                    size="sm"
                    variant={speaker === who ? "default" : "outline"}
                    aria-pressed={speaker === who}
                    className="min-h-9"
                    onClick={() => setSpeaker(who)}
                  >
                    {who === "woman" ? "Woman's voice" : "Man's voice"}
                  </Button>
                ))}
                <Button
                  size="sm"
                  variant={robot ? "default" : "outline"}
                  aria-pressed={robot}
                  className="min-h-9"
                  onClick={() => {
                    setRobot((r) => !r);
                    if (active === "chop") stopPreview();
                  }}
                >
                  <Bot className="size-4" /> Robot
                </Button>
              </div>
              {TEST_MODE ? (
                <p className="text-xs text-muted-foreground">
                  The spoken voice is switched off in test mode — nothing is sent.
                </p>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    className="min-h-9"
                    disabled={!phrase.trim() || speaking}
                    onClick={() => void makeVoice()}
                  >
                    <Sparkles className="size-4" />
                    {speaking ? "Making the voice…" : spoken ? "Say it again" : "Make the voice"}
                  </Button>
                  <span className="text-[11px] text-muted-foreground">
                    1 AI use per voice · Powered by ElevenLabs
                  </span>
                </div>
              )}
              {!TEST_MODE && <AiUsesLeft />}
              {spoken && shownSample && (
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
                        label={`Spoken voice: ${spoken.text}`}
                      />
                    </div>
                  </div>
                  {buttons("chop")}
                </>
              )}
            </Card>

            <Card
              icon={<Drum className="size-4" />}
              title="DRUMS FOR YOUR MELODY"
              about="A new beat that plays around your melody: it marks the melody's off-beat notes, answers where the melody rests and rolls into the repeat."
            >
              <div className="flex flex-wrap gap-2" role="group" aria-label="Drum style">
                {DRUM_STYLES.map((s) => (
                  <Button
                    key={s.id}
                    size="sm"
                    variant={drumStyle === s.id ? "default" : "outline"}
                    aria-pressed={drumStyle === s.id}
                    className="min-h-9"
                    onClick={() => {
                      setDrumStyle(s.id);
                      if (active === "drums") stopPreview();
                    }}
                  >
                    {s.label}
                  </Button>
                ))}
              </div>
              <PatternWaveform
                bpm={transport.bpm}
                label="Drum beat waveform"
                pattern={{
                  hits: drumPattern(mel, barSteps, drumStyle, seed.drums),
                  steps: mel.steps,
                }}
              />
              {buttons("drums")}
            </Card>

            <Card
              icon={<Music2 className="size-4" />}
              title="MORE SYNTHS"
              about="Extra synth parts in your melody's key, each on its own channel so you can change the sound or the notes afterwards."
            >
              {(
                [
                  ["chords", "Chords", "Long chords under the melody", false],
                  ["answer", "Answer melody", "A second line in the melody's gaps", true],
                  ["arp", "Arpeggio", "Fast broken chords", true],
                ] as const
              ).map(([part, label, hint, variations]) => (
                <div key={part} className="space-y-1.5 border-t border-border pt-2 first:border-0">
                  <p className="text-xs">
                    <span className="font-semibold">{label}</span>{" "}
                    <span className="text-muted-foreground">
                      · {hint} · {SYNTH_SOUNDS[part]}
                    </span>
                  </p>
                  {buttons(part, variations)}
                </div>
              ))}
            </Card>
          </div>
          <p className="text-xs text-muted-foreground">
            Voices land as audio made for the current tempo; if you change the tempo later, add them
            again. Drums and synth parts are ordinary notes you can edit.
          </p>
        </>
      )}
    </section>
  );
}
