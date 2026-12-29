/**
 * Separate Stems state, kept outside the panel so the loaded song and the separated parts are
 * still there after switching tools. Separation itself runs on this device (stems.ts).
 */
import { useSyncExternalStore } from "react";
import { decodeAudioFile } from "@/lib/synclab/aiff-decode";

export type StemResult = {
  id: string;
  label: string;
  url: string;
  peaks: number[];
  duration: number;
  added: boolean;
};
export type StemSource = { name: string; buffer: AudioBuffer; start: number };

export type StemJobState = {
  source: StemSource | null;
  busy: string | null;
  progress: number | null;
  results: StemResult[];
  /** name of the song the results came from */
  resultName: string | null;
  resultStart: number;
};

let state: StemJobState = {
  source: null,
  busy: null,
  progress: null,
  results: [],
  resultName: null,
  resultStart: 0,
};
const listeners = new Set<() => void>();
export const stemJob = {
  get: () => state,
  set(patch: Partial<StemJobState>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
export const useStemJob = () => useSyncExternalStore(stemJob.subscribe, stemJob.get, stemJob.get);

export const clearResults = () => {
  for (const r of state.results) if (!r.added) URL.revokeObjectURL(r.url);
  stemJob.set({ results: [] });
};
export const markAdded = (id: string) =>
  stemJob.set({ results: state.results.map((x) => (x.id === id ? { ...x, added: true } : x)) });

export const decodeBytes = async (data: ArrayBuffer) => {
  const ctx = new AudioContext();
  try {
    return await decodeAudioFile(ctx, data);
  } finally {
    void ctx.close();
  }
};
