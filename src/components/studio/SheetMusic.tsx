import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Printer } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useApp } from "@/lib/synclab/app-state";
import { useStudioFields } from "@/lib/synclab/store";
import { downloadBlob } from "@/lib/synclab/bounce";
import { collectSongNotes } from "@/lib/synclab/midi-export";
import { braceForStall } from "@/lib/synclab/smooth-control";
import { getBeatsPerBar, songSteps, stepSeconds, stepsPerBar } from "@/lib/synclab/timebase";
import {
  drumMarks,
  durationCode,
  pitchKey,
  songParts,
  toMusicXml,
  type ScorePart,
} from "@/lib/synclab/sheet-music";

export const SHEET_MUSIC_EVENT = "synclab:sheet-music";
export const openSheetMusic = () => window.dispatchEvent(new CustomEvent(SHEET_MUSIC_EVENT));

type Engraver = typeof import("vexflow/bravura");
let engraver: Promise<Engraver> | null = null;
const loadEngraver = () => (engraver ??= import("vexflow/bravura"));

const LINE_HEIGHT = 124;

/** Engraves one instrument's part into `el` as an SVG, wrapped to `width`. */
function drawPart(V: Engraver, el: HTMLDivElement, part: ScorePart, width: number, beats: number) {
  el.replaceChildren();
  const perLine = width < 520 ? 2 : width < 900 ? 3 : 4;
  const lines = Math.ceil(part.measures.length / perLine);
  const renderer = new V.Renderer(el, V.Renderer.Backends.SVG);
  renderer.resize(width, lines * LINE_HEIGHT + 24);
  const ctx = renderer.getContext();
  const restKey = part.clef === "bass" ? "d/3" : "b/4";
  let pending: { note: InstanceType<Engraver["StaveNote"]>; line: number } | null = null;

  part.measures.forEach((measure, m) => {
    const line = Math.floor(m / perLine);
    const col = m % perLine;
    const lead = line === 0 ? 78 : 46;
    const each = (width - 16 - lead) / perLine;
    const x = 8 + (col === 0 ? 0 : lead + col * each);
    const w = col === 0 ? each + lead : each;
    const stave = new V.Stave(x, 16 + line * LINE_HEIGHT, w);
    if (col === 0) {
      stave.addClef(part.clef);
      stave.setMeasure(m + 1);
    }
    if (m === 0) stave.addTimeSignature(`${beats}/4`);
    stave.setContext(ctx).draw();

    const notes = measure.map((n) => {
      if (n.pitches.length === 0)
        return new V.StaveNote({
          keys: [restKey],
          duration: n.wholeBar ? "wr" : `${durationCode(n.steps)}r`,
          clef: part.clef,
          ...(n.wholeBar ? { align_center: true } : {}),
        });
      const code = durationCode(n.steps);
      const keys = part.drums
        ? drumMarks(n.pitches).map((d) => `${d.letter}/${d.octave}${d.cross ? "/x2" : ""}`)
        : n.pitches.map(pitchKey);
      const note = new V.StaveNote({ keys, duration: code, clef: part.clef, auto_stem: true });
      if (code.endsWith("d")) V.Dot.buildAndAttach([note], { all: true });
      return note;
    });
    const voice = new V.Voice({ num_beats: beats, beat_value: 4 }).setStrict(false);
    voice.addTickables(notes);
    if (!part.drums) V.Accidental.applyAccidentals([voice], "C");
    const beams = V.Beam.generateBeams(notes);
    new V.Formatter()
      .joinVoices([voice])
      .format([voice], Math.max(40, w - (stave.getNoteStartX() - x) - 14));
    voice.draw(ctx, stave);
    for (const beam of beams) beam.setContext(ctx).draw();

    measure.forEach((n, i) => {
      const note = notes[i]!;
      if (pending && n.pitches.length > 0) {
        const indices = n.pitches.map((_, k) => k).slice(0, note.getKeys().length);
        if (pending.line === line) {
          new V.StaveTie({
            first_note: pending.note,
            last_note: note,
            first_indices: indices,
            last_indices: indices,
          })
            .setContext(ctx)
            .draw();
        } else {
          new V.StaveTie({ first_note: pending.note, last_note: null, first_indices: indices })
            .setContext(ctx)
            .draw();
          new V.StaveTie({ first_note: null, last_note: note, last_indices: indices })
            .setContext(ctx)
            .draw();
        }
      }
      pending = n.tie ? { note, line } : null;
    });
  });
  const svg = el.querySelector("svg");
  if (svg) {
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", `Sheet music for ${part.name}`);
    svg.style.maxWidth = "100%";
  }
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function PartScore({ part, beats }: { part: ScorePart; beats: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let alive = true;
    let lastWidth = 0;
    const draw = () => {
      const width = Math.max(300, Math.floor(el.clientWidth));
      if (width === lastWidth) return;
      lastWidth = width;
      void loadEngraver()
        .then((V) => {
          if (alive) drawPart(V, el, part, width, beats);
        })
        .catch(() => {
          if (alive) setFailed(true);
        });
    };
    draw();
    const watcher = new ResizeObserver(draw);
    watcher.observe(el);
    return () => {
      alive = false;
      watcher.disconnect();
    };
  }, [part, beats]);
  if (failed)
    return <p className="p-4 text-sm text-red-700">The notation couldn't be drawn. Try again.</p>;
  return <div ref={host} data-testid="sheet-music-score" className="min-h-32 w-full" />;
}

export function SheetMusic() {
  const { tracks, transport } = useStudioFields(["tracks", "transport"]);
  const { project } = useApp();
  const [open, setOpen] = useState(false);
  const [parts, setParts] = useState<ScorePart[]>([]);
  const [beats, setBeats] = useState(4);
  const [picked, setPicked] = useState(0);
  const [printing, setPrinting] = useState(false);
  const live = useRef({ tracks, transport });
  live.current = { tracks, transport };
  const title = project?.name ?? "SYNCLAB Session";

  useEffect(() => {
    const on = () => {
      // Reading every note is a short burst of work: let playback queue ahead of it first.
      braceForStall();
      const { tracks: all, transport: tp } = live.current;
      const notes = collectSongNotes(all, tp, 0, songSteps(tp.bars));
      setParts(songParts(notes, stepSeconds(tp.bpm), stepsPerBar(), Math.max(1, tp.bars)));
      setBeats(getBeatsPerBar());
      setPicked(0);
      setOpen(true);
    };
    window.addEventListener(SHEET_MUSIC_EVENT, on);
    return () => {
      window.removeEventListener(SHEET_MUSIC_EVENT, on);
    };
  }, []);

  const part = parts[picked];
  const fileBase = useMemo(
    () => title.replace(/[^\w\-. ]+/g, "").trim() || "synclab-song",
    [title],
  );

  const print = async (which: ScorePart[]) => {
    if (!which.length || printing) return;
    setPrinting(true);
    const stage = document.createElement("div");
    stage.style.cssText = "position:fixed;left:-99999px;top:0;width:1000px;visibility:hidden";
    document.body.appendChild(stage);
    try {
      const V = await loadEngraver();
      const pages = which.map((p) => {
        const box = document.createElement("div");
        stage.appendChild(box);
        drawPart(V, box, p, 1000, beats);
        return `<section><h1>${escapeHtml(title)}</h1><h2>${escapeHtml(p.name)} · ${Math.round(live.current.transport.bpm)} BPM${p.octaves ? ` · written ${Math.abs(p.octaves)} octave${Math.abs(p.octaves) > 1 ? "s" : ""} ${p.octaves > 0 ? "higher" : "lower"} than it sounds` : ""}</h2>${box.innerHTML}</section>`;
      });
      const frame = document.createElement("iframe");
      frame.setAttribute("aria-hidden", "true");
      frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
      document.body.appendChild(frame);
      const doc = frame.contentDocument;
      if (!doc || !frame.contentWindow) throw new Error("no print frame");
      doc.open();
      doc.write(
        `<!doctype html><html><head><title>${escapeHtml(title)} – sheet music</title><style>@page{margin:14mm}body{margin:0;font-family:Georgia,serif;color:#000;background:#fff}section{break-after:page}section:last-child{break-after:auto}h1{font-size:20px;margin:0 0 2px;text-align:center}h2{font-size:13px;font-weight:normal;margin:0 0 8px;text-align:center}svg{width:100%;height:auto}</style></head><body>${pages.join("")}</body></html>`,
      );
      doc.close();
      frame.contentWindow.focus();
      frame.contentWindow.print();
      window.setTimeout(() => frame.remove(), 60_000);
    } catch {
      toast.error("Couldn't open the print window", { description: "Please try again." });
    } finally {
      stage.remove();
      setPrinting(false);
    }
  };

  const saveXml = () => {
    const xml = toMusicXml(parts, title, live.current.transport.bpm, beats);
    downloadBlob(
      new Blob([xml], { type: "application/vnd.recordare.musicxml+xml" }),
      `${fileBase}.musicxml`,
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="flex max-h-[92vh] max-w-5xl flex-col overflow-hidden">
        <DialogHeader>
          <DialogTitle className="font-display uppercase tracking-widest">Sheet music</DialogTitle>
          <DialogDescription>
            Written from the notes each instrument plays in “{title}”, to the nearest 16th note.
            Recorded audio has no written notes, so it isn't shown.
          </DialogDescription>
        </DialogHeader>
        {parts.length === 0 ? (
          <p className="rounded-md border border-border p-6 text-center text-sm">
            No notes to write yet. Add notes or drum hits to an instrument, then open Sheet music
            again.
          </p>
        ) : (
          <>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Instruments">
              {parts.map((p, i) => (
                <Button
                  key={`${p.name}-${i}`}
                  size="sm"
                  role="tab"
                  aria-selected={i === picked}
                  variant={i === picked ? "default" : "outline"}
                  className={cn("font-semibold", i === picked && "ring-2 ring-ring")}
                  onClick={() => setPicked(i)}
                >
                  {p.name}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={printing || !part}
                onClick={() => void (part && print([part]))}
              >
                <Printer className="size-4" />
                Print this part / Save as PDF
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={printing}
                onClick={() => void print(parts)}
              >
                <Printer className="size-4" />
                Print all instruments
              </Button>
              <Button size="sm" variant="secondary" onClick={saveXml}>
                <Download className="size-4" />
                Download MusicXML
              </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-border bg-white p-2 text-black">
              {part && (
                <>
                  <p className="px-2 pt-1 text-center text-base font-bold text-black">
                    {part.name}
                  </p>
                  <p className="px-2 pb-1 text-center text-xs text-neutral-700">
                    {Math.round(transport.bpm)} BPM · {beats}/4 · {part.measures.length} bars
                    {part.octaves !== 0 &&
                      ` · Written ${Math.abs(part.octaves)} octave${Math.abs(part.octaves) > 1 ? "s" : ""} ${part.octaves > 0 ? "higher" : "lower"} than it sounds`}
                    {part.drums &&
                      " · Kick: bottom space · Snare: third space · Hats and cymbals: × on top"}
                  </p>
                  <PartScore key={`${picked}-${part.name}`} part={part} beats={beats} />
                </>
              )}
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
