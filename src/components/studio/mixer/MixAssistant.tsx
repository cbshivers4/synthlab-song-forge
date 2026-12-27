import { useEffect, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useStudioLatest, useTrackOutline } from "@/lib/synclab/store";
import { getEngine } from "@/lib/synclab/audio-engine";
import { subscribeMeterClock } from "@/lib/synclab/meter-clock";
import {
  MIX_FOCUSES,
  MIX_ROLES,
  applyBalance,
  guessMixRole,
  mixSignature,
  suggestBalance,
  type BalanceMove,
  type MixFocus,
  type MixRole,
} from "@/lib/synclab/mix-assistant";
import { EffectScroll } from "../EffectScroll";

const volumeText = (v: number) => (v <= 0 ? "−∞" : `${(20 * Math.log10(v)).toFixed(1)} dB`);

/** Only mounts the assistant's controls while open; no parallel mixer or audio owner. */
export function MixAssistant() {
  const latest = useStudioLatest();
  const tracks = useTrackOutline();
  const [open, setOpen] = useState(false);
  const [roles, setRoles] = useState<Record<string, MixRole>>({});
  const [focus, setFocus] = useState<MixFocus>("Balanced");
  const [progress, setProgress] = useState<number | null>(null);
  const [preview, setPreview] = useState<{ moves: BalanceMove[]; signature: string } | null>(null);
  const [applied, setApplied] = useState<{ moves: BalanceMove[]; signature: string } | null>(null);
  const cancel = useRef<(() => void) | null>(null);
  const stop = () => {
    cancel.current?.();
    cancel.current = null;
    setProgress(null);
  };
  useEffect(
    () => () => {
      cancel.current?.();
    },
    [],
  );
  const start = () => {
    stop();
    const api = latest();
    if (!api.transport.playing || api.transport.recording) {
      toast("Play your song first", {
        description: "Measure a representative section, without recording.",
      });
      return;
    }
    const source = api.tracks;
    const signature = mixSignature(source);
    const peaks: Record<string, number> = {};
    let ticks = 0;
    setPreview(null);
    setProgress(0);
    cancel.current = subscribeMeterClock(() => {
      const now = latest();
      if (
        !now.transport.playing ||
        now.transport.recording ||
        (now.tracks !== source && mixSignature(now.tracks) !== signature)
      ) {
        stop();
        toast("Measurement cancelled", {
          description: "Keep the mix unchanged and playing while measuring.",
        });
        return;
      }
      const engine = getEngine();
      for (const t of source) peaks[t.id] = Math.max(peaks[t.id] ?? 0, engine.getTrackLevel(t.id));
      ticks++;
      if (ticks % 20 === 0) setProgress(Math.round((ticks / 120) * 100));
      if (ticks >= 120) {
        stop();
        setPreview({ moves: suggestBalance(source, roles, peaks, focus), signature });
      }
    });
  };
  const changed = preview?.moves.filter((m) => m.after !== m.before).length ?? 0;
  return (
    <Dialog
      open={open}
      onOpenChange={(on) => {
        if (!on) stop();
        setOpen(on);
      }}
    >
      <Button
        variant="outline"
        size="sm"
        className="h-9 shrink-0 gap-1.5 px-3 text-xs font-bold"
        aria-label="Mix Assistant"
        onClick={() => {
          setRoles(
            Object.fromEntries(latest().tracks.map((t) => [t.id, roles[t.id] ?? guessMixRole(t)])),
          );
          setOpen(true);
        }}
      >
        <SlidersHorizontal className="size-4" /> Mix Assistant
      </Button>
      {open && (
        <DialogContent className="phone-strip-dialog flex max-h-[85%] w-[min(94%,720px)] max-w-[720px] flex-col overflow-hidden p-4">
          <DialogHeader className="shrink-0 pr-8">
            <DialogTitle>Mix Assistant</DialogTitle>
            <DialogDescription>
              Choose roles and a focus. Measure six seconds of playback, review, then apply a
              starting balance.
            </DialogDescription>
          </DialogHeader>
          <EffectScroll touch label="Scroll Mix Assistant">
            <div className="space-y-4 pr-4 text-sm text-foreground">
              <p className="rounded-md border border-border bg-surface p-3 text-muted-foreground">
                Free, on-device peak measurement — not AI, mastering or a guarantee of a finished
                mix. Changes faders only; keeps sounds, effects, pans, buses, sends and automation.
                Tracks with active volume automation, silent faders or no measured signal stay
                unchanged. Check the whole song and master meter afterwards; returns and later
                sections may be louder.
              </p>
              <label className="flex flex-wrap items-center gap-3 font-bold">
                Mix focus
                <select
                  aria-label="Mix focus"
                  className="h-11 rounded-md border border-border bg-background px-3 text-foreground"
                  value={focus}
                  disabled={progress !== null}
                  onChange={(e) => {
                    setFocus(e.target.value as MixFocus);
                    setPreview(null);
                  }}
                >
                  {MIX_FOCUSES.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
              <div className="space-y-2" role="group" aria-label="Track roles">
                {tracks.map((t) => (
                  <div
                    key={t.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-md border border-border p-2"
                  >
                    <span className="min-w-0 truncate font-bold" title={t.name}>
                      {t.name}
                    </span>
                    <select
                      aria-label={`${t.name} mix role`}
                      value={roles[t.id] ?? "Keep"}
                      disabled={progress !== null}
                      className="h-11 w-28 rounded-md border border-border bg-background px-2 text-foreground"
                      onChange={(e) => {
                        setRoles((r) => ({ ...r, [t.id]: e.target.value as MixRole }));
                        setPreview(null);
                      }}
                    >
                      {MIX_ROLES.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                ))}
                {!tracks.length && <p>Add tracks to your song first.</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button disabled={!tracks.length || progress !== null} onClick={start}>
                  Measure playing song
                </Button>
                {progress !== null && (
                  <Button variant="outline" onClick={stop}>
                    Cancel measurement
                  </Button>
                )}
              </div>
              {progress !== null && <p role="status">Measuring playback… {progress}%</p>}
              {preview && (
                <section aria-label="Suggested balance" className="space-y-2">
                  <h3 className="font-bold">Suggested balance · {changed} faders change</h3>
                  {preview.moves.map((m) => (
                    <div key={m.id} className="rounded-md border border-border p-2">
                      <p className="font-bold">
                        {tracks.find((t) => t.id === m.id)?.name ?? "Removed track"}
                      </p>
                      <p className="font-mono text-xs">
                        {volumeText(m.before)} → {volumeText(m.after)}
                      </p>
                      <p className="text-xs text-muted-foreground">{m.reason}</p>
                    </div>
                  ))}
                  <Button
                    disabled={!changed}
                    onClick={() => {
                      const api = latest();
                      if (
                        api.transport.recording ||
                        mixSignature(api.tracks) !== preview.signature ||
                        !api.applyMixBalance(preview.moves)
                      ) {
                        toast("Mix changed — measure again");
                        setPreview(null);
                        return;
                      }
                      setApplied({
                        moves: preview.moves,
                        signature: mixSignature(
                          applyBalance(api.tracks, preview.moves) ?? api.tracks,
                        ),
                      });
                      setPreview(null);
                      toast("Starting balance applied", {
                        description: "Listen and refine. Save your song manually to keep it.",
                      });
                    }}
                  >
                    Apply starting balance
                  </Button>
                </section>
              )}
              {applied && (
                <Button
                  variant="outline"
                  onClick={() => {
                    const api = latest();
                    const reversed = applied.moves.map((m) => ({
                      ...m,
                      before: m.after,
                      after: m.before,
                    }));
                    if (
                      api.transport.recording ||
                      mixSignature(api.tracks) !== applied.signature ||
                      !api.applyMixBalance(reversed)
                    ) {
                      toast("Mix changed since Apply", {
                        description:
                          "Use the studio’s normal Undo to step back through later edits.",
                      });
                      return;
                    }
                    setApplied(null);
                    setPreview(null);
                    toast("Original fader balance restored");
                  }}
                >
                  Undo starting balance
                </Button>
              )}
            </div>
          </EffectScroll>
        </DialogContent>
      )}
    </Dialog>
  );
}
