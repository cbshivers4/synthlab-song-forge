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
  LogOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useStudioFields } from "@/lib/synclab/store";
import { usePlayStep } from "@/lib/synclab/playhead";
import { recordingPosition } from "@/lib/synclab/recording-display";
import { useEffect } from "react";
import { haptic } from "@/lib/synclab/phone-haptics";
import { getEngine } from "@/lib/synclab/audio-engine";
import { playbackPreferences, setPreferences } from "@/lib/synclab/preferences";

/**
 * The phone's single transport bar: always visible above the stage and backed by the same
 * transport as the arrangement and instruments. Nothing is ever positioned over it.
 */
export function PhonePlayback({
  onTempo,
  onMenu,
  onExit,
  tempoOpen,
  menuOpen,
}: {
  onTempo: () => void;
  onMenu: () => void;
  onExit: () => void;
  tempoOpen: boolean;
  menuOpen: boolean;
}) {
  const { transport, togglePlay, toggleRecord, stop, setTransport, undo, redo, canUndo, canRedo } =
    useStudioFields([
      "transport",
      "togglePlay",
      "toggleRecord",
      "stop",
      "setTransport",
      "undo",
      "redo",
      "canUndo",
      "canRedo",
    ]);
  const recording = !!transport.recording;
  // METRO must be heard as soon as it is on: the click is otherwise only played while recording
  // (a Settings choice) or can be turned all the way down, which made the button look broken.
  const toggleMetronome = () => {
    const on = !transport.metronome;
    if (on) {
      const prefs = playbackPreferences();
      if (!prefs.clickWhilePlaying || prefs.clickLevel <= 0) {
        setPreferences({
          clickWhilePlaying: true,
          ...(prefs.clickLevel <= 0 ? { clickLevel: 0.6 } : {}),
        });
      }
      getEngine().playClick(true);
    }
    haptic(15);
    setTransport({ metronome: on });
  };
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
          <span>REC</span>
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
          <span>{transport.playing ? "PAUSE" : "PLAY"}</span>
        </Button>
        <Button variant="ghost" size="icon" aria-label="Stop song" onClick={() => void stop()}>
          <Square />
          <span>STOP</span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Return to start"
          onClick={() => setTransport({ step: transport.loop ? (transport.loopStart ?? 0) : 0 })}
        >
          <SkipBack />
          <span>RTZ</span>
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Loop"
          aria-pressed={!!transport.loop}
          onClick={() => setTransport({ loop: !transport.loop })}
        >
          <Repeat />
          <span>LOOP</span>
        </Button>
      </div>
      <PhonePosition
        beatsPerBar={transport.beatsPerBar ?? 4}
        running={transport.playing || recording}
        recording={recording}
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
          onClick={toggleMetronome}
        >
          <Timer />
          <span>METRO</span>
        </Button>
        <Button variant="ghost" size="icon" aria-label="Undo" disabled={!canUndo} onClick={undo}>
          <Undo2 />
          <span>UNDO</span>
        </Button>
        <Button variant="ghost" size="icon" aria-label="Redo" disabled={!canRedo} onClick={redo}>
          <Redo2 />
          <span>REDO</span>
        </Button>
      </div>
      <Button variant="secondary" className="pz-studio-exit" onClick={onExit}>
        <LogOut className="size-4" />
        <span>Exit studio</span>
      </Button>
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
function PhonePosition({
  beatsPerBar,
  running,
  recording,
}: {
  beatsPerBar: number;
  running: boolean;
  recording: boolean;
}) {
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
      <div className="pz-position-line">
        {recording && <b className="pz-rec-badge">REC</b>}
        <strong>
          BAR {position.bar} · BEAT {position.beat}
        </strong>
      </div>
      {/* One segment per beat; they fill as the bar goes by. */}
      <div className="pz-beats" aria-hidden="true">
        {Array.from({ length: beatsPerBar }, (_, beat) => (
          <i key={beat} data-on={(running && beat + 1 <= position.beat) || undefined} />
        ))}
      </div>
    </div>
  );
}
