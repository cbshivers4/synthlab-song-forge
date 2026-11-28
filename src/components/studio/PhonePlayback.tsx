import {
  Pause,
  Play,
  Square,
  Circle,
  SkipBack,
  Repeat,
  Undo2,
  Redo2,
  Menu,
  Timer,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStudio } from "@/lib/synclab/store";
import { usePlayStep } from "@/lib/synclab/playhead";
import { recordingPosition } from "@/lib/synclab/recording-display";
import { useEffect } from "react";
import { haptic } from "@/lib/synclab/phone-haptics";

/**
 * The phone's single transport bar: always visible above the stage and backed by the same
 * transport as the arrangement and instruments. Nothing is ever positioned over it.
 */
export function PhonePlayback({
  onTempo,
  onMenu,
  tempoOpen,
  menuOpen,
}: {
  onTempo: () => void;
  onMenu: () => void;
  tempoOpen: boolean;
  menuOpen: boolean;
}) {
  const { transport, togglePlay, toggleRecord, stop, setTransport, undo, redo, canUndo, canRedo } =
    useStudio();
  const recording = !!transport.recording;
  return (
    <header
      className="pz-transport"
      aria-label="Song transport"
      data-recording={recording || undefined}
      data-keep-timeline-selection
    >
      <div className="pz-transport-group">
        <Button
          variant="ghost"
          size="icon"
          className="pz-rec"
          aria-label={recording ? "Stop recording" : "Record"}
          aria-pressed={recording}
          onClick={() => {
            haptic(25);
            toggleRecord();
          }}
        >
          <Circle className="fill-current" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="pz-play"
          aria-label={transport.playing ? "Pause song" : "Play song"}
          aria-pressed={transport.playing}
          onClick={togglePlay}
        >
          {transport.playing ? <Pause /> : <Play />}
        </Button>
        <Button variant="ghost" size="icon" aria-label="Stop song" onClick={() => void stop()}>
          <Square />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Return to start"
          onClick={() => setTransport({ step: transport.loop ? (transport.loopStart ?? 0) : 0 })}
        >
          <SkipBack />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Loop"
          aria-pressed={!!transport.loop}
          onClick={() => setTransport({ loop: !transport.loop })}
        >
          <Repeat />
        </Button>
      </div>
      <PhonePosition
        beatsPerBar={transport.beatsPerBar ?? 4}
        running={transport.playing || recording}
      />
      <Button
        variant="ghost"
        className="pz-tempo"
        aria-label="Tempo, loop and recording options"
        aria-expanded={tempoOpen}
        onClick={onTempo}
      >
        <strong>{transport.bpm}</strong>
        <span>BPM · {transport.beatsPerBar ?? 4}/4</span>
      </Button>
      <div className="pz-transport-group">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Metronome"
          aria-pressed={!!transport.metronome}
          onClick={() => setTransport({ metronome: !transport.metronome })}
        >
          <Timer />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Undo" disabled={!canUndo} onClick={undo}>
          <Undo2 />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Redo" disabled={!canRedo} onClick={redo}>
          <Redo2 />
        </Button>
      </div>
      <Button
        variant="ghost"
        className="pz-menu-button"
        aria-label="Menu"
        aria-expanded={menuOpen}
        onClick={onMenu}
      >
        <Menu />
        <span>MENU</span>
      </Button>
    </header>
  );
}

/** Only this readout re-renders on each step. */
function PhonePosition({ beatsPerBar, running }: { beatsPerBar: number; running: boolean }) {
  const position = recordingPosition(usePlayStep(), beatsPerBar);
  // Optional pulse on beat 1 of each bar (Menu → Vibrate on taps).
  useEffect(() => {
    if (running) haptic(15);
  }, [position.bar, running]);
  return (
    <div
      className="pz-position"
      role="status"
      aria-label={`Bar ${position.bar}, beat ${position.beat}`}
    >
      <strong>
        <small>BAR</small> {position.bar} <small>· BEAT</small> {position.beat}
      </strong>
      <div className="pz-beats" aria-hidden="true">
        {Array.from({ length: beatsPerBar }, (_, beat) => (
          <i key={beat} data-on={(running && beat + 1 === position.beat) || undefined} />
        ))}
      </div>
    </div>
  );
}
