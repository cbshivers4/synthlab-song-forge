import { SkinControls, skinBackground, useImageDrop } from "@/components/studio/SkinControls";
import { useSkin } from "@/lib/synclab/skins";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  MELODY_PRESETS,
  melodySoundFor,
  generatorSound,
  generatorPreviewSound,
  generatorTrackName,
  GENERATOR_CHORDS,
  ALL_CHORD_PRESETS,
  CUSTOM_CHORD_MAX_NOTES,
  CUSTOM_CHORD_SPAN,
  cleanCustomChord,
  intervalName,
  loadMyChords,
  saveMyChords,
  toggleCustomChordNote,
  withMyChord,
  type MyChord,
  defaultGeneratorHarmony,
  generatorChordPreset,
  generatorHarmonyNotes,
  generatorHarmonyPatch,
  generatorStartPattern,
  type GeneratorHarmony,
} from "@/lib/synclab/melody-generator";
import { ARP_RHYTHMS, DETROIT_ARPS } from "@/lib/synclab/arp-pattern";
import { bassPlaybackSound } from "@/lib/synclab/bass-playback-sound";
import { usePreviewTrack } from "@/lib/synclab/use-preview-track";
import { MELODY_GENERATOR_VOLUME } from "@/lib/synclab/tool-levels";
import { PreviewButtons } from "./PreviewButtons";
import { PatternWaveform } from "./PatternWaveform";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/synclab/store";
import { getBeatsPerBar, stepSeconds } from "@/lib/synclab/timebase";
import { fitBassline, songContentBars } from "@/lib/synclab/bass-fit";
import { getEngine } from "@/lib/synclab/audio-engine";
import { useLoopPreview } from "@/lib/synclab/use-loop-preview";
import { activeSongClock } from "@/lib/synclab/song-clock";
import { useIsLandscapePhone } from "@/hooks/use-mobile";
import { Copy, Dices, Play, RotateCcw, Square, Star, Trash2 } from "lucide-react";
import { SynthSoundPresets } from "./SynthSoundPresets";
import type { SynthPatch } from "@/lib/synclab/types";
import { BASS_SYNTHS, bassSoundsFor, type BassSynthId } from "@/lib/synclab/bass-synths";
import { NOTE_NAMES, PROGRESSIONS, rootsFromKey, rootsFromTracks } from "@/lib/synclab/bass-gen";
import {
  BLG_PRESETS,
  BLG_RATES,
  blgNotes,
  clampSteps,
  currentLine,
  defaultBlgPattern,
  presetPattern,
  randomLane,
  randomizeBlg,
  rateLen,
  type BlgPattern,
  type BlgRate,
} from "@/lib/synclab/bassline-player";
import { BlgDiamond, BlgLanePanel, BlgNoteDisplay, BlgStepper } from "./BasslineParts";
import { savedWhere, useMyPresets, withMyPreset, writeMyPresets } from "@/lib/synclab/my-presets";
import { SaveNamedButton } from "./SaveNamedButton";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PresetFavoriteContext } from "@/components/ui/preset-favorite-context";
import { FavoriteStar, starPreset } from "./FavoriteStar";
import { useStarred } from "@/lib/synclab/starred-presets";
import {
  setGeneratorFavorites,
  toggleGeneratorFavorite,
  useGeneratorFavorites,
} from "@/lib/synclab/generator-favorites";

/** A patch you saved: the pattern with everything that shapes how it plays. */
interface MyGeneratorPatch {
  pattern: BlgPattern;
  mode: "melody" | "bass";
  octave: number;
  sound: string;
  synth: BassSynthId;
  bars: number;
  minorKey: boolean;
  prog: string;
  harmony?: GeneratorHarmony;
  previewPatch?: SynthPatch;
}
const MY_PATCHES = "melody-generator";

const SLOTS = 8;

interface Session {
  harmony?: GeneratorHarmony;
  previewPatch?: SynthPatch;
  mode?: "melody" | "bass";
  slots: BlgPattern[];
  slot: number;
  names: (string | null)[];
  octave: number;
  sound: string;
  /** Which synth plays the line; older sessions had Sync 4 only. */
  synth?: BassSynthId;
  target?: string;
  bars: number;
  follow: boolean;
  minorKey: boolean;
  prog: string;
}
// Kept for this visit to the studio so switching panels doesn't lose your patterns (not saved in the project).
let session: Session | null = null;
const freshSession = (): Session => {
  const first = MELODY_PRESETS[0];
  if (!first) throw new Error("Missing melody recipe");
  return {
    mode: "melody",
    synth: /^Poly/.test(first.sound) ? "poly" : "spec4",
    slots: Array.from({ length: SLOTS }, (_, i) =>
      i === 0 ? presetPattern(first) : defaultBlgPattern(first.pattern.root),
    ),
    slot: 0,
    names: Array.from({ length: SLOTS }, (_, i) => (i === 0 ? first.label : null)),
    octave: first.octave,
    sound: first.sound,
    bars: 4,
    follow: false,
    minorKey: true,
    prog: "1-5-6-4",
  };
};

export function BassGenerator() {
  const skin = useSkin("bass");
  const skinDrop = useImageDrop("bass");
  const skinned = !!(skin.image || skin.color);
  const { tracks, transport, addTrack, updateTrack, setTransport } = useStudio();
  const barSteps = getBeatsPerBar() * 4;
  const [s, setS] = useState<Session>(() => session ?? freshSession());
  useEffect(() => {
    session = s;
  }, [s]);
  const pat = s.slots[s.slot]!;
  const set = (patch: Partial<Session>) =>
    setS((cur) => {
      const next = { ...cur, ...patch };
      if (!patch.previewPatch && ("sound" in patch || "synth" in patch || "target" in patch))
        delete next.previewPatch;
      return next;
    });
  /** Change the current pattern. Generator moves replace hand edits; `keepEdits` is for note-display edits. */
  const setPat = (patch: Partial<BlgPattern>, keepEdits = false) =>
    setS((cur) => {
      const slots = cur.slots.slice();
      const p = slots[cur.slot]!;
      slots[cur.slot] = {
        ...p,
        ...patch,
        edits: keepEdits || "edits" in patch ? (patch.edits ?? (keepEdits ? p.edits : null)) : null,
      };
      return { ...cur, slots };
    });

  const detected = useMemo(
    () => rootsFromTracks(tracks, s.bars, barSteps),
    [tracks, s.bars, barSteps],
  );
  const hasSong = detected.some((r) => r !== null);
  const useSong = s.follow && hasSong;
  const rootsPerBar = useMemo(() => {
    if (useSong) {
      let last = detected.find((r) => r !== null) ?? pat.root;
      return detected.map((r) => (r === null ? last : (last = r)));
    }
    return rootsFromKey(
      pat.root,
      s.minorKey,
      PROGRESSIONS.find((p) => p.id === s.prog)!.degrees,
      s.bars,
    );
  }, [useSong, detected, pat.root, s.minorKey, s.prog, s.bars]);

  const playbackPattern = useMemo(() => generatorStartPattern(pat), [pat]);
  const line = useMemo(() => currentLine(playbackPattern), [playbackPattern]);
  // Same roots, same line: sending the line to the preview track changes the song, which reads the
  // roots again; without this an unchanged line would be rebuilt and sent again and again.
  const rootsKey = rootsPerBar.join(",");
  const baseNotes = useMemo(
    () =>
      blgNotes(playbackPattern, {
        bars: s.bars,
        barSteps,
        octave: s.octave,
        rootsPerBar: rootsKey.split(",").map(Number),
      }),
    [playbackPattern, s.bars, barSteps, s.octave, rootsKey],
  );
  const harmony = useMemo(() => s.harmony ?? defaultGeneratorHarmony(), [s.harmony]);
  const notes = useMemo(
    () =>
      generatorHarmonyNotes(
        baseNotes,
        harmony,
        rootsKey.split(",").map(Number),
        barSteps,
        s.octave,
        s.bars * barSteps,
      ),
    [baseNotes, harmony, rootsKey, barSteps, s.octave, s.bars],
  );
  const setHarmony = (patch: Partial<GeneratorHarmony>) =>
    set({ harmony: { ...harmony, ...patch } });
  const chordPreset = generatorChordPreset(harmony.preset);
  const [myChords, setMyChords] = useState<MyChord[]>(() => loadMyChords());
  const [chordName, setChordName] = useState("");
  /** Replace the harmony; `custom` (a hand-built chord) is dropped unless given. */
  const putHarmony = (patch: Partial<GeneratorHarmony>, custom?: number[]) =>
    setS((cur) => {
      const next: GeneratorHarmony = { ...(cur.harmony ?? defaultGeneratorHarmony()), ...patch };
      if (custom) next.custom = custom;
      else delete next.custom;
      return { ...cur, harmony: next };
    });
  const builtChord = !chordPreset && harmony.custom ? cleanCustomChord(harmony.custom) : null;
  const savedChord = builtChord
    ? (myChords.find((c) => c.intervals.join() === builtChord.join()) ?? null)
    : null;
  const chooseChordPreset = (id: string) => {
    if (id === "build") {
      // start from whatever chord is sounding now, so the builder never opens empty
      const from = chordPreset?.intervals ??
        harmony.custom ??
        GENERATOR_CHORDS.find((c) => c.id === harmony.chord)?.intervals ?? [0, 3, 7];
      putHarmony({ output: harmony.output === "notes" ? "chords" : harmony.output, preset: null }, [
        ...cleanCustomChord([...from]),
      ]);
      return;
    }
    if (id.startsWith("my:")) {
      const mine = myChords.find((c) => `my:${c.id}` === id);
      if (mine) {
        putHarmony({ preset: null }, mine.intervals);
        setChordName(mine.name);
      }
      return;
    }
    const preset = generatorChordPreset(id);
    if (!preset) {
      putHarmony({ preset: null });
      return;
    }
    putHarmony({
      output: "chords",
      preset: preset.id,
      chord: preset.chord,
      inversion: preset.inversion,
    });
  };
  const saveBuiltChord = () => {
    if (!builtChord) return;
    const name = chordName.trim();
    if (!name) {
      toast.error("Give your chord a name first");
      return;
    }
    if (builtChord.length < 2) {
      toast.error("Pick at least one more note for your chord");
      return;
    }
    const next = withMyChord(myChords, name, builtChord, crypto.randomUUID());
    setMyChords(next);
    saveMyChords(next);
    toast.success(`Saved "${name}" to My chords`);
  };
  const deleteSavedChord = () => {
    if (!savedChord) return;
    const next = myChords.filter((c) => c.id !== savedChord.id);
    setMyChords(next);
    saveMyChords(next);
    toast.success(`Removed "${savedChord.name}" from My chords`);
  };
  const melody = s.mode === "melody";
  const presets = melody ? MELODY_PRESETS : BLG_PRESETS;
  const genres = [...new Set(presets.map((p) => p.genre))];
  const synth: BassSynthId = s.synth ?? "spec4";
  const target = s.target ?? "new";
  const synthTracks = tracks.filter(
    (t) => (t.kind === "instrument" || t.kind === "midi") && !t.name.startsWith("PREVIEW · "),
  );
  const destination = synthTracks.find((t) => t.id === target);
  const sounds = bassSoundsFor("spec4");
  const sound = useMemo(
    () =>
      generatorPreviewSound(
        destination
          ? bassPlaybackSound(synth, s.sound, destination)
          : generatorSound(synth, s.sound, melody),
        s.previewPatch,
      ),
    [synth, s.sound, destination, melody, s.previewPatch],
  );
  const drawPatch = useMemo(
    () => generatorHarmonyPatch(sound.patch, harmony.output),
    [sound.patch, harmony.output],
  );
  const name = s.names[s.slot] ?? `Pattern ${s.slot + 1}`;
  const label = name.toUpperCase();
  const trackName = generatorTrackName(synth, label, melody);
  const total = s.bars * barSteps;
  const loopBars = (clampSteps(pat.steps) * rateLen(pat.rate)) / barSteps;
  // Only the offline picture waits: never build a whole waveform before the live preset swap.
  const [settled, setSettled] = useState(() => ({
    notes,
    patch: drawPatch,
    steps: total,
    bpm: transport.bpm,
  }));
  useEffect(() => {
    const t = setTimeout(
      () => setSettled({ notes, patch: drawPatch, steps: total, bpm: transport.bpm }),
      160,
    );
    return () => clearTimeout(t);
  }, [notes, drawPatch, total, transport.bpm]);

  const pv = usePreviewTrack({ loopUntilStop: true });
  // The bassline fills only the bars your song already has (an 8-bar beat gets 8 bars of bass),
  // or the whole song when the timeline is still empty; it never runs past the song end.
  const contentBars = useMemo(
    () =>
      songContentBars(
        tracks,
        barSteps,
        stepSeconds(transport.bpm),
        transport.bars,
        target !== "new" ? [target] : [],
      ),
    [tracks, barSteps, transport.bpm, transport.bars, target],
  );
  const fillBars = Math.min(transport.bars, contentBars || transport.bars);
  const fit = (n: typeof notes) => fitBassline(n, total, fillBars, transport.bars, barSteps);
  const build = (trackName: string) => {
    const id = addTrack("instrument", trackName, sound.instrument, { keepPanel: true });
    // starts with headroom so the line sits in the song instead of lighting the clip warning
    updateTrack(id, { ...fit(notes), patch: drawPatch, volume: MELODY_GENERATOR_VOLUME });
    return id;
  };
  const { previewing, update: updatePreview } = pv;
  const sent = useRef<unknown>(null);
  useEffect(() => {
    if (!previewing) {
      sent.current = null;
      return;
    }
    // Notes and sound go to the running preview track in place, so nothing stops and restarts.
    const patch = drawPatch;
    const last = sent.current as { notes: unknown; patch: unknown } | null;
    if (last === null) {
      sent.current = { notes, patch };
      return;
    }
    if (last.notes === notes && last.patch === patch) return;
    sent.current = { notes, patch };
    updatePreview({
      ...fitBassline(notes, total, fillBars, transport.bars, barSteps),
      ...(last.patch === patch ? {} : { patch: drawPatch, instrument: sound.instrument }),
    });
  }, [
    previewing,
    notes,
    synth,
    s.sound,
    drawPatch,
    sound.instrument,
    total,
    fillBars,
    transport.bars,
    barSteps,
    updatePreview,
  ]);
  const preview = () => pv.start((n) => build(n(trackName)));

  const phone = useIsLandscapePhone();
  const solo = useLoopPreview();
  const { playing: soloPlaying, play: soloPlay } = solo;
  const playSolo = () => {
    try {
      soloPlay({ notes, patch: drawPatch, steps: total }, transport.bpm);
    } catch {
      toast.error("Preview unavailable", {
        description: "This browser couldn't play the pattern preview.",
      });
    }
  };
  // While it runs, every knob, slider, patch or synth change is handed over at once.
  useLayoutEffect(() => {
    if (soloPlaying) soloPlay({ notes, patch: drawPatch, steps: total }, transport.bpm);
  }, [soloPlaying, soloPlay, notes, drawPatch, total, transport.bpm]);

  const create = () => {
    solo.stop();
    const dest = synthTracks.find((t) => t.id === target);
    if (dest) {
      pv.stop();
      updateTrack(dest.id, {
        ...fit(notes),
        ...(s.previewPatch || harmony.output !== "notes"
          ? { patch: drawPatch, instrument: sound.instrument }
          : {}),
      });
      toast.success(`Pattern sent to ${dest.name}`, {
        description: `Fills ${fillBars} bar${fillBars > 1 ? "s" : ""}, played by that track's own sound.`,
      });
      return;
    }
    const previewTrackId = pv.previewTrackId;
    if (pv.keep(trackName)) {
      if (previewTrackId) set({ target: previewTrackId });
      toast.success("Pattern added");
      return;
    }
    const id = build(trackName);
    set({ target: id });
    toast.success("Pattern added", {
      description: `Fills ${fillBars} bar${fillBars > 1 ? "s" : ""} to match your song — edit the notes in the piano roll.`,
    });
  };

  const presetIdx = presets.findIndex((p) => p.label === s.names[s.slot]);
  const myPatches = useMyPresets<MyGeneratorPatch>(MY_PATCHES);
  const myPatch = presetIdx < 0 ? myPatches.find((p) => p.name === s.names[s.slot]) : undefined;
  const favorites = useGeneratorFavorites();
  const chordFavorites = useStarred("generator-chord");
  const factoryPreset = presets[presetIdx];
  // Bass and melody recipes keep separate stars; a saved patch is starred once and listed in both modes.
  const recipeKey = melody ? "melody" : "bass";
  const favoriteId = factoryPreset
    ? `${recipeKey}:${factoryPreset.id}`
    : myPatch
      ? `my:${myPatch.id}`
      : null;
  const favorite = favoriteId !== null && favorites.includes(favoriteId);
  const favoriteRecipes = presets.filter((p) => favorites.includes(`${recipeKey}:${p.id}`));
  const favoritePatches = myPatches.filter((p) => favorites.includes(`my:${p.id}`));
  const toggleFavorite = (id = favoriteId) => {
    if (!id) return;
    const persisted = setGeneratorFavorites(toggleGeneratorFavorite(favorites, id));
    if (!persisted)
      toast.warning("Favorite kept for this visit only", {
        description: "This device could not store your favorites.",
      });
  };
  const saveMyPatch = (patchName: string) => {
    const data: MyGeneratorPatch = {
      pattern: structuredClone(pat),
      mode: s.mode ?? "bass",
      octave: s.octave,
      sound: s.sound,
      synth,
      bars: s.bars,
      minorKey: s.minorKey,
      prog: s.prog,
      ...(s.harmony ? { harmony: structuredClone(s.harmony) } : {}),
      // Granular sounds point at audio loaded for this visit only, so they aren't stored.
      ...(s.previewPatch && !s.previewPatch.granular
        ? { previewPatch: structuredClone(s.previewPatch) }
        : {}),
    };
    rename(patchName.trim().slice(0, 40));
    void writeMyPresets(
      MY_PATCHES,
      withMyPreset(myPatches, patchName, data, crypto.randomUUID()),
    ).then((where) =>
      (where === "visit" ? toast.error : toast.success)(`"${patchName}" · PATCH › My patches`, {
        description: savedWhere(where),
      }),
    );
  };
  const loadMyPatch = (id: string) => {
    const saved = myPatches.find((p) => `my:${p.id}` === id);
    if (!saved) return;
    const d = saved.data;
    setS((cur) => {
      const slots = cur.slots.slice();
      slots[cur.slot] = structuredClone(d.pattern);
      const names = cur.names.slice();
      names[cur.slot] = saved.name;
      const { previewPatch: _p, harmony: _h, ...rest } = cur;
      return {
        ...rest,
        slots,
        names,
        mode: d.mode,
        octave: d.octave,
        sound: d.sound,
        synth: d.synth,
        bars: d.bars,
        minorKey: d.minorKey,
        prog: d.prog,
        ...(d.harmony ? { harmony: structuredClone(d.harmony) } : {}),
        ...(d.previewPatch ? { previewPatch: structuredClone(d.previewPatch) } : {}),
      };
    });
    toast.success(saved.name, { description: "Your saved patch" });
  };
  const presetStyle = drawPatch.granular
    ? "granular"
    : drawPatch.modular
      ? "modular"
      : /acid|td-3/i.test(destination?.name ?? drawPatch.name)
        ? "acid"
        : /^poly/i.test(drawPatch.name)
          ? "poly"
          : synth;

  const loadPreset = (i: number) => {
    const p = presets[(i + presets.length) % presets.length];
    if (!p) return;
    setS((cur) => {
      const slots = cur.slots.slice();
      slots[cur.slot] = presetPattern(p);
      const names = cur.names.slice();
      names[cur.slot] = p.label;
      // A patch brings its Sync 4 sound; another chosen synth keeps its own sound.
      const keep = cur.mode === "melody" || (cur.synth ?? "spec4") !== "spec4";
      const next = { ...cur, slots, names, sound: keep ? cur.sound : p.sound, octave: p.octave };
      if (!keep) delete next.previewPatch;
      return next;
    });
    toast.success(p.label, {
      description: `${p.genre} · ${p.sound}${transport.bpm !== p.bpm ? ` · usually ${p.bpm} BPM` : ""}`,
      action:
        transport.bpm !== p.bpm
          ? { label: `Use ${p.bpm} BPM`, onClick: () => setTransport({ bpm: p.bpm }) }
          : undefined,
    });
  };
  const rename = (n: string | null) =>
    setS((cur) => {
      const names = cur.names.slice();
      names[cur.slot] = n;
      return { ...cur, names };
    });
  const randomize = () => {
    setPat(randomizeBlg(pat));
    rename("Random");
  };
  const copyToNext = () => {
    const to = (s.slot + 1) % SLOTS;
    setS((cur) => {
      const slots = cur.slots.slice();
      const p = slots[cur.slot]!;
      slots[to] = {
        ...p,
        on: { ...p.on },
        off: { ...p.off },
        edits: p.edits ? p.edits.map((c) => (c ? { ...c } : null)) : null,
      };
      const names = cur.names.slice();
      names[to] = cur.names[cur.slot] ?? null;
      return { ...cur, slots, names, slot: to };
    });
    toast.success(`Copied to pattern ${to + 1}`, {
      description: "Change it there to make a variation.",
    });
  };

  const audition = (iv: number) => {
    const e = getEngine();
    e.init();
    e.playNote(
      "bassgen-audition",
      drawPatch,
      Math.max(12, 12 * (s.octave + 1) + pat.root + iv),
      0.25,
      0.85,
    );
  };

  // Step light: where the bass is in the pattern while a preview plays (20 fps, drawn straight on the display).
  const playPos = (): number | null => {
    const L = clampSteps(pat.steps),
      rl = rateLen(pat.rate);
    let at: number | null = null;
    const ph = solo.playing ? solo.phase() : null;
    if (ph != null) at = ph * total;
    else if (pv.previewing) {
      const now = getEngine().ctx?.currentTime;
      const c = now == null ? null : activeSongClock(now);
      if (c && now != null) at = (((c.step + (now - c.time) / c.dur) % total) + total) % total;
    }
    return at == null ? null : Math.floor(at / rl) % L;
  };

  const actions = (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Run or add pattern">
      {solo.playing ? (
        <Button size="lg" variant="destructive" className="min-h-12" onClick={solo.stop}>
          <Square className="size-4 fill-current" /> Stop run
        </Button>
      ) : (
        <Button
          size="lg"
          variant="secondary"
          className="min-h-12"
          onClick={playSolo}
          title="Plays only this pattern, looped — it doesn't start your song, and stays in time with it if the song is already playing"
        >
          <Play className="size-4" /> Run pattern
        </Button>
      )}
      {phone ? (
        <Button size="lg" className="min-h-12" onClick={create}>
          {target === "new" ? "Add pattern to timeline" : "Send notes to track"}
        </Button>
      ) : (
        <PreviewButtons
          pv={pv}
          onPreview={() => {
            solo.stop();
            preview();
          }}
          onAdd={create}
          addLabel={target === "new" ? "Add pattern to timeline" : "Send notes to track"}
        />
      )}
    </div>
  );

  return (
    <section
      className={`bassgen-device blg space-y-3 rounded-md border border-border bg-surface-1 p-4${skinned ? " studio-wallpaper" : ""}`}
      data-skin-panel="bass"
      style={skinBackground(skin)}
      {...skinDrop}
    >
      <SkinControls skinKey="bass" image />
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="bassgen-brand">
            SYNCLAB <b>Melody Generator</b>
          </h2>
          <p className="text-xs text-muted-foreground">Melodies · basslines · synth sequences</p>
        </div>
        {actions}
        <div className="blg-patterns" role="radiogroup" aria-label="Pattern slot">
          <span className="blg-label">PATTERN</span>
          {Array.from({ length: SLOTS }, (_, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={s.slot === i}
              title={s.names[i] ?? `Pattern ${i + 1}`}
              onClick={() => set({ slot: i })}
              className={`blg-slot${s.slot === i ? " is-on" : ""}${s.names[i] || s.slots[i]!.edits ? " has-data" : ""}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </header>

      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Pattern type">
        {(["melody", "bass"] as const).map((mode) => (
          <Button
            key={mode}
            variant={(s.mode ?? "bass") === mode ? "default" : "secondary"}
            role="radio"
            aria-checked={(s.mode ?? "bass") === mode}
            onClick={() => {
              const first = (mode === "melody" ? MELODY_PRESETS : BLG_PRESETS)[0];
              if (!first) return;
              setS((cur) => {
                const slots = cur.slots.slice();
                slots[cur.slot] = presetPattern(first);
                const names = cur.names.slice();
                names[cur.slot] = first.label;
                const { previewPatch: _previousPreview, ...rest } = cur;
                return {
                  ...rest,
                  mode,
                  slots,
                  names,
                  octave: first.octave,
                  synth: /^Poly/.test(first.sound) ? "poly" : "spec4",
                  sound: first.sound,
                };
              });
            }}
          >
            {mode === "melody" ? "Melodies" : "Bass patterns"}
          </Button>
        ))}
      </div>
      <div className="blg-lcd-row">
        <div
          className="flex flex-wrap items-center gap-2"
          role="radiogroup"
          aria-label="Note output"
        >
          {(["notes", "chords", "arp"] as const).map((output) => (
            <Button
              key={output}
              role="radio"
              aria-checked={harmony.output === output}
              variant={harmony.output === output ? "default" : "secondary"}
              onClick={() => setHarmony({ output })}
            >
              {output === "notes" ? "Single notes" : output === "chords" ? "Chords" : "Arp"}
            </Button>
          ))}
        </div>
        {harmony.output !== "notes" && (
          <>
            <div className="blg-lcd">
              <span className="blg-label">CHORD PRESET</span>
              <PresetFavoriteContext.Provider
                value={{
                  ids: [
                    ...ALL_CHORD_PRESETS.map((p) => p.id),
                    ...myChords.map((p) => `my:${p.id}`),
                  ],
                  favorites: chordFavorites,
                  name: (id) =>
                    ALL_CHORD_PRESETS.find((p) => p.id === id)?.label ??
                    myChords.find((p) => `my:${p.id}` === id)?.name ??
                    id,
                  toggle: (id) => starPreset("generator-chord", id),
                }}
              >
                <Select
                  value={
                    chordPreset?.id ??
                    (builtChord ? (savedChord ? `my:${savedChord.id}` : "build") : "custom")
                  }
                  onValueChange={(value) =>
                    chooseChordPreset(value.startsWith("fav:") ? value.slice(4) : value)
                  }
                >
                  <SelectTrigger aria-label="Chord preset" className="blg-select min-w-44 max-w-72">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-80">
                    <SelectItem value="custom">Chord type menu</SelectItem>
                    <SelectItem value="build">Build my own chord…</SelectItem>
                    {chordFavorites.length > 0 && (
                      <SelectGroup>
                        <SelectLabel>★ Favorites</SelectLabel>
                        {[
                          ...ALL_CHORD_PRESETS.map((p) => ({ id: p.id, name: p.label })),
                          ...myChords.map((p) => ({ id: `my:${p.id}`, name: p.name })),
                        ]
                          .filter((p) => chordFavorites.includes(p.id))
                          .map((p) => (
                            <SelectItem key={`fav:${p.id}`} value={`fav:${p.id}`}>
                              {p.name}
                            </SelectItem>
                          ))}
                      </SelectGroup>
                    )}
                    {myChords.length > 0 && (
                      <SelectGroup>
                        <SelectLabel>My chords</SelectLabel>
                        {myChords.map((c) => (
                          <SelectItem key={c.id} value={`my:${c.id}`}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    )}
                    {[...new Set(ALL_CHORD_PRESETS.map((preset) => preset.group))].map((group) => (
                      <SelectGroup key={group}>
                        <SelectLabel>{group}</SelectLabel>
                        {ALL_CHORD_PRESETS.filter((preset) => preset.group === group).map(
                          (preset) => (
                            <SelectItem key={preset.id} value={preset.id}>
                              {preset.label}
                            </SelectItem>
                          ),
                        )}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
              </PresetFavoriteContext.Provider>
            </div>
            <label className="blg-lcd">
              <span className="blg-label">CHORD TYPE</span>
              <select
                className="blg-select"
                aria-label="Chord type"
                value={harmony.chord}
                title={
                  chordPreset
                    ? "Changing this switches from the preset to a Custom chord."
                    : "Chord quality stacked on every source note"
                }
                onChange={(e) => putHarmony({ chord: e.target.value, preset: null })}
              >
                {GENERATOR_CHORDS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="blg-lcd">
              <span className="blg-label">INVERSION</span>
              <select
                className="blg-select"
                aria-label="Chord inversion"
                value={harmony.inversion}
                onChange={(e) => setHarmony({ inversion: Number(e.target.value) })}
              >
                {[0, 1, 2].map((i) => (
                  <option key={i} value={i}>
                    {i === 0 ? "Root position" : `${i}${i === 1 ? "st" : "nd"} inversion`}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        {harmony.output !== "notes" && builtChord && (
          <div className="blg-chord-builder" role="group" aria-label="Build my own chord">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="blg-label">
                MY CHORD · {builtChord.map(intervalName).join(" · ")}
              </span>
              <span className="blg-label">
                {builtChord.length}/{CUSTOM_CHORD_MAX_NOTES} NOTES · ROOT {NOTE_NAMES[pat.root]}
              </span>
            </div>
            <div className="blg-chord-keys">
              {Array.from({ length: CUSTOM_CHORD_SPAN + 1 }, (_, iv) => {
                const on = builtChord.includes(iv);
                const black = [1, 3, 6, 8, 10].includes((pat.root + iv) % 12);
                return (
                  <button
                    key={iv}
                    type="button"
                    className="blg-chord-key"
                    data-black={black ? "" : undefined}
                    aria-pressed={on}
                    aria-label={`${NOTE_NAMES[(pat.root + iv) % 12]} (${intervalName(iv)})`}
                    title={
                      iv === 0
                        ? "The root is always part of the chord"
                        : `${NOTE_NAMES[(pat.root + iv) % 12]} · ${intervalName(iv)}`
                    }
                    disabled={iv === 0 || (!on && builtChord.length >= CUSTOM_CHORD_MAX_NOTES)}
                    onClick={() =>
                      putHarmony({ preset: null }, toggleCustomChordNote(builtChord, iv))
                    }
                  >
                    {NOTE_NAMES[(pat.root + iv) % 12]}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                className="blg-select min-w-0 flex-1"
                aria-label="Chord name"
                placeholder="Name this chord"
                maxLength={40}
                value={chordName}
                onChange={(e) => setChordName(e.target.value)}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === "Enter") saveBuiltChord();
                }}
              />
              <Button size="sm" onClick={saveBuiltChord}>
                Save chord
              </Button>
              {savedChord && (
                <Button size="sm" variant="secondary" onClick={deleteSavedChord}>
                  Delete "{savedChord.name}"
                </Button>
              )}
            </div>
            <p className="blg-label !font-normal !tracking-normal normal-case">
              Tap keys to add or remove notes, up to two octaves above the root. The chord is
              stacked on every note of the pattern and follows your key. Saved chords stay on this
              device under My chords.
            </p>
          </div>
        )}
        {harmony.output === "arp" && (
          <>
            <label className="blg-lcd">
              <span className="blg-label">DETROIT ELECTRO ARP</span>
              <select
                className="blg-select"
                aria-label="Detroit electro arpeggio"
                value={
                  DETROIT_ARPS.find((p) => JSON.stringify(p.arp) === JSON.stringify(harmony.arp))
                    ?.id ?? ""
                }
                onChange={(e) => {
                  const recipe = DETROIT_ARPS.find((p) => p.id === e.target.value);
                  if (recipe)
                    setHarmony({ arp: { ...recipe.arp, notes: [...(recipe.arp.notes ?? [])] } });
                }}
              >
                <option value="">Choose a groove / Custom</option>
                {DETROIT_ARPS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="blg-lcd">
              <span className="blg-label">ARP RATE</span>
              <select
                className="blg-select"
                aria-label="Arp rate"
                value={harmony.arp.rate}
                onChange={(e) =>
                  setHarmony({ arp: { ...harmony.arp, rate: Number(e.target.value) } })
                }
              >
                {BLG_RATES.map((r) => (
                  <option key={r.id} value={r.len}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="blg-lcd">
              <span className="blg-label">DIRECTION</span>
              <select
                className="blg-select"
                aria-label="Arp direction"
                value={harmony.arp.direction}
                onChange={(e) =>
                  setHarmony({
                    arp: {
                      ...harmony.arp,
                      direction: e.target.value as SynthPatch["arp"]["direction"],
                    },
                  })
                }
              >
                {["up", "down", "updown", "alternate", "random"].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
            <label className="blg-lcd">
              <span className="blg-label">RHYTHM</span>
              <select
                className="blg-select"
                aria-label="Arp rhythm"
                value={harmony.arp.rhythm ?? ""}
                onChange={(e) => setHarmony({ arp: { ...harmony.arp, rhythm: e.target.value } })}
              >
                {ARP_RHYTHMS.map((r) => (
                  <option key={r.id} value={r.steps}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <BlgStepper
              label="ARP OCTAVES"
              value={harmony.arp.octaves}
              min={1}
              max={3}
              onChange={(octaves) => setHarmony({ arp: { ...harmony.arp, octaves } })}
            />
            <BlgStepper
              label="ARP GATE"
              value={Math.round(harmony.arp.gate * 100)}
              min={10}
              max={100}
              step={5}
              format={(v) => `${v}%`}
              onChange={(gate) => setHarmony({ arp: { ...harmony.arp, gate: gate / 100 } })}
            />
          </>
        )}
      </div>
      <div className="blg-lcd-row">
        <div className="blg-lcd">
          <span className="blg-label">PATCH</span>
          <span className="flex items-center gap-1">
            <button
              type="button"
              className="blg-arrow"
              aria-label="Previous patch"
              onClick={() => loadPreset(presetIdx < 0 ? -1 : presetIdx - 1)}
            >
              ◀
            </button>
            <PresetFavoriteContext.Provider
              value={{
                ids: [
                  ...presets.map((p) => `${recipeKey}:${p.id}`),
                  ...myPatches.map((p) => `my:${p.id}`),
                ],
                favorites,
                name: (id) =>
                  myPatches.find((p) => `my:${p.id}` === id)?.name ??
                  presets.find((p) => `${recipeKey}:${p.id}` === id)?.label ??
                  name,
                toggle: toggleFavorite,
              }}
            >
              <Select
                value={favoriteId ?? "custom"}
                onValueChange={(value) => {
                  const id = value.startsWith("fav:") ? value.slice(4) : value;
                  if (id.startsWith("my:")) loadMyPatch(id);
                  else loadPreset(presets.findIndex((p) => `${recipeKey}:${p.id}` === id));
                }}
              >
                <SelectTrigger aria-label="Pattern recipe" className="blg-select min-w-44 max-w-72">
                  <SelectValue placeholder={name} />
                </SelectTrigger>
                <SelectContent className="max-h-80">
                  {presetIdx < 0 && !myPatch && (
                    <SelectItem value="custom" disabled>
                      {name}
                    </SelectItem>
                  )}
                  {(favoriteRecipes.length > 0 || favoritePatches.length > 0) && (
                    <SelectGroup>
                      <SelectLabel>★ Favorites</SelectLabel>
                      {favoriteRecipes.map((p) => (
                        <SelectItem key={`fav:${p.id}`} value={`fav:${recipeKey}:${p.id}`}>
                          {p.label}
                        </SelectItem>
                      ))}
                      {favoritePatches.map((p) => (
                        <SelectItem key={`fav:my:${p.id}`} value={`fav:my:${p.id}`}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  )}
                  {myPatches.length > 0 && (
                    <SelectGroup>
                      <SelectLabel>My patches</SelectLabel>
                      {myPatches.map((p) => (
                        <SelectItem key={p.id} value={`my:${p.id}`}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  )}
                  {genres.map((g) => (
                    <SelectGroup key={g}>
                      <SelectLabel>{g}</SelectLabel>
                      {presets
                        .filter((p) => p.genre === g)
                        .map((p) => (
                          <SelectItem key={p.id} value={`${recipeKey}:${p.id}`}>
                            {p.label}
                          </SelectItem>
                        ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </PresetFavoriteContext.Provider>
            <button
              type="button"
              className="blg-arrow"
              aria-label="Next patch"
              onClick={() => loadPreset(presetIdx + 1)}
            >
              ▶
            </button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="blg-arrow blg-star"
              disabled={favoriteId === null}
              aria-pressed={favorite}
              aria-label={favorite ? `Remove ${name} from favorites` : `Favorite ${name}`}
              title={
                favoriteId === null
                  ? "Choose a preset or save your patch first"
                  : favorite
                    ? `Remove ${name} from favorites`
                    : `Favorite ${name} · saved on this device`
              }
              onClick={(e) => {
                e.preventDefault();
                toggleFavorite();
              }}
            >
              <Star className={favorite ? "fill-current" : ""} aria-hidden="true" />
            </Button>
          </span>
        </div>
        <div className="blg-lcd">
          <span className="blg-label">MY PATCH</span>
          <SaveNamedButton
            label="Save patch"
            what="patch"
            defaultName={
              myPatch?.name ?? (presetIdx < 0 && s.names[s.slot] !== "Random" ? name : "")
            }
            onSave={saveMyPatch}
          >
            {myPatch && (
              <Button
                variant="secondary"
                className="min-h-11 w-full"
                onClick={() => {
                  void writeMyPresets(
                    MY_PATCHES,
                    myPatches.filter((p) => p.id !== myPatch.id),
                  );
                  toast.success(`Deleted "${myPatch.name}"`);
                }}
              >
                Delete "{myPatch.name}"
              </Button>
            )}
          </SaveNamedButton>
        </div>
        <label className="blg-lcd">
          <span className="blg-label">ROOT</span>
          <select
            aria-label="Root note"
            value={pat.root}
            disabled={useSong}
            onChange={(e) => setPat({ root: Number(e.target.value) }, true)}
            className="blg-select"
          >
            {NOTE_NAMES.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label className="blg-lcd">
          <span className="blg-label">OCTAVE</span>
          <select
            aria-label="Octave"
            value={s.octave}
            onChange={(e) => set({ octave: Number(e.target.value) })}
            className="blg-select"
          >
            <option value={0}>0 · very low</option>
            <option value={1}>1 · low</option>
            <option value={2}>2 · mid</option>
            <option value={3}>3 · lower melody</option>
            <option value={4}>4 · melody</option>
            <option value={5}>5 · high melody</option>
            <option value={6}>6 · very high</option>
          </select>
        </label>
        <BlgStepper
          label="STEPS"
          value={clampSteps(pat.steps)}
          min={16}
          max={64}
          onChange={(v) => setPat({ steps: v })}
        />
        <label className="blg-lcd">
          <span className="blg-label">RATE</span>
          <select
            aria-label="Rate"
            value={pat.rate}
            onChange={(e) => setPat({ rate: e.target.value as BlgRate }, true)}
            className="blg-select"
          >
            {BLG_RATES.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
        <BlgStepper
          label="SHUFFLE"
          value={pat.shuffle}
          min={50}
          max={75}
          format={(v) => (v <= 50 ? "OFF" : `${v}%`)}
          onChange={(v) => setPat({ shuffle: v }, true)}
        />
        <BlgStepper
          label="SHIFT"
          value={pat.shift}
          min={-32}
          max={32}
          format={(v) => (v > 0 ? `+${v}` : String(v))}
          onChange={(v) => setPat({ shift: v })}
        />
      </div>

      <div className="blg-generator">
        <BlgLanePanel
          lane="on"
          title="ON-BEAT"
          value={pat.on}
          onChange={(on) => setPat({ on })}
          onDice={() => setPat({ on: randomLane("on") })}
        />
        <div className="blg-center">
          <BlgDiamond
            on={pat.on.index}
            off={pat.off.index}
            onAmount={pat.on.amount}
            offAmount={pat.off.amount}
            onChange={(on, off) =>
              setPat({ on: { ...pat.on, index: on }, off: { ...pat.off, index: off } })
            }
          />
          <div className="blg-center-controls">
            <BlgStepper
              label="NOTE RANGE"
              value={Math.round(pat.range * 100)}
              min={-100}
              max={100}
              step={10}
              format={(v) => (v === 0 ? "0" : v > 0 ? `+${v}%` : `${v}%`)}
              onChange={(v) => setPat({ range: v / 100 })}
            />
            <div className="blg-lcd">
              <span className="blg-label">MINORNESS</span>
              <span className="blg-minor" role="radiogroup" aria-label="Minorness">
                {[0, 1, 2, 3, 4].map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={pat.minorness === m}
                    onClick={() => setPat({ minorness: m })}
                    title={
                      [
                        "Off — major intervals kept",
                        "Minor 7ths",
                        "+ minor 3rds",
                        "+ minor 6ths",
                        "+ minor 2nds (darkest)",
                      ][m]
                    }
                    className={`blg-minor-led${pat.minorness >= m && m > 0 ? " is-on" : ""}${pat.minorness === m ? " is-sel" : ""}`}
                  >
                    {m}
                  </button>
                ))}
              </span>
            </div>
          </div>
          <Button size="lg" className="min-h-12 w-full" onClick={randomize}>
            <Dices className="size-4" /> Randomize
          </Button>
        </div>
        <BlgLanePanel
          lane="off"
          title="OFF-BEAT"
          value={pat.off}
          onChange={(off) => setPat({ off })}
          onDice={() => setPat({ off: randomLane("off") })}
        />
      </div>

      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="blg-label">
            {harmony.output === "notes"
              ? "NOTE DISPLAY"
              : harmony.output === "chords"
                ? "SOURCE + CHORD NOTES"
                : "SOURCE + ARP NOTES"}
          </span>
          <span className="text-xs text-muted-foreground">
            {harmony.output === "notes"
              ? "Tap or drag to draw notes, tap a note to remove it. Green = on-beat, blue = off-beat."
              : "Bright cyan shows the actual chord/arp notes; dimmed green/blue notes remain the editable source."}
          </span>
          {pat.edits && <span className="blg-edited">EDITED</span>}
          <span className="ml-auto flex flex-wrap gap-1">
            {pat.edits && (
              <Button
                size="sm"
                variant="secondary"
                className="min-h-10"
                onClick={() => setPat({ edits: null })}
              >
                <RotateCcw className="size-3.5" /> Back to generated
              </Button>
            )}
            <Button
              size="sm"
              variant="secondary"
              className="min-h-10"
              onClick={() => setPat({ edits: line.map(() => null) }, true)}
            >
              <Trash2 className="size-3.5" /> Clear notes
            </Button>
            <Button size="sm" variant="secondary" className="min-h-10" onClick={copyToNext}>
              <Copy className="size-3.5" /> Copy to pattern {((s.slot + 1) % SLOTS) + 1}
            </Button>
          </span>
        </div>
        <BlgNoteDisplay
          line={line}
          root={pat.root}
          onEdit={(edits) => setPat({ edits }, true)}
          onAudition={audition}
          playPos={playPos}
          {...(harmony.output === "notes"
            ? {}
            : {
                output: {
                  kind: harmony.output,
                  label: harmony.output === "chords" ? "Chord tones" : "Arp notes",
                  notes,
                  octave: s.octave,
                  stepsPerCell: rateLen(pat.rate),
                },
              })}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="blg-label">CHORDS</span>
        <button
          type="button"
          className={chip(useSong)}
          disabled={!hasSong}
          onClick={() => set({ follow: true })}
        >
          Follow my chords
        </button>
        <button type="button" className={chip(!useSong)} onClick={() => set({ follow: false })}>
          Progression
        </button>
        {!useSong && (
          <>
            <select
              value={s.minorKey ? "min" : "maj"}
              onChange={(e) => set({ minorKey: e.target.value === "min" })}
              aria-label="Key scale"
              className="min-h-11 rounded-md border border-border bg-surface-2 px-3 text-sm"
            >
              <option value="min">{NOTE_NAMES[pat.root]} minor</option>
              <option value="maj">{NOTE_NAMES[pat.root]} major</option>
            </select>
            <select
              value={s.prog}
              onChange={(e) => set({ prog: e.target.value })}
              aria-label="Progression"
              className="min-h-11 rounded-md border border-border bg-surface-2 px-3 text-sm"
            >
              {PROGRESSIONS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </>
        )}
        {!hasSong && (
          <span className="text-xs text-muted-foreground">No chords in your song yet.</span>
        )}
        <select
          value={s.bars}
          onChange={(e) => set({ bars: Number(e.target.value) })}
          aria-label="Bars"
          className="min-h-11 rounded-md border border-border bg-surface-2 px-3 text-sm"
        >
          {[1, 2, 4, 8, 16].map((b) => (
            <option key={b} value={b}>
              {b}-bar phrase
            </option>
          ))}
        </select>
        <span className="font-mono text-[11px] text-foreground">
          FILLS {fillBars} BAR{fillBars > 1 ? "S" : ""} ·{" "}
          {contentBars ? "AS LONG AS YOUR SONG" : "WHOLE SONG"}
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {rootsPerBar.map((r) => NOTE_NAMES[r]).join(" → ")} · pattern is{" "}
          {Number(loopBars.toFixed(2))} bar{loopBars === 1 ? "" : "s"} long
          {loopBars > s.bars ? " (only the start fits)" : ""}
        </span>
      </div>

      <div className="space-y-2">
        <label className="flex flex-wrap items-center gap-2 text-sm">
          <span className="blg-label">PLAYED BY</span>
          <select
            aria-label="Synth channel that plays the pattern"
            value={destination ? target : "new"}
            onChange={(e) => set({ target: e.target.value })}
            className="min-h-11 rounded-md border border-border bg-surface-2 px-3 text-sm"
          >
            <option value="new">New {melody ? "melody" : "bass"} track</option>
            {synthTracks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} · {t.patch?.name ?? t.instrument}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <span className="blg-label">SYNTH PRESETS</span>
          <SynthSoundPresets
            style={presetStyle}
            patch={drawPatch}
            onSelect={(previewPatch) => set({ previewPatch })}
          />
          {destination && (
            <Button
              variant="secondary"
              className="min-h-11"
              disabled={!s.previewPatch}
              onClick={() => {
                updateTrack(destination.id, { patch: drawPatch, instrument: sound.instrument });
                setS((current) => {
                  const next = { ...current };
                  delete next.previewPatch;
                  return next;
                });
                toast.success(`Voice changed on ${destination.name}`, {
                  description: "Your timeline notes and timing are unchanged.",
                });
              }}
            >
              Apply voice to track
            </Button>
          )}
        </div>
        <div
          className="flex flex-wrap gap-2"
          role="radiogroup"
          aria-label="Synth that plays the pattern"
        >
          {BASS_SYNTHS.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={!destination && synth === m.id}
              onClick={() => {
                set({
                  synth: m.id,
                  sound: melody ? melodySoundFor(m.id) : (bassSoundsFor(m.id)[0] ?? s.sound),
                  previewPatch: generatorSound(
                    m.id,
                    melody ? melodySoundFor(m.id) : (bassSoundsFor(m.id)[0] ?? s.sound),
                    melody,
                  ).patch,
                });
              }}
              className={chip(!destination && synth === m.id)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="blg-label">BASS PRESETS</p>
        <div
          className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6"
          role="radiogroup"
          aria-label="Bass sound"
        >
          {sounds.map((snd) => (
            <div key={snd} className="flex min-w-0 items-center gap-1">
              <Button
                variant="ghost"
                type="button"
                role="radio"
                aria-checked={s.sound === snd}
                onClick={() => {
                  set({
                    sound: snd,
                    synth: "spec4",
                    previewPatch: generatorSound("spec4", snd, false).patch,
                  });
                }}
                className={`min-h-11 min-w-0 flex-1 justify-start whitespace-normal rounded-md border px-2 text-left text-sm ${s.sound === snd ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
              >
                {snd}
              </Button>
              <FavoriteStar scope="synth:spec4" id={snd} name={snd} className="size-9" />
            </div>
          ))}
        </div>
      </div>

      <PatternWaveform
        pattern={settled}
        bpm={settled.bpm}
        label="Pattern waveform"
        closeUp
        color="var(--display-cyan)"
      />
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <span className="blg-label">SEND TO</span>
        <select
          aria-label="Send pattern to"
          value={target}
          onChange={(e) => set({ target: e.target.value })}
          className="min-h-11 rounded-md border border-border bg-surface-2 px-3 text-sm"
        >
          <option value="new">
            New {melody ? "melody" : "bass"} track ({s.sound})
          </option>
          {synthTracks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} — replaces its notes
            </option>
          ))}
        </select>
        <span className="font-mono text-xs text-muted-foreground">
          {notes.length} notes over {s.bars} bar{s.bars > 1 ? "s" : ""}
        </span>
      </label>
      {actions}
    </section>
  );
}

const chip = (on: boolean) =>
  `min-h-11 rounded-md border px-3 text-sm ${on ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`;
