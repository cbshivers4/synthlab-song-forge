import { useEffect, useState } from "react";
import { subscribeMeterClock } from "./meter-clock";

// Display only: published from the heard step, never written back into the song.
let positions: ReadonlyMap<string, number> = new Map();

export function showMotorFaders(next: ReadonlyMap<string, number>) {
  positions = next;
}

export function motorFaderValue(id: string): number | undefined {
  return positions.get(id);
}

export function clearMotorFaders() {
  positions = new Map();
}

/** Only the fader redraws, at the same 20 fps as the mixer displays. */
export function useMotorFader(id: string) {
  const [value, setValue] = useState<number | undefined>();
  useEffect(() => subscribeMeterClock(() => setValue(motorFaderValue(id))), [id]);
  return value;
}