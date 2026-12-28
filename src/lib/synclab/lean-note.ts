/** Notes up to this long are rebuilt soon enough for a sound edit to be heard on the next one. */
export const LEAN_NOTE_SECONDS = 2;

/**
 * True for a short note that is not being held: it can leave out parts of the synth voice that
 * make no sound (switched-off oscillators and LFOs, zero noise). Held keys and long notes keep
 * every part so switching an oscillator on is heard on the note already sounding.
 */
export function leanSequencedNote(duration: number, held: boolean): boolean {
  return !held && duration <= LEAN_NOTE_SECONDS;
}
