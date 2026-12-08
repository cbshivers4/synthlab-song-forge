/** Display-only ruler extension; never changes the saved song or its loop. */
export function rulerBars(songBars: number, phone: boolean) {
  return phone ? Math.max(1, songBars) : Math.max(220, songBars);
}
