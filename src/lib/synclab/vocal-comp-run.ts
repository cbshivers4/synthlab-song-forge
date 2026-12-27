import type { CompSection, CompSource } from "./vocal-comp";

export function compInBackground(
  sources: CompSource[],
  sections: CompSection[],
  sampleRate: number,
  duration: number,
  join: number,
  signal: AbortSignal,
  progress: (p: number) => void,
): Promise<{ blob: Blob; peaks: number[] }> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("Comp cancelled"));
      return;
    }
    const worker = new Worker(new URL("./vocal-comp.worker.ts", import.meta.url), {
      type: "module",
    });
    const close = () => {
      worker.terminate();
      signal.removeEventListener("abort", abort);
    };
    const abort = () => {
      close();
      reject(new Error("Comp cancelled"));
    };
    signal.addEventListener("abort", abort, { once: true });
    worker.onerror = (e) => {
      close();
      reject(new Error(e.message || "This browser could not render the comp."));
    };
    worker.onmessage = (
      e: MessageEvent<{
        type: string;
        p?: number;
        blob?: Blob;
        peaks?: number[];
        message?: string;
      }>,
    ) => {
      if (e.data.type === "progress") progress(e.data.p ?? 0);
      else {
        close();
        if (e.data.type === "done" && e.data.blob && e.data.peaks)
          resolve({ blob: e.data.blob, peaks: e.data.peaks });
        else reject(new Error(e.data.message ?? "Comp could not be rendered."));
      }
    };
    try {
      worker.postMessage(
        { sources, sections, sampleRate, duration, join },
        sources.flatMap((s) => s.channels.map((c) => c.buffer as ArrayBuffer)),
      );
    } catch (error) {
      close();
      reject(error);
    }
  });
}
