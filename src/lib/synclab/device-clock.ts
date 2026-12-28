/** Display-only, device-local clock adjustment; never used by audio or account logic. */
const KEY = "synclab.deviceClockOffset";
const EVENT = "synclab:device-clock";
let cached: number | null = null;

export function clockOffset(): number {
  if (cached !== null) return cached;
  try {
    const value = Number(localStorage.getItem(KEY) ?? 0);
    cached = Number.isFinite(value) && Math.abs(value) < 3e14 ? value : 0;
  } catch {
    cached = 0;
  }
  return cached;
}

export const clockDate = (now: number, offset: number) => new Date(now + offset);

export function selectedClockOffset(date: string, time: string, now: number): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}(:\d{2})?$/.test(time)) return null;
  const selected = new Date(`${date}T${time}`);
  if (!Number.isFinite(selected.getTime())) return null;
  const [year, month, day] = date.split("-").map(Number);
  if (
    selected.getFullYear() !== year ||
    selected.getMonth() + 1 !== month ||
    selected.getDate() !== day
  )
    return null;
  return selected.getTime() - now;
}

export function setClockOffset(offset: number) {
  if (!Number.isFinite(offset) || Math.abs(offset) >= 3e14) return;
  cached = offset;
  try {
    localStorage.setItem(KEY, String(offset));
  } catch {
    /* Display still works when device storage is unavailable. */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function onClockChange(callback: () => void) {
  window.addEventListener(EVENT, callback);
  const storage = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) {
      cached = null;
      callback();
    }
  };
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", storage);
  };
}
