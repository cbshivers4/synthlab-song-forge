import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Dices, Download, FolderOpen, Play, Plus, Square } from "lucide-react";
import { toast } from "sonner";
import { Knob } from "./Knob";
import { SoundLibraryPicker } from "./SoundLibraryPicker";
import { getEngine } from "@/lib/synclab/audio-engine";
import { decodeAudioFile } from "@/lib/synclab/aiff-decode";
import { downloadBlob, encodeWav } from "@/lib/synclab/bounce";
import { peaksOf } from "@/lib/synclab/stems";
import { getPlayStep } from "@/lib/synclab/playhead";
import { stepsPerBar } from "@/lib/synclab/timebase";
import { clipStartVolume, samplePeak } from "@/lib/synclab/tool-levels";
import { subscribeMeterClock } from "@/lib/synclab/meter-clock";
import { useStudioFields } from "@/lib/synclab/store";
import { getDj } from "@/lib/synclab/dj-engine";
import {
  SCRATCH_BARS,
  SCRATCH_STEPS,
  getAutoScratch,
} from "@/lib/synclab/dj-auto-scratch-player";
import {
  SCRATCH_KINDS,
  SCRATCH_MOVES,
  SCRATCH_STYLES,
  type ScratchKind,
} from "@/lib/synclab/dj-auto-scratch";
import "./dj-auto-scratch.css";

const SHORT: Record<ScratchKind, string> = {
  rest: "—",
  play: "PLAY",
  baby: "BABY",
  forward: "FWD",
  backward: "BACK",
  chirp: "CHIRP",
  stab: "STAB",
  transformer: "TRANS",
  tear: "TEAR",
  scribble: "SCRIB",
  flare: "FLARE",
  orbit: "ORBIT",
  crab: "CRAB",
  drag: "DRAG",
  military: "MILIT",
  laser: "LASER",
};

/**
 * Auto Scratch DJ: pick any sample, let the Auto DJ scratch it in time, change any scratch by
 * hand, then add the result to the song as its own audio block.
 */
export function DjAutoScratch() {
  const ax = getAutoScratch();
  useSyncExternalStore(
    (fn) => ax.subscribe(fn),
    () => ax.version,
    () => 0,
  );
  const { tracks, transport, addTrack, addClip, updateTrack } = useStudioFields([
    "tracks",
    "transport",
    "addTrack",
    "addClip",
    "updateTrack",
  ]);
  const [brush, setBrush] = useState<ScratchKind>("baby");
  const gridRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => ax.start(), [ax]);

  // moving marker: written straight to the DOM so the panel never re-renders while it plays
  useEffect(() => {
    if (!ax.playing) {
      gridRef.current?.querySelector("[data-now]")?.removeAttribute("data-now");
      return;
    }
    return subscribeMeterClock(() => {
      const grid = gridRef.current;
      if (!grid) return;
      const now = ax.slotNow();
      const lit = grid.querySelector("[data-now]");
      const next = grid.children[now];
      if (lit === next) return;
      lit?.removeAttribute("data-now");
      next?.setAttribute("data-now", "");
    });
  }, [ax, ax.playing]);

  const r = ax.routine;
  const perBar = 4 * r.slotsPerBeat;
  const ready = !!ax.sample && !ax.loading;
  const songBpm = transport.bpm || 120;
  const dj = getDj();

  const loadFile = async (file: File) => {
    try {
      const ctx = getEngine().init();
      const buf = await decodeAudioFile(ctx, await file.arrayBuffer());
      ax.setSample(file.name.replace(/\.[^.]+$/, ""), buf, 0);
    } catch {
      toast.error("That file couldn't be opened", { description: "Try a WAV, MP3 or AIFF file." });
    }
  };
  const fromDeck = (id: "A" | "B") => {
    if (!ax.useDeck(id))
      toast.message(`Deck ${id} is empty`, { description: "Load a song on it first." });
  };
  const toggle = () => {
    if (ax.playing) ax.stop();
    else if (!ax.play()) toast.message("Choose a sample first");
  };

  const addToSong = async () => {
    const cap = ax.capture();
    if (!cap?.left.length) return;
    const url = URL.createObjectURL(encodeWav(cap));
    await getEngine().ensureBuffer(url);
    const existing = tracks.find((t) => t.id === ax.trackId && t.kind === "audio");
    const id = existing?.id ?? addTrack("audio", "DJ SCRATCH", undefined, { keepPanel: true });
    // A new channel starts with headroom; one that already exists keeps the level you set.
    if (!existing) updateTrack(id, { volume: clipStartVolume(samplePeak(cap.left, cap.right)) });
    ax.trackId = id;
    const duration = cap.left.length / cap.sampleRate;
    // At the playhead; if a scratch block already sits there, after it, so blocks never stack up.
    const stepsOf = (seconds: number) => Math.ceil((seconds * songBpm * 4) / 60);
    let start = Math.max(0, Math.round(getPlayStep()));
    for (const c of [...(existing?.clips ?? [])].sort((x, y) => (x.start ?? 0) - (y.start ?? 0))) {
      const from = c.start ?? 0;
      const to = from + stepsOf(c.length ?? c.duration);
      if (start >= from && start < to) start = to;
    }
    addClip(id, {
      id: `scratch-${Date.now()}`,
      name: `Scratch · ${ax.sample?.name ?? "sample"}`.slice(0, 40),
      url,
      peaks: peaksOf(cap.left),
      duration,
      start,
      offset: 0,
      length: duration,
    });
    toast.success("Scratch added to the song", {
      description: `Its own block on the DJ SCRATCH channel at bar ${Math.floor(start / stepsPerBar()) + 1}. Cut, move or copy it on the timeline like any recording.`,
    });
  };
  const download = () => {
    const cap = ax.capture();
    if (cap?.left.length) downloadBlob(encodeWav(cap), "synclab-scratch.wav");
  };

  return (
    <div className="dj-scratch" role="group" aria-label="Auto Scratch DJ">
      <div className="dj-fx-head">
        <span className="dj-label">AUTO SCRATCH DJ</span>
        <span className="dj-fx-hint">
          Pick a sample, press Auto DJ, then tap any box to change that scratch. It plays over the
          mix and can be added to your song.
        </span>
      </div>

      <div className="dj-scratch-row">
        <span className="dj-scratch-sample" aria-live="polite">
          <b>SAMPLE</b>
          <span>{ax.loading ? "Preparing…" : (ax.sample?.name ?? "None yet")}</span>
        </span>
        <SoundLibraryPicker
          category="Voices"
          label="Sound library"
          className="dj-scratch-btn"
          onPick={(s) => ax.useLibrarySound(s.id, s.name)}
        />
        <button type="button" className="dj-scratch-btn" onClick={() => fromDeck("A")}>
          From Deck A
        </button>
        <button type="button" className="dj-scratch-btn" onClick={() => fromDeck("B")}>
          From Deck B
        </button>
        <button type="button" className="dj-scratch-btn" onClick={() => fileRef.current?.click()}>
          <FolderOpen className="size-4" aria-hidden="true" /> My file
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="audio/*,.wav,.mp3,.aif,.aiff,.m4a,.flac,.ogg"
          hidden
          aria-label="Choose a sample file to scratch"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void loadFile(f);
          }}
        />
      </div>

      <div className="dj-scratch-row">
        <button
          type="button"
          className="dj-scratch-btn is-go"
          disabled={!ready}
          aria-pressed={ax.playing}
          onClick={toggle}
        >
          {ax.playing ? (
            <Square className="size-4" aria-hidden="true" />
          ) : (
            <Play className="size-4" aria-hidden="true" />
          )}
          {ax.playing ? "Stop" : "Play"}
        </button>
        <button type="button" className="dj-scratch-btn is-auto" onClick={() => ax.auto()}>
          <Dices className="size-4" aria-hidden="true" /> Auto DJ
        </button>
        <div className="dj-fx-row" role="radiogroup" aria-label="Auto DJ style">
          {SCRATCH_STYLES.map((s) => (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={ax.style === s.id}
              className="dj-fx-btn"
              onClick={() => ax.auto(s.id)}
            >
              {s.name}
            </button>
          ))}
        </div>
        <div className="dj-fx-row" role="radiogroup" aria-label="Length in bars">
          <span className="dj-label">BARS</span>
          {SCRATCH_BARS.map((b) => (
            <button
              key={b}
              type="button"
              role="radio"
              aria-checked={ax.bars === b}
              className="dj-fx-btn is-beat"
              onClick={() => ax.setBars(b)}
            >
              {b}
            </button>
          ))}
        </div>
        <div className="dj-fx-row" role="radiogroup" aria-label="One scratch every">
          <span className="dj-label">EVERY</span>
          {SCRATCH_STEPS.map((s) => (
            <button
              key={s.value}
              type="button"
              role="radio"
              aria-checked={r.slotsPerBeat === s.value}
              className="dj-fx-btn"
              onClick={() => ax.setStep(s.value)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="dj-scratch-row">
        <Knob
          label="TEMPO"
          ariaLabel="Scratch tempo"
          value={r.bpm}
          min={40}
          max={220}
          step={1}
          defaultValue={songBpm}
          size={56}
          onChange={(v) => ax.set({ bpm: v })}
          format={(v) => `${Math.round(v)} BPM`}
        />
        <Knob
          label="HAND SPEED"
          ariaLabel="Scratch hand speed"
          value={r.speed}
          min={0.25}
          max={3}
          defaultValue={1}
          size={56}
          onChange={(v) => ax.set({ speed: v })}
          format={(v) => `${v.toFixed(2)}×`}
        />
        <Knob
          label="SAMPLE START"
          ariaLabel="Where the record is cued in the sample"
          value={r.start}
          min={0}
          max={Math.max(0.05, ax.maxStart)}
          defaultValue={0}
          size={56}
          onChange={(v) => ax.set({ start: v })}
          format={(v) => `${v.toFixed(2)} s`}
        />
        <div className="dj-fx-row" role="group" aria-label="Match tempo">
          <span className="dj-label">MATCH</span>
          <button
            type="button"
            className="dj-fx-btn"
            onClick={() => ax.set({ bpm: Math.round(songBpm) })}
          >
            Song {Math.round(songBpm)}
          </button>
          {(["A", "B"] as const).map((id) => {
            const bpm = (id === "A" ? dj.A : dj.B).effectiveBpm;
            return (
              <button
                key={id}
                type="button"
                className="dj-fx-btn"
                disabled={!(bpm > 0)}
                onClick={() => ax.set({ bpm: Math.round(bpm) })}
              >
                Deck {id}
                {bpm > 0 ? ` ${Math.round(bpm)}` : ""}
              </button>
            );
          })}
        </div>
      </div>

      <div className="dj-scratch-palette" role="radiogroup" aria-label="Scratch to put in a box">
        {SCRATCH_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={brush === k}
            aria-label={`${SCRATCH_MOVES[k].name}: ${SCRATCH_MOVES[k].hint}`}
            className="dj-scratch-kind"
            data-kind={k}
            onClick={() => setBrush(k)}
          >
            {SCRATCH_MOVES[k].name}
          </button>
        ))}
        <button type="button" className="dj-scratch-btn" onClick={() => ax.fill(brush)}>
          Fill all with {SCRATCH_MOVES[brush].name}
        </button>
      </div>
      <p className="dj-scratch-hint">
        <b>{SCRATCH_MOVES[brush].name}:</b> {SCRATCH_MOVES[brush].hint} Tap a box below to put it
        there.
      </p>

      <div
        ref={gridRef}
        className="dj-scratch-grid"
        style={{ gridTemplateColumns: `repeat(${perBar}, minmax(0, 1fr))` }}
      >
        {r.slots.map((k, i) => (
          <button
            key={i}
            type="button"
            className="dj-scratch-slot"
            data-kind={k}
            data-beat={i % r.slotsPerBeat === 0 ? "" : undefined}
            aria-label={`Bar ${Math.floor(i / perBar) + 1}, box ${(i % perBar) + 1}: ${SCRATCH_MOVES[k].name}. Tap to change to ${SCRATCH_MOVES[brush].name}`}
            onClick={() => ax.setSlot(i, brush)}
          >
            {SHORT[k]}
          </button>
        ))}
      </div>

      <div className="dj-scratch-row">
        <button
          type="button"
          className="dj-scratch-btn is-add"
          disabled={!ready}
          onClick={() => void addToSong()}
        >
          <Plus className="size-4" aria-hidden="true" /> Add to my song
        </button>
        <button type="button" className="dj-scratch-btn" disabled={!ready} onClick={download}>
          <Download className="size-4" aria-hidden="true" /> Save as WAV
        </button>
        <span className="dj-fx-hint">
          {ax.seconds.toFixed(1)} s · lands at the playhead as its own block, so you can add as
          many as you like.
        </span>
      </div>
    </div>
  );
}
