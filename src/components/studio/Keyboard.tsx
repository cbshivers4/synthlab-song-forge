import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { controlWheelAllowed } from "@/lib/synclab/smooth-control";
import { Keyboard as ComputerKeyboard, Lock, Minus, Music2, Plus, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { useStudio } from "@/lib/synclab/store";
import { keysSnapshot, subscribeKeys } from "@/lib/synclab/active-keys";
import type { Track } from "@/lib/synclab/types";
import {
  QWERTY_MAP,
  qwertyEnabled,
  qwertyOctave,
  setQwertyEnabled,
  setQwertyOctave,
} from "@/lib/synclab/qwerty";

import { SkinControls, skinBackground, useImageDrop } from "./SkinControls";
import { useSkin, type SkinKey } from "@/lib/synclab/skins";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Palette, SlidersHorizontal } from "lucide-react";

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
/** Black keys carry both names, flat above sharp, like a printed piano-key chart. */
const FLAT_NAMES: Record<number, string> = { 1: "D♭", 3: "E♭", 6: "G♭", 8: "A♭", 10: "B♭" };
const BLACK = new Set([1, 3, 6, 8, 10]);
const SCALES: Record<string, number[]> = {
  Major: [0, 2, 4, 5, 7, 9, 11],
  Minor: [0, 2, 3, 5, 7, 8, 10],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Phrygian: [0, 1, 3, 5, 7, 8, 10],
  Mixolydian: [0, 2, 4, 5, 7, 9, 10],
  "Minor Pent": [0, 3, 5, 7, 10],
  Blues: [0, 3, 5, 6, 7, 10],
  Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};
const EMPTY: number[] = [];
const CHORDS = [
  { name: "MAJ", intervals: [0, 4, 7] },
  { name: "MIN", intervals: [0, 3, 7] },
  { name: "7", intervals: [0, 4, 7, 10] },
  { name: "MAJ7", intervals: [0, 4, 7, 11] },
  { name: "MIN7", intervals: [0, 3, 7, 10] },
  { name: "SUS2", intervals: [0, 2, 7] },
  { name: "SUS4", intervals: [0, 5, 7] },
  { name: "DIM", intervals: [0, 3, 6] },
] as const;

export function Keyboard({
  track,
  onPlay,
  onRelease,
  disabled = false,
  skinKey = "keyboard",
  mappedPads,
  compact = false,
}: {
  track?: Track;
  onPlay?: (midi: number, velocity: number) => void;
  /** The key came up again (screen key or typing key); Gate sampler sounds stop here. */
  onRelease?: (midi: number) => void;
  disabled?: boolean;
  skinKey?: SkinKey;
  mappedPads?: { count: number; active: number | null; keys: string };
  /** One control row with the rest under Options, and keys that fill the given height (synth no-scroll layout). */
  compact?: boolean;
} = {}) {
  const skin = useSkin(skinKey);
  const imageDrop = useImageDrop(skinKey);
  const keyboardStyle = {
    ...skinBackground(skin),
    ...(skin.naturalKeyColor ? { "--keyboard-natural": skin.naturalKeyColor } : {}),
    ...(skin.sharpKeyColor ? { "--keyboard-sharp": skin.sharpKeyColor } : {}),
    ...(skin.activeKeyColor ? { "--keyboard-active": skin.activeKeyColor } : {}),
  } as CSSProperties;
  const { selected: studioSelected, previewNote, releaseNote } = useStudio();
  const selected = track ?? studioSelected;
  const [octave, setOctave] = useState(4); // C4 base
  const [velocity, setVelocity] = useState(0.9);
  const [held, setHeld] = useState<number[]>([]);
  const [locked, setLocked] = useState(false);
  const [root, setRoot] = useState(0);
  const [scaleName, setScaleName] = useState("Minor");
  const [scaleLock, setScaleLock] = useState(false);
  const [typing, setTyping] = useState(false);
  const [typingOctave, setTypingOctave] = useState(4);
  useEffect(() => {
    const sync = () => {
      setTyping(qwertyEnabled());
      setTypingOctave(qwertyOctave());
    };
    sync();
    window.addEventListener("synclab:qwerty", sync);
    return () => window.removeEventListener("synclab:qwerty", sync);
  }, []);
  // Notes sounding from any source (MIDI controller, typing keys, screen taps).
  const external = useSyncExternalStore(subscribeKeys, keysSnapshot, () => EMPTY);
  const litKeys = new Set([...held, ...external]);

  // Follow the player: when a note lands outside the visible two octaves,
  // slide the keyboard so it is in view (bass ←→ treble), unless range-locked.
  useEffect(() => {
    if (locked || external.length === 0) return;
    const lo = Math.min(...external);
    const hi = Math.max(...external);
    setOctave((o) => {
      const base = (o + 1) * 12;
      if (lo >= base && hi <= base + 23) return o;
      const center = Math.floor((lo + hi) / 2 / 12) - 1;
      return Math.min(7, Math.max(1, center));
    });
  }, [external, locked]);

  const slideTo = (o: number) => {
    if (locked) return;
    setOctave(Math.min(7, Math.max(1, o)));
  };

  const base = (octave + 1) * 12; // C of the chosen octave in MIDI
  const visibleWhite = 14; // two octaves of white keys in view
  const LOW = 24; // C1 — the full strip spans C1..B8 and slides under the window
  const whiteCount = 56;
  const whiteKeys: number[] = [];
  const blackKeys: { midi: number; pos: number }[] = [];
  for (let s = 0; s < 96; s++) {
    if (BLACK.has(s % 12)) blackKeys.push({ midi: LOW + s, pos: whiteKeys.length });
    else whiteKeys.push(LOW + s);
  }
  const shiftPct = (((octave - 1) * 7) / whiteCount) * 100;

  const scale = SCALES[scaleName] ?? SCALES["Minor"] ?? [];
  const inScale = (midi: number) => scale.includes((((midi - root) % 12) + 12) % 12);
  const fitToScale = (midi: number) => {
    if (!scaleLock || inScale(midi)) return midi;
    for (let distance = 1; distance < 12; distance++) {
      if (inScale(midi - distance)) return midi - distance;
      if (inScale(midi + distance)) return midi + distance;
    }
    return midi;
  };

  /** Keys held down right now (screen key → note it played), so letting go stops the same note. */
  const pressed = useRef(new Map<string, number>());
  const playNotes = (notes: number[], holdKey?: string) => {
    if (disabled || (!onPlay && !selected)) return;
    const fitted = [...new Set(notes.map(fitToScale))];
    setHeld((current) => (holdKey ? [...new Set([...current, ...fitted])] : fitted));
    const first = fitted[0];
    if (holdKey && first !== undefined) {
      if (pressed.current.has(holdKey)) release(holdKey);
      pressed.current.set(holdKey, first);
    }
    fitted.forEach((midi) => {
      if (onPlay) onPlay(midi, velocity);
      else if (selected) previewNote(selected.id, midi, undefined, true, undefined, !!holdKey);
    });
    if (!holdKey) window.setTimeout(() => setHeld([]), 240);
  };
  /** Letting go of a held key: Gate sampler sounds stop (other sounds carry on as before). */
  const release = (holdKey: string) => {
    const midi = pressed.current.get(holdKey);
    if (midi === undefined) return;
    pressed.current.delete(holdKey);
    setHeld((current) => current.filter((note) => note !== midi));
    if (onRelease) onRelease(midi);
    else if (selected && !onPlay) releaseNote(selected.id, midi);
  };

  const play = (midi: number, holdKey?: string) => playNotes([midi], holdKey);
  const playChord = (intervals: readonly number[]) =>
    playNotes(intervals.map((interval) => base + root + interval));

  // Embedded keyboards claim typing once; never add a second global note path.
  useEffect(() => {
    if (mappedPads || (!track && !onPlay)) return;
    const down = (event: KeyboardEvent) => {
      const el = event.target as HTMLElement | null;
      if (
        disabled ||
        !qwertyEnabled() ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        el?.isContentEditable ||
        (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
      )
        return;
      const key = event.key.toLowerCase();
      const offset = QWERTY_MAP[key];
      if (offset === undefined && key !== "z" && key !== "x") return;
      event.preventDefault();
      if (event.repeat) return;
      if (key === "z" || key === "x") {
        const next = qwertyOctave() + (key === "z" ? -1 : 1);
        setQwertyOctave(next);
        slideTo(next);
      } else if (offset !== undefined) play((qwertyOctave() + 1) * 12 + offset, `key:${key}`);
    };
    const up = (event: KeyboardEvent) => release(`key:${event.key.toLowerCase()}`);
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
    };
  });

  const label = (midi: number) => `${NOTE_NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;

  if (mappedPads) {
    const notes = Array.from({ length: 16 }, (_, i) => 60 + i);
    const naturals = notes.filter((note) => !BLACK.has(note % 12));
    return (
      <div
        className="instrument-keyboard space-y-2 rounded-md border border-border bg-surface p-3"
        aria-label="Video chop keyboard"
        data-keyboard-skin={skinKey}
        style={keyboardStyle}
        {...imageDrop}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-mono text-muted-foreground">CHOP KEYS · C4–D♯5</span>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" aria-label="Video keyboard appearance">
                <Palette className="size-4" />
                Keyboard colors & wallpaper
              </Button>
            </PopoverTrigger>
            <PopoverContent className="max-h-[80dvh] w-[min(92vw,480px)] overflow-y-auto">
              <SkinControls skinKey={skinKey} keyboard image colorLabel="Keyboard surround" />
            </PopoverContent>
          </Popover>
        </div>
        <div className="overflow-x-auto">
          <div
            className="keyboard-keybed relative h-48 min-w-[360px] shrink-0 select-none overflow-hidden rounded-[3px] border border-border bg-background"
            data-keyboard-keys
          >
            <div className="flex h-full gap-px bg-border">
              {naturals.map((note) => {
                const index = note - 60;
                return (
                  <Button
                    key={note}
                    variant="ghost"
                    disabled={disabled || index >= mappedPads.count}
                    onPointerDown={() => {
                      pressed.current.set(`pad:${note}`, note);
                      onPlay?.(note, 1);
                    }}
                    onPointerUp={() => release(`pad:${note}`)}
                    onPointerLeave={() => release(`pad:${note}`)}
                    onPointerCancel={() => release(`pad:${note}`)}
                    onClick={(e) => {
                      // Enter/Space on a focused key plays it once (pointer presses play on press).
                      if (e.detail === 0) onPlay?.(note, 1);
                    }}
                    aria-label={`${label(note)} · Video chop ${index + 1}`}
                    aria-pressed={mappedPads.active === index}
                    data-active={mappedPads.active === index}
                    className="keyboard-key keyboard-natural relative h-full min-w-0 flex-1 rounded-b-[3px] p-0 transition-colors"
                  >
                    <span className="keyboard-natural-letter keyboard-key-label absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-mono">
                      {index + 1} · {mappedPads.keys[index]?.toUpperCase()}
                    </span>
                    <span
                      aria-hidden
                      className="keyboard-note-name keyboard-natural-name keyboard-key-label absolute left-1/2 -translate-x-1/2 whitespace-nowrap leading-none"
                    >
                      {NOTE_NAMES[note % 12]}
                    </span>
                  </Button>
                );
              })}
            </div>
            {notes
              .filter((note) => BLACK.has(note % 12))
              .map((note) => {
                const index = note - 60;
                const pos = naturals.filter((natural) => natural < note).length;
                return (
                  <Button
                    key={note}
                    variant="ghost"
                    disabled={disabled || index >= mappedPads.count}
                    onPointerDown={() => {
                      pressed.current.set(`pad:${note}`, note);
                      onPlay?.(note, 1);
                    }}
                    onPointerUp={() => release(`pad:${note}`)}
                    onPointerLeave={() => release(`pad:${note}`)}
                    onPointerCancel={() => release(`pad:${note}`)}
                    onClick={(e) => {
                      // Enter/Space on a focused key plays it once (pointer presses play on press).
                      if (e.detail === 0) onPlay?.(note, 1);
                    }}
                    aria-label={`${label(note)} · Video chop ${index + 1}`}
                    aria-pressed={mappedPads.active === index}
                    data-active={mappedPads.active === index}
                    className="keyboard-key keyboard-sharp absolute top-0 z-10 h-[58%] min-w-0 rounded-b-[3px] p-0 transition-colors"
                    style={{
                      left: `${((pos - 0.33) / naturals.length) * 100}%`,
                      width: `${(0.66 / naturals.length) * 100}%`,
                    }}
                  >
                    <span className="keyboard-sharp-letter keyboard-key-label absolute left-1/2 -translate-x-1/2 whitespace-nowrap font-mono">
                      {index + 1} · {mappedPads.keys[index]?.toUpperCase()}
                    </span>
                    <span
                      aria-hidden
                      className="keyboard-note-name keyboard-sharp-name keyboard-key-label absolute left-1/2 flex -translate-x-1/2 flex-col items-center whitespace-nowrap leading-none"
                    >
                      <span>{FLAT_NAMES[note % 12]}</span>
                      <span>{NOTE_NAMES[note % 12]?.replace("#", "♯")}</span>
                    </span>
                  </Button>
                );
              })}
          </div>
        </div>
      </div>
    );
  }

  if (!onPlay && (!selected || !selected.patch))
    return (
      <p className="text-sm text-muted-foreground">
        Select an instrument, MIDI or sampler track, then play the keys.
      </p>
    );

  const extras = (
    <>
      {/* fast range slide: bass ←→ treble */}
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => slideTo(1)}
          disabled={locked}
          className="h-6 px-2 font-mono text-[10px] tracking-wider"
        >
          BASS
        </Button>
        <Slider
          className="flex-1 py-2 [&>span]:h-2.5 [&_[role=slider]]:size-7 [&_[role=slider]]:border-2"
          value={[octave]}
          min={1}
          max={7}
          step={1}
          disabled={locked}
          aria-label="Slide keyboard range"
          onValueChange={([v = 4]) => slideTo(v)}
        />
        <Button
          size="sm"
          variant="outline"
          onClick={() => slideTo(4)}
          disabled={locked}
          className="h-6 px-2 font-mono text-[10px] tracking-wider"
        >
          MID
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => slideTo(7)}
          disabled={locked}
          className="h-6 px-2 font-mono text-[10px] tracking-wider"
        >
          TREBLE
        </Button>
      </div>

      <div className="overflow-x-auto rounded-[3px] border border-border bg-surface/60 p-1.5">
        <div className="flex min-w-max items-center gap-1.5">
          <Music2 className="size-3.5 text-primary" />
          <span className="label-xs px-1">SCALE</span>
          <Select value={String(root)} onValueChange={(value) => setRoot(Number(value))}>
            <SelectTrigger className="h-7 w-16 text-[10px]" aria-label="Scale root">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {NOTE_NAMES.map((note, index) => (
                <SelectItem key={note} value={String(index)}>
                  {note}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={scaleName} onValueChange={setScaleName}>
            <SelectTrigger className="h-7 w-28 text-[10px]" aria-label="Scale type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.keys(SCALES).map((name) => (
                <SelectItem key={name} value={name}>
                  {name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            size="sm"
            variant={scaleLock ? "default" : "outline"}
            className="h-7 px-2 font-mono text-[10px] tracking-wider"
            aria-pressed={scaleLock}
            onClick={() => setScaleLock((value) => !value)}
          >
            SCALE LOCK
          </Button>
          <span className="mx-1 hidden h-5 w-px bg-border sm:block" />
          <span className="label-xs px-1">CHORDS</span>
          {CHORDS.map((chord) => (
            <Button
              key={chord.name}
              size="sm"
              variant="ghost"
              className="h-7 px-2 font-mono text-[10px] tracking-wider"
              onClick={() => playChord(chord.intervals)}
            >
              {NOTE_NAMES[root]} {chord.name}
            </Button>
          ))}
        </div>
      </div>
    </>
  );

  return (
    <div
      className={
        compact
          ? "instrument-keyboard flex h-full min-h-0 flex-col gap-1.5 rounded-md border border-border bg-surface p-1.5"
          : "instrument-keyboard space-y-2 rounded-md border border-border bg-surface p-3"
      }
      data-keyboard-skin={skinKey}
      style={keyboardStyle}
      {...imageDrop}
    >
      {compact ? (
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <div
            className={
              compact
                ? "flex min-w-0 shrink-0 flex-nowrap items-center gap-1.5"
                : "flex flex-wrap items-center gap-2"
            }
          >
            {compact ? (
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 gap-1 px-2 text-[11px]"
                    aria-label="Keyboard options"
                  >
                    <SlidersHorizontal className="size-3.5" /> Options
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="max-h-[80dvh] w-[min(92vw,560px)] space-y-3 overflow-y-auto">
                  {extras}
                  <SkinControls skinKey={skinKey} keyboard image colorLabel="Keyboard surround" />
                </PopoverContent>
              </Popover>
            ) : (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" aria-label="Keyboard appearance">
                    <Palette className="size-4" /> Keyboard colors & wallpaper
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="max-h-[80dvh] w-[min(92vw,480px)] overflow-y-auto">
                  <SkinControls skinKey={skinKey} keyboard image colorLabel="Keyboard surround" />
                </PopoverContent>
              </Popover>
            )}
            <Button
              size="sm"
              variant={typing ? "secondary" : "outline"}
              aria-pressed={typing}
              disabled={disabled}
              title="A W S E D F T G Y H U J K O L play notes; Z / X change octave"
              onClick={() => {
                setQwertyEnabled(!typing);
                if (!typing) setQwertyOctave(octave);
              }}
            >
              <ComputerKeyboard className="size-4" />
              {compact
                ? `Typing ${typing ? "ON" : "OFF"}`
                : `Computer keys ${typing ? "ON" : "OFF"}`}
            </Button>
            {typing && !compact && (
              <span className="font-mono text-xs text-muted-foreground">
                C{typingOctave} · Z / X
              </span>
            )}
          </div>
          <div
            className={
              compact
                ? "flex min-w-0 flex-1 items-center gap-2"
                : "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:gap-3"
            }
          >
            <span className={compact ? "label-xs hidden truncate xl:inline" : "label-xs"}>
              {onPlay
                ? "Selected sample"
                : `Playing ${selected?.name} · ${selected?.instrument ?? "SYNTH"}`}
            </span>
            <div className="flex shrink-0 items-center gap-1 sm:ml-auto">
              <span className={compact ? "label-xs mr-1 hidden 2xl:inline" : "label-xs mr-1"}>
                OCTAVE
              </span>
              <Button
                size="icon"
                variant="ghost"
                className="size-6"
                aria-label="Octave down"
                disabled={octave <= 1 || locked}
                onClick={() => slideTo(octave - 1)}
              >
                <Minus className="size-3" />
              </Button>
              <span className="w-8 text-center font-mono text-xs text-primary">C{octave}</span>
              <Button
                size="icon"
                variant="ghost"
                className="size-6"
                aria-label="Octave up"
                disabled={octave >= 7 || locked}
                onClick={() => slideTo(octave + 1)}
              >
                <Plus className="size-3" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-pressed={locked}
                aria-label={locked ? "Unlock keyboard range" : "Lock keyboard range"}
                onClick={() => setLocked((l) => !l)}
                className={`h-6 gap-1 px-2 font-mono text-[10px] tracking-wider ${
                  locked
                    ? "bg-primary/15 text-primary shadow-[inset_0_0_0_1px_var(--primary)]"
                    : "text-muted-foreground"
                }`}
              >
                {locked ? <Lock className="size-3" /> : <Unlock className="size-3" />}
                {locked ? "LOCKED" : "LOCK"}
              </Button>
            </div>
            <div
              className={
                compact
                  ? "flex w-24 min-w-16 shrink items-center gap-2"
                  : "col-span-2 flex w-full items-center gap-2 sm:col-auto sm:w-32"
              }
            >
              <span className="label-xs">VEL</span>
              <Slider
                value={[velocity]}
                min={0.1}
                max={1}
                step={0.01}
                onValueChange={([v = 0.9]) => setVelocity(v)}
              />
            </div>
          </div>
        </div>
      ) : (
        <>
          <div
            className={
              compact
                ? "flex min-w-0 shrink-0 flex-nowrap items-center gap-1.5"
                : "flex flex-wrap items-center gap-2"
            }
          >
            {compact ? (
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 gap-1 px-2 text-[11px]"
                    aria-label="Keyboard options"
                  >
                    <SlidersHorizontal className="size-3.5" /> Options
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="max-h-[80dvh] w-[min(92vw,560px)] space-y-3 overflow-y-auto">
                  {extras}
                  <SkinControls skinKey={skinKey} keyboard image colorLabel="Keyboard surround" />
                </PopoverContent>
              </Popover>
            ) : (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" aria-label="Keyboard appearance">
                    <Palette className="size-4" /> Keyboard colors & wallpaper
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="max-h-[80dvh] w-[min(92vw,480px)] overflow-y-auto">
                  <SkinControls skinKey={skinKey} keyboard image colorLabel="Keyboard surround" />
                </PopoverContent>
              </Popover>
            )}
            <Button
              size="sm"
              variant={typing ? "secondary" : "outline"}
              aria-pressed={typing}
              disabled={disabled}
              title="A W S E D F T G Y H U J K O L play notes; Z / X change octave"
              onClick={() => {
                setQwertyEnabled(!typing);
                if (!typing) setQwertyOctave(octave);
              }}
            >
              <ComputerKeyboard className="size-4" />
              {compact
                ? `Typing ${typing ? "ON" : "OFF"}`
                : `Computer keys ${typing ? "ON" : "OFF"}`}
            </Button>
            {typing && !compact && (
              <span className="font-mono text-xs text-muted-foreground">
                C{typingOctave} · Z / X
              </span>
            )}
          </div>
          <div
            className={
              compact
                ? "flex min-w-0 flex-1 items-center gap-2"
                : "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:flex sm:gap-3"
            }
          >
            <span className={compact ? "label-xs hidden truncate xl:inline" : "label-xs"}>
              {onPlay
                ? "Selected sample"
                : `Playing ${selected?.name} · ${selected?.instrument ?? "SYNTH"}`}
            </span>
            <div className="flex shrink-0 items-center gap-1 sm:ml-auto">
              <span className={compact ? "label-xs mr-1 hidden 2xl:inline" : "label-xs mr-1"}>
                OCTAVE
              </span>
              <Button
                size="icon"
                variant="ghost"
                className="size-6"
                aria-label="Octave down"
                disabled={octave <= 1 || locked}
                onClick={() => slideTo(octave - 1)}
              >
                <Minus className="size-3" />
              </Button>
              <span className="w-8 text-center font-mono text-xs text-primary">C{octave}</span>
              <Button
                size="icon"
                variant="ghost"
                className="size-6"
                aria-label="Octave up"
                disabled={octave >= 7 || locked}
                onClick={() => slideTo(octave + 1)}
              >
                <Plus className="size-3" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                aria-pressed={locked}
                aria-label={locked ? "Unlock keyboard range" : "Lock keyboard range"}
                onClick={() => setLocked((l) => !l)}
                className={`h-6 gap-1 px-2 font-mono text-[10px] tracking-wider ${
                  locked
                    ? "bg-primary/15 text-primary shadow-[inset_0_0_0_1px_var(--primary)]"
                    : "text-muted-foreground"
                }`}
              >
                {locked ? <Lock className="size-3" /> : <Unlock className="size-3" />}
                {locked ? "LOCKED" : "LOCK"}
              </Button>
            </div>
            <div
              className={
                compact
                  ? "flex w-24 min-w-16 shrink items-center gap-2"
                  : "col-span-2 flex w-full items-center gap-2 sm:col-auto sm:w-32"
              }
            >
              <span className="label-xs">VEL</span>
              <Slider
                value={[velocity]}
                min={0.1}
                max={1}
                step={0.01}
                onValueChange={([v = 0.9]) => setVelocity(v)}
              />
            </div>
          </div>

          {extras}
        </>
      )}

      <div
        data-wheel-control=""
        onWheel={(e) => {
          // Scrolling a panel past the keys must not shift the octave.
          if (controlWheelAllowed()) slideTo(octave + (e.deltaY > 0 ? -1 : 1));
        }}
        className={`keyboard-keybed relative ${compact ? "min-h-48 flex-1" : "h-48"} w-full min-w-0 shrink-0 select-none overflow-hidden rounded-[3px] border border-border bg-background`}
        style={{ touchAction: "none" }}
        data-keyboard-keys
      >
        <div
          className="absolute inset-y-0 left-0 transition-transform duration-300 ease-out"
          style={{
            width: `${(whiteCount / visibleWhite) * 100}%`,
            transform: `translateX(-${shiftPct}%)`,
          }}
        >
          {/* white keys */}
          <div className="flex h-full gap-px bg-border">
            {whiteKeys.map((midi) => (
              <Button
                key={midi}
                disabled={disabled}
                onPointerDown={() => play(midi, `pad:${midi}`)}
                onPointerUp={() => release(`pad:${midi}`)}
                onPointerLeave={() => release(`pad:${midi}`)}
                onPointerCancel={() => release(`pad:${midi}`)}
                variant="ghost"
                data-in-scale={inScale(midi)}
                data-active={litKeys.has(midi)}
                className="keyboard-key keyboard-natural relative h-full min-w-0 flex-1 rounded-b-[3px] p-0 transition-colors"
                aria-label={label(midi)}
              >
                {typing &&
                  Object.entries(QWERTY_MAP).map(([key, offset]) =>
                    (typingOctave + 1) * 12 + offset === midi ? (
                      <span
                        key={key}
                        className="keyboard-natural-letter absolute left-1/2 -translate-x-1/2 font-mono keyboard-key-label"
                      >
                        {key.toUpperCase()}
                      </span>
                    ) : null,
                  )}
                <span
                  aria-hidden
                  className="keyboard-note-name keyboard-natural-name absolute left-1/2 -translate-x-1/2 whitespace-nowrap leading-none keyboard-key-label"
                >
                  {NOTE_NAMES[midi % 12]}
                </span>
              </Button>
            ))}
          </div>
          {/* black keys */}
          {blackKeys.map(({ midi, pos }) => (
            <Button
              key={midi}
              disabled={disabled}
              onPointerDown={() => play(midi, `pad:${midi}`)}
              onPointerUp={() => release(`pad:${midi}`)}
              onPointerLeave={() => release(`pad:${midi}`)}
              onPointerCancel={() => release(`pad:${midi}`)}
              variant="ghost"
              data-in-scale={inScale(midi)}
              data-active={litKeys.has(midi)}
              className="keyboard-key keyboard-sharp absolute top-0 z-10 h-[58%] min-w-0 rounded-b-[3px] p-0 transition-colors"
              // Centred on the line between the two white keys it sits between (C♯ over C|D), like a real piano.
              style={{
                left: `${((pos - 0.33) / whiteCount) * 100}%`,
                width: `${(100 / whiteCount) * 0.66}%`,
              }}
              aria-label={label(midi)}
            >
              {typing &&
                Object.entries(QWERTY_MAP).map(([key, offset]) =>
                  (typingOctave + 1) * 12 + offset === midi ? (
                    <span
                      key={key}
                      className="keyboard-sharp-letter absolute left-1/2 -translate-x-1/2 font-mono keyboard-key-label"
                    >
                      {key.toUpperCase()}
                    </span>
                  ) : null,
                )}
              <span
                aria-hidden
                className="keyboard-note-name keyboard-sharp-name absolute left-1/2 flex -translate-x-1/2 flex-col items-center whitespace-nowrap leading-none keyboard-key-label"
              >
                <span>{FLAT_NAMES[midi % 12]}</span>
                <span>{NOTE_NAMES[midi % 12]?.replace("#", "♯")}</span>
              </span>
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
}
