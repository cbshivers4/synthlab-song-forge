/** Optional tap vibration on the phone: a device-only preference, off unless the user turns it on. */
const KEY = "synclab.phone.haptics";

export function hapticsOn(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setHaptics(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    /* storage blocked */
  }
}

/** True when this phone's browser can vibrate at all (iPhone Safari cannot). */
export const hapticsSupported = () =>
  typeof navigator !== "undefined" && typeof navigator.vibrate === "function";

export function haptic(ms = 12) {
  if (hapticsSupported() && hapticsOn()) navigator.vibrate(ms);
}
