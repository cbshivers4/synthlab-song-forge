import { describe, expect, it } from "vitest";
import { clockDate, selectedClockOffset } from "./device-clock";

describe("display-only clock", () => {
  it("sets the requested local date and time and keeps ticking", () => {
    const now = new Date(2026, 11, 28, 3, 0, 0).getTime();
    const offset = selectedClockOffset("2027-01-02", "14:35:20", now)!;
    expect(clockDate(now, offset).getTime()).toBe(new Date(2027, 0, 2, 14, 35, 20).getTime());
    expect(clockDate(now + 5000, offset).getSeconds()).toBe(25);
    expect(clockDate(now, 0).getTime()).toBe(now);
  });
  it("rejects invalid and empty dates rather than silently changing them", () => {
    for (const date of ["", "2027-02-30", "2027-13-01", "not a date"]) {
      expect(selectedClockOffset(date, "12:00", 0)).toBeNull();
    }
    expect(selectedClockOffset("2027-01-02", "25:00", 0)).toBeNull();
    expect(selectedClockOffset("2027-01-02", "", 0)).toBeNull();
  });
});
