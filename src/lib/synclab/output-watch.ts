import { toast } from "sonner";
import { getOutputDevice } from "./mic";

/**
 * What to do when audio hardware changes. A context routed to an output that
 * was unplugged keeps rendering (meters move) into nothing, so it must fall
 * back to the system output; when the chosen device returns, route back to it.
 * `outputs` holds the ids the browser reports; an empty list means ids are
 * hidden (no permission), which proves nothing, so nothing changes.
 */
export function outputFallback(
  saved: string | null,
  current: string,
  outputs: readonly string[],
): "default" | "restore" | null {
  if (!outputs.length) return null;
  if (current && current !== "default" && !outputs.includes(current)) return "default";
  if (saved && !current && outputs.includes(saved)) return "restore";
  return null;
}

type SinkContext = AudioContext & {
  sinkId?: string | { type: string };
  setSinkId?: (id: string) => Promise<void>;
};

/** Keep the live context on an output that exists. Call once per context. */
export function watchOutput(ctx: AudioContext) {
  const sink = ctx as SinkContext;
  const md = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
  if (!sink.setSinkId || !md?.enumerateDevices) return;
  let busy = false;
  const check = async () => {
    if (busy) return;
    busy = true;
    try {
      const outputs = (await md.enumerateDevices())
        .filter((d) => d.kind === "audiooutput" && d.deviceId)
        .map((d) => d.deviceId);
      const current = typeof sink.sinkId === "string" ? sink.sinkId : "";
      const saved = getOutputDevice();
      const action = outputFallback(saved, current, outputs);
      if (action === "default") {
        await sink.setSinkId?.("");
        toast.warning("Your chosen sound output is gone", {
          description:
            "SYNCLAB is now playing through your computer's default output. Plug the device back in, or pick another under Settings → Output device.",
        });
      } else if (action === "restore" && saved) {
        await sink.setSinkId?.(saved);
      }
    } catch {
      /* the browser keeps its own routing */
    } finally {
      busy = false;
    }
  };
  md.addEventListener?.("devicechange", () => void check());
  // Chrome raises this on the context when its output device fails.
  ctx.addEventListener("error", () => void check());
  void check();
}
