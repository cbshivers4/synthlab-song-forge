/// <reference lib="webworker" />
import { renderVocalComp, type CompSection, type CompSource } from "./vocal-comp";
import { pcmWavBytes } from "./pcm-capture";
import { capturePeaks } from "./reverse-recording";

self.onmessage = (
  e: MessageEvent<{
    sources: CompSource[];
    sections: CompSection[];
    sampleRate: number;
    duration: number;
    join: number;
  }>,
) => {
  try {
    const { sources, sections, sampleRate, duration, join } = e.data;
    const channels = renderVocalComp(sources, sections, sampleRate, duration, join, (p) =>
      self.postMessage({ type: "progress", p: p * 0.8 }),
    );
    const left = channels[0]!,
      right = channels[1] ?? left;
    const peaks = capturePeaks({ left, right, sampleRate });
    const blob = new Blob([pcmWavBytes(channels, sampleRate, 24) as BlobPart], {
      type: "audio/wav",
    });
    self.postMessage({ type: "done", blob, peaks });
  } catch (error) {
    self.postMessage({
      type: "error",
      message: error instanceof Error ? error.message : "Comp could not be rendered.",
    });
  }
};
