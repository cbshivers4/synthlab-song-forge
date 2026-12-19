/** MIDI's full keyboard, displayed from treble at the top to bass at the bottom. */
export const PIANO_PITCHES = Array.from({ length: 128 }, (_, row) => 127 - row);

export function pianoPitchScroll(pitch: number, rowHeight: number, visibleRows: number) {
  const row = 127 - Math.max(0, Math.min(127, pitch));
  return Math.max(0, (row - Math.max(1, visibleRows) / 2) * rowHeight);
}
