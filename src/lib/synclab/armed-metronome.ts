/** Idle tempo guide: the audio clock owns timing, not screen refreshes. */
export function startArmedMetronome(
  now: () => number,
  click: (accent: boolean, when: number) => (() => void) | void,
  bpm: number,
  beatsPerBar: number,
): () => void {
  const beatSeconds = 60 / Math.max(1, bpm);
  const meter = Math.max(1, Math.round(beatsPerBar));
  let next = now() + 0.02;
  let beat = 0;
  let pending: { until: number; cancel: () => void }[] = [];
  const pump = () => {
    const time = now();
    pending = pending.filter((c) => c.until > time);
    // Never bunch missed clicks together after a busy screen.
    while (next < time - 0.02) {
      next += beatSeconds;
      beat++;
    }
    while (next < time + 0.12) {
      const cancel = click(beat % meter === 0, next);
      if (cancel) pending.push({ until: next + 0.2, cancel });
      next += beatSeconds;
      beat++;
    }
  };
  pump();
  const timer = globalThis.setInterval(pump, 25);
  return () => {
    globalThis.clearInterval(timer);
    pending.forEach((c) => c.cancel());
    pending = [];
  };
}