import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Mic, Music2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStudio, useStudioFields } from "@/lib/synclab/store";
import { EffectScroll } from "./EffectScroll";
import { addInstrumentTrack, TRACK_CHOICES, TRACK_INSTRUMENT_GROUPS } from "./AddTrackMenu";
import { useWorkflowActions } from "./WorkflowBar";
import { openSongArranger } from "./SongArranger";
import { DrumBackButton } from "./DrumBackButton";

const view = (command: string) => () =>
  window.dispatchEvent(new CustomEvent("synclab:timeline-view", { detail: command }));

/**
 * The phone timeline's one row of edit chips. Each chip runs the same store action as the computer
 * toolbar; everything that does not fit here is in "More" (the full toolbars in a sheet).
 */
export function PhoneTimelineChips({
  onAddTrack,
  onMore,
  onOrder,
}: {
  onAddTrack: () => void;
  onMore: () => void;
  onOrder: () => void;
}) {
  const { transport, setTransport, selected } = useStudio();
  const scroll = useRef<HTMLDivElement>(null);
  const scrollTools = (dir: -1 | 1) => {
    const box = scroll.current;
    if (box) box.scrollLeft += dir * Math.max(120, box.clientWidth * 0.75);
  };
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
      <Button className="pz-tl-chip pz-order-button" onClick={onOrder}>
        Track order
      </Button>
      <Button
        className="pz-chip-arrow"
        variant="ghost"
        aria-label="Scroll timeline tools left"
        onClick={() => scrollTools(-1)}
      >
        <ChevronLeft />
      </Button>
      <div ref={scroll} className="pz-chip-scroll" role="toolbar" aria-label="Timeline tools">
        <Button className="pz-tl-chip" data-tone="add" onClick={onAddTrack}>
          + Track
        </Button>
        <Button className="pz-tl-chip" onClick={openSongArranger}>
          Arrange
        </Button>
        {selected?.kind === "drum" && (
          <DrumBackButton track={selected} className="pz-tl-chip shrink-0 whitespace-nowrap" />
        )}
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
          aria-pressed={true}
          onClick={() => {
            setTransport({ follow: true });
            view("playhead")();
          }}
        >
          Follow
        </Button>
        <Button className="pz-tl-chip" onClick={onMore}>
          More
        </Button>
      </div>
      <Button
        className="pz-chip-arrow"
        variant="ghost"
        aria-label="Scroll timeline tools right"
        onClick={() => scrollTools(1)}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}

/** "+ Track" sheet: the earlier track-type menu, then instrument categories on their own page. */
export function PhoneAddTrack({ onDone }: { onDone: () => void }) {
  const { addTrack, selected, updateTrack, transport } = useStudio();
  const [choosingInstrument, setChoosingInstrument] = useState(false);
  const busy = !!transport.recording || transport.countInLeft != null;
  if (choosingInstrument) {
    return (
      <div className="pz-add-track">
        <div className="pz-add-track-selected">
          <Button variant="outline" onClick={() => setChoosingInstrument(false)}>
            <ChevronLeft /> Track types
          </Button>
          <strong>Choose an instrument</strong>
        </div>
        {TRACK_INSTRUMENT_GROUPS.map((group) => (
          <section key={group.category} aria-label={group.category}>
            <h3 className="px-2 py-1 font-display text-sm font-bold text-primary">
              {group.category}
            </h3>
            <div className="pz-add-track-grid">
              {group.items.map((name) => (
                <Button
                  key={name}
                  variant="outline"
                  className="h-auto min-h-11 whitespace-normal text-sm font-semibold"
                  aria-label={`Add instrument ${name}`}
                  onClick={() => {
                    addInstrumentTrack(addTrack, name);
                    onDone();
                  }}
                >
                  {name}
                </Button>
              ))}
            </div>
          </section>
        ))}
      </div>
    );
  }
  return (
    <div className="pz-add-track">
      <div className="pz-add-track-grid">
        <Button
          variant="outline"
          className="col-span-full"
          aria-label="Choose an instrument"
          onClick={() => setChoosingInstrument(true)}
        >
          <Music2 /> Choose an instrument
        </Button>
        {TRACK_CHOICES.map(({ short, label, icon: Icon, add }) => (
          <Button
            key={label}
            variant="outline"
            aria-label={`Add ${label}`}
            onClick={() => {
              // Stay on the timeline: the instrument opens only when it is asked for.
              add(addTrack);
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

/** Whole-channel ordering, not moving clips into another channel. */
export function PhoneTrackOrder() {
  const { tracks, moveTrack } = useStudioFields(["tracks", "moveTrack"]);
  return (
    <EffectScroll label="Scroll track order up and down">
      <div className="pz-track-order">
        <p>Move a whole track. Its mixer channel moves with it.</p>
        <ol aria-label="Track order">
          {tracks.map((track, index) => (
            <li key={track.id}>
              <span>
                {index + 1}. {track.name}
              </span>
              <Button
                variant="outline"
                disabled={index === 0}
                aria-label={`Move ${track.name} up`}
                onClick={() => moveTrack(track.id, -1)}
              >
                <ArrowUp /> Up
              </Button>
              <Button
                variant="outline"
                disabled={index === tracks.length - 1}
                aria-label={`Move ${track.name} down`}
                onClick={() => moveTrack(track.id, 1)}
              >
                <ArrowDown /> Down
              </Button>
            </li>
          ))}
        </ol>
        {!tracks.length && <p>Add a track first.</p>}
      </div>
    </EffectScroll>
  );
}
