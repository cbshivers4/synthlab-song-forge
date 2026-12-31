import { useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { useStudioFields, useStudioSelect } from "@/lib/synclab/store";
import {
  drumOutputChildren,
  drumSplitChildren,
  splitLink,
  outputPads,
  drumMachineFor,
  orphanSplitGroup,
  splitMachineName,
} from "@/lib/synclab/drum-outputs";
import type { Track } from "@/lib/synclab/types";

export function DrumMixerOptions({ track }: { track: Track }) {
  const { configureDrumChannels, setPanel, transport } = useStudioFields([
    "configureDrumChannels",
    "setPanel",
    "transport",
  ]);
  const [split, setSplit] = useState(false);
  const [merge, setMerge] = useState(false);
  const [choose, setChoose] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const splitPadIds = useStudioSelect((api) =>
    drumSplitChildren(api.tracks, track.id).map((t) => splitLink(t, api.tracks)?.padId).join(","),
  );
  const available = outputPads(track).filter((p) => !splitPadIds.split(",").includes(p.id));
  const outputs = useStudioSelect((api) => drumOutputChildren(api.tracks, track.id).length);
  const splitTracks = useStudioSelect((api) => drumSplitChildren(api.tracks, track.id).length);
  // Opened from one of the split tracks: offer the way back right here too.
  // Also when the machine itself was deleted: the split track rebuilds it.
  const parentId = useStudioSelect((api) => {
    const back = drumMachineFor(track, api.tracks);
    return back && (back !== track.id || orphanSplitGroup(track, api.tracks).length)
      ? back
      : undefined;
  });
  const parentName = useStudioSelect((api) =>
    parentId === track.id
      ? splitMachineName(track)
      : (api.tracks.find((t) => t.id === parentId)?.name ?? "the drum machine"),
  );
  const recorded = !!track.clips?.length || !!track.printedAudio;
  if (parentId) {
    return (
      <div
        className="w-full rounded border border-border bg-surface p-3 text-foreground"
        role="group"
        aria-label="Drum mixer options"
      >
        <strong className="text-base">Drum mixer channels</strong>
        <p className="my-2 text-sm">
          This is one sound split from {parentName}. Back to one machine folds every split sound
          into {parentName} again, keeping the hits you changed.
        </p>
        <Button disabled={transport.recording} onClick={() => setMerge(true)}>
          Back to one machine
        </Button>
        <Dialog open={merge} onOpenChange={setMerge}>
          <DialogContent className="app-menu">
            <DialogTitle>Back to one drum machine?</DialogTitle>
            <DialogDescription>
              Folds the split tracks back into {parentName}. The hits you changed on those tracks
              are kept, the machine is unmuted, and its channel plays the whole beat again. Any
              recording made on a split track stays as its own track.
            </DialogDescription>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setMerge(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  configureDrumChannels(parentId, "merge");
                  setMerge(false);
                }}
              >
                Back to one machine
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    );
  }
  const state =
    outputs > 0
      ? `${outputs} separate mixer channel${outputs === 1 ? "" : "s"} — the machine still plays the beat here, and each sound has its own volume, pan, mute, solo and effects in the mixer.`
      : splitTracks > 0
        ? `${splitTracks} split track${splitTracks === 1 ? "" : "s"} — each sound is its own timeline track you edit on its own, and unsplit sounds stay in the machine (muted as a backup when all sounds are split).`
        : "One drum machine — every sound plays from this channel and mixes together.";
  return (
    <div
      className="w-full rounded border border-border bg-surface p-3 text-foreground"
      role="group"
      aria-label="Drum mixer options"
    >
      <strong className="text-base">Drum mixer channels</strong>
      <p className="my-2 text-sm">{state}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={transport.recording || outputs > 0}
          onClick={() => configureDrumChannels(track.id, "outputs")}
        >
          Separate mixer channels
        </Button>
        <Button
          variant="secondary"
          disabled={transport.recording || recorded || splitTracks > 0}
          onClick={() => setSplit(true)}
        >
          Split sounds into tracks
        </Button>
        <Button
          variant="secondary"
          disabled={transport.recording || recorded || available.length === 0}
          onClick={() => { setChosen([]); setChoose(true); }}
        >
          Choose sounds for timeline
        </Button>
        {outputs > 0 && (
          <Button variant="secondary" onClick={() => setPanel("mixer")}>
            Open mixer
          </Button>
        )}
        {(outputs > 0 || splitTracks > 0) && (
          <Button
            variant="secondary"
            disabled={transport.recording}
            onClick={() => setMerge(true)}
          >
            Back to one machine
          </Button>
        )}
      </div>
      {outputs > 0 && (
        <p className="mt-2 text-sm">
          The machine channel controls the whole kit, including its effects. Delete a sound output to
          return that sound to the machine channel.
        </p>
      )}
      {(track.printedAudio || !!track.clips?.length) && (
        <p className="mt-2 text-sm">Splitting is for editable drum patterns, not recorded audio.</p>
      )}
      <Dialog open={choose} onOpenChange={setChoose}>
        <DialogContent className="app-menu">
          <DialogTitle>Choose drum sounds for timeline</DialogTitle>
          <DialogDescription>
            Only checked sounds get their own editable timeline tracks. Unchecked sounds keep
            playing in this machine. Banks and patterns are preserved; effects are copied to each
            chosen track and may sound different. Back to one machine brings them together again.
          </DialogDescription>
          <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto" role="group" aria-label="Drum sounds to separate">
            {available.map((pad) => (
              <label key={pad.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded border border-border bg-surface p-2 text-base font-bold text-foreground">
                <Checkbox aria-label={pad.name} className="h-5 w-5"
                  checked={chosen.includes(pad.id)}
                  onCheckedChange={(checked) => setChosen((ids) => checked === true ? [...ids, pad.id] : ids.filter((id) => id !== pad.id))}
                />
                {pad.name}
              </label>
            ))}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setChoose(false)}>Cancel</Button>
            <Button disabled={chosen.length === 0 || transport.recording} onClick={() => {
              configureDrumChannels(track.id, "split", chosen);
              setChoose(false);
            }}>Separate selected sounds</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={split} onOpenChange={setSplit}>
        <DialogContent className="app-menu">
          <DialogTitle>Split drum sounds into tracks?</DialogTitle>
          <DialogDescription>
            Each sound gets its own editable track with its banks and patterns. The original machine
            stays muted as a backup. Its effects are copied to each new track, which can sound
            different from processing the whole kit together. Do not unmute the backup unless you
            want both versions playing. Use Back to one machine to return to a single drum machine.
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
      <Dialog open={merge} onOpenChange={setMerge}>
        <DialogContent className="app-menu">
          <DialogTitle>Back to one drum machine?</DialogTitle>
          <DialogDescription>
            {outputs > 0 &&
              `Removes ${outputs} separate mixer channel${outputs === 1 ? "" : "s"} `}
            {outputs > 0 && splitTracks > 0 && "and "}
            {splitTracks > 0 &&
              `folds ${splitTracks} split track${splitTracks === 1 ? "" : "s"} `}
            back into {track.name}. The hits you changed on those tracks are kept, the machine is
            unmuted, and its channel plays the whole beat again. Any recording made on a split track
            stays as its own track.
          </DialogDescription>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setMerge(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                configureDrumChannels(track.id, "merge");
                setMerge(false);
              }}
            >
              Back to one machine
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
