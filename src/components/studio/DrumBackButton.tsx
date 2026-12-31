import { useState } from "react";
import { Layers } from "lucide-react";
import { useStudioFields, useStudioSelect } from "@/lib/synclab/store";
import { drumMachineFor } from "@/lib/synclab/drum-outputs";
import type { Track } from "@/lib/synclab/types";
import { cn } from "@/lib/utils";

/**
 * Back to one machine for channel menus: shows on a drum machine that has sound channels or
 * split tracks, and on each of those channels. The second press confirms, so no dialog has to
 * open on top of the menu it sits in.
 */
export function DrumBackButton({ track, className }: { track: Track; className?: string }) {
  const { configureDrumChannels } = useStudioFields(["configureDrumChannels"]);
  const recording = useStudioSelect((api) => api.transport.recording);
  const machineId = useStudioSelect((api) => drumMachineFor(track, api.tracks));
  const [confirm, setConfirm] = useState(false);
  if (!machineId) return null;
  return (
    <button
      type="button"
      disabled={recording}
      onClick={(e) => {
        e.stopPropagation();
        if (!confirm) {
          setConfirm(true);
          return;
        }
        setConfirm(false);
        configureDrumChannels(machineId, "merge");
      }}
      className={cn("flex items-center justify-center gap-2 disabled:opacity-50", className)}
    >
      <Layers className="size-4 shrink-0" />
      {confirm ? "Press again to confirm" : "Back to one machine"}
    </button>
  );
}
