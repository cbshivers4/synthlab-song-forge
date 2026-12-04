/**
 * Which notes of a looping pattern start inside a slice of time, measured in steps.
 * `from`/`to` are absolute positions (they keep counting past the loop end), so a slice that
 * crosses the loop point returns the tail of one pass and the head of the next.
 * Returned `at` is the absolute position the note starts on.
 */
export function loopNotesInWindow<T extends { step: number }>(
  notes: readonly T[],
  loopSteps: number,
  from: number,
  to: number,
): { note: T; at: number }[] {
  if (!(loopSteps > 0) || !(to > from)) return [];
  const out: { note: T; at: number }[] = [];
  for (const note of notes) {
    if (note.step < 0 || note.step >= loopSteps) continue;
    let at = Math.ceil((from - note.step) / loopSteps - 1e-9) * loopSteps + note.step;
    for (; at < to; at += loopSteps) if (at >= from - 1e-9) out.push({ note, at });
  }
  return out.sort((a, b) => a.at - b.at);
}
