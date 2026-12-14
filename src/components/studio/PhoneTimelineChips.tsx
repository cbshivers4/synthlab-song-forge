import { useEffect, useState } from "react";
import { Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/synclab/store";
import { TRACK_CHOICES } from "./AddTrackMenu";
import { useWorkflowActions } from "./WorkflowBar";
import { openSongArranger } from "./SongArranger";

const view = (command: string) => () =>
  window.dispatchEvent(new CustomEvent("synclab:timeline-view", { detail: command }));

/**
 * The phone timeline's one row of edit chips. Each chip runs the same store action as the computer
 * toolbar; everything that does not fit here is in "More" (the full toolbars in a sheet).
 */
export function PhoneTimelineChips({
  onAddTrack,
  onMore,
}: {
  onAddTrack: () => void;
  onMore: () => void;
}) {
  const { transport, setTransport } = useStudio();
  const { copyNow, cutNow, pasteNow, loopPart, canCopy, canPaste } = useWorkflowActions();
  const busy = !!transport.recording || transport.countInLeft != null;
  // The timeline reports when the playhead has been scrolled out of view.
  const [away, setAway] = useState(false);
  useEffect(() => {
    const onAway = (event: Event) => setAway(!!(event as CustomEvent<boolean>).detail);
    window.addEventListener("synclab:timeline-playhead-away", onAway);
    return () => window.removeEventListener("synclab:timeline-playhead-away", onAway);
  }, []);
  const countBars = transport.countIn ? (transport.countInBars ?? 1) : 0;
  const nextCount = countBars === 0 ? 1 : countBars === 1 ? 2 : countBars === 2 ? 4 : 0;
  return (
    <div className="pz-chip-row" data-keep-timeline-selection>
      <div className="pz-chip-scroll" role="toolbar" aria-label="Timeline tools">
        <Button className="pz-tl-chip" data-tone="add" onClick={onAddTrack}>
          + Track
        </Button>
        <Button className="pz-tl-chip" onClick={openSongArranger}>
          Arrange
        </Button>
        {away && (
          <Button className="pz-tl-chip" data-tone="add" onClick={view("playhead")}>
            Jump to playhead
          </Button>
        )}
        <Button
          className="pz-tl-chip"
          disabled={busy}
          aria-pressed={!transport.overdub}
          onClick={() => setTransport({ overdub: false, replace: true })}
        >
          Replace
        </Button>
        <Button
          className="pz-tl-chip"
          disabled={busy}
          aria-pressed={!!transport.overdub}
          onClick={() => setTransport({ overdub: true, replace: false })}
        >
          Overdub
        </Button>
        <Button
          className="pz-tl-chip"
          disabled={busy}
          aria-pressed={transport.snapRecording !== false}
          onClick={() => setTransport({ snapRecording: transport.snapRecording === false })}
        >
          Snap
        </Button>
        <Button
          className="pz-tl-chip"
          disabled={busy}
          aria-pressed={countBars > 0}
          aria-label={`Count-in: ${countBars ? `${countBars} ${countBars === 1 ? "bar" : "bars"}` : "off"}. Tap to change.`}
          onClick={() =>
            setTransport({
              countIn: nextCount !== 0,
              ...(nextCount ? { countInBars: nextCount } : {}),
            })
          }
        >
          Count-in {countBars || "off"}
        </Button>
        <Button className="pz-tl-chip" aria-pressed={!!transport.loop} onClick={loopPart}>
          Loop part
        </Button>
        <Button className="pz-tl-chip" disabled={!canCopy} onClick={copyNow}>
          Copy
        </Button>
        <Button className="pz-tl-chip" disabled={!canCopy} onClick={cutNow}>
          Cut
        </Button>
        <Button className="pz-tl-chip" disabled={!canPaste} onClick={pasteNow}>
          Paste
        </Button>
        <Button className="pz-tl-chip" onClick={view("fit")}>
          Fit song
        </Button>
        <Button
          className="pz-tl-chip"
          aria-pressed={!!transport.follow}
          onClick={() => setTransport({ follow: !transport.follow })}
        >
          Follow
        </Button>
        <Button className="pz-tl-chip" onClick={onMore}>
          More
        </Button>
      </div>
    </div>
  );
}

/** "+ Track" sheet: every kind of channel, plus the microphone switch for the selected track. */
export function PhoneAddTrack({ onDone }: { onDone: () => void }) {
  const { addTrack, selected, updateTrack, transport } = useStudio();
  const busy = !!transport.recording || transport.countInLeft != null;
  return (
    <div className="pz-add-track">
      <div className="pz-add-track-grid">
        {TRACK_CHOICES.map(({ short, label, icon: Icon, add }) => (
          <Button
            key={label}
            variant="outline"
            aria-label={`Add ${label}`}
            onClick={() => {
              // Stay on the timeline: the instrument opens only when it is asked for.
              add((kind, name, preset) => addTrack(kind, name, preset, { keepPanel: true }));
              onDone();
            }}
          >
            <Icon /> {short}
          </Button>
        ))}
      </div>
      <div className="pz-add-track-selected">
        <span>
          Selected track: <strong>{selected?.name ?? "none"}</strong>
        </span>
        <Button
          variant="outline"
          disabled={!selected || busy}
          aria-pressed={!!selected?.armed}
          onClick={() => selected && updateTrack(selected.id, { armed: !selected.armed })}
        >
          <Mic /> {selected?.armed ? "Mic armed" : "Arm mic"}
        </Button>
      </div>
    </div>
  );
}
