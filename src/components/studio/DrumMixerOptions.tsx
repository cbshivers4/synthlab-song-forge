import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useStudioFields } from "@/lib/synclab/store";
import type { Track } from "@/lib/synclab/types";

export function DrumMixerOptions({ track }: { track: Track }) {
  const { configureDrumChannels, setPanel, transport } = useStudioFields([
    "configureDrumChannels",
    "setPanel",
    "transport",
  ]);
  const [split, setSplit] = useState(false);
  const outputs = Object.keys(track.drumOutputs ?? {}).length;
  return (
    <div
      className="w-full rounded border border-border bg-surface p-3 text-foreground"
      role="group"
      aria-label="Drum mixer options"
    >
      <strong className="text-base">Drum mixer channels</strong>
      <p className="my-2 text-sm">
        Keep one drum machine and mix each sound separately, or put each sound on its own timeline
        track.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={transport.recording}
          onClick={() => configureDrumChannels(track.id, "outputs")}
        >
          Separate mixer channels
        </Button>
        <Button
          variant="secondary"
          disabled={transport.recording || !!track.clips?.length || !!track.printedAudio}
          onClick={() => setSplit(true)}
        >
          Split sounds into tracks
        </Button>
        {outputs > 0 && (
          <Button variant="secondary" onClick={() => setPanel("mixer")}>
            Open mixer
          </Button>
        )}
      </div>
      {outputs > 0 && (
        <p className="mt-2 text-sm">
          {outputs} sound outputs · The machine channel controls the whole kit, including its
          effects. Delete a sound output to return that sound to the machine channel.
        </p>
      )}
      {(track.printedAudio || !!track.clips?.length) && (
        <p className="mt-2 text-sm">Splitting is for editable drum patterns, not recorded audio.</p>
      )}
      <Dialog open={split} onOpenChange={setSplit}>
        <DialogContent className="app-menu">
          <DialogTitle>Split drum sounds into tracks?</DialogTitle>
          <DialogDescription>
            Each sound gets its own editable track with its banks and patterns. The original machine
            stays muted as a backup. Its effects are copied to each new track, which can sound
            different from processing the whole kit together. Do not unmute the backup unless you
            want both versions playing. Undo restores the previous layout.
          </DialogDescription>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setSplit(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                configureDrumChannels(track.id, "split");
                setSplit(false);
              }}
            >
              Split drum sounds
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
