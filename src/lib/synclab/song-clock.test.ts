import { expect, it } from "vitest";
import { activeSongClock, clearSongClock, setSongClock } from "./song-clock";

it("ending the song immediately clears the clock seen by song-following live tools", () => {
  setSongClock({ step: 63, time: 8, dur: 0.125 });
  expect(activeSongClock(8.13)?.step).toBe(63);
  clearSongClock();
  expect(activeSongClock(8.13)).toBeNull();
  // A new Play publishes a fresh clock, not the ended song's position.
  setSongClock({ step: 0, time: 10, dur: 0.125 });
  expect(activeSongClock(10)?.step).toBe(0);
  clearSongClock();
});
