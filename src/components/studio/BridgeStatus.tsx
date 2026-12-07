import { Download } from "lucide-react";
import {
  BRIDGE_DOWNLOAD_URL,
  BRIDGE_STATUS_LABEL,
  bridgeStatus,
  type BridgeState,
  type BridgeStatus as Status,
} from "@/lib/synclab/bridge";

const DOT: Record<Status, string> = {
  "not-installed": "bg-muted-foreground",
  starting: "bg-amber animate-pulse",
  incompatible: "bg-destructive",
  scanning: "bg-amber animate-pulse",
  ready: "bg-primary",
};

const DETAIL: Record<Status, string> = {
  "not-installed": "No Desktop Audio Bridge is running on this computer.",
  starting: "Waiting for the Desktop Audio Bridge to answer.",
  incompatible: "The bridge and this version of SYNCLAB cannot talk to each other.",
  scanning: "Looking through your plug-in folders.",
  ready: "Connected.",
};

/** One honest line about the Desktop Audio Bridge, shared by every plugin screen. */
export function BridgeStatus({ state }: { state: BridgeState }) {
  const status = bridgeStatus(state);
  const hosting = state.capabilities.includes("host");
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="bridge-status">
      <span
        role="status"
        data-status={status}
        title={DETAIL[status]}
        className="inline-flex items-center gap-1.5 rounded-[4px] border border-border px-2 py-1 font-mono text-[10px] tracking-wider uppercase"
      >
        <span className={`size-2 shrink-0 rounded-full ${DOT[status]}`} aria-hidden="true" />
        Bridge: {BRIDGE_STATUS_LABEL[status]}
      </span>
      {status === "ready" && (
        <span className="text-[10px] text-muted-foreground">
          {hosting
            ? "Plugin loading available."
            : "Finds plugins only. Loading them and their sound is not built yet."}
        </span>
      )}
      {(status === "not-installed" || status === "incompatible") &&
        (BRIDGE_DOWNLOAD_URL ? (
          <a
            href={BRIDGE_DOWNLOAD_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary underline"
          >
            <Download className="size-3.5" />
            Download Desktop Audio Bridge
          </a>
        ) : (
          <span
            aria-disabled="true"
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"
          >
            <Download className="size-3.5" />
            Download Desktop Audio Bridge (not available yet)
          </span>
        ))}
    </div>
  );
}
