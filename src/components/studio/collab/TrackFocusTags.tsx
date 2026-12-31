import { UserRound } from "lucide-react";
import { useT } from "@/lib/i18n/language";
import { peersOnTrack } from "@/lib/synclab/collab/sync";
import { useLiveSong } from "./use-live-song";

/** Live name tags for the other people who currently have this channel selected. */
export function TrackFocusTags({ trackId }: { trackId: string }) {
  const live = useLiveSong();
  const t = useT();
  const peers = live.connected ? peersOnTrack(live.peers, trackId) : [];
  if (!peers.length) return null;

  return (
    <span className="track-collaborators flex min-w-0 max-w-[48%] items-center gap-1 overflow-hidden">
      {peers.map((peer) => {
        const label = t("{name} is working on this track", { name: peer.name });
        return (
          <span
            key={peer.clientId}
            role="note"
            aria-label={label}
            title={label}
            className="track-collaborator flex min-w-0 max-w-28 items-center gap-1 rounded-full border border-primary/60 bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold leading-3 text-primary"
          >
            <UserRound className="size-2.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{peer.name}</span>
          </span>
        );
      })}
    </span>
  );
}
