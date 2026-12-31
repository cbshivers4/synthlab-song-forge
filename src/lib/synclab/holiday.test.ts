import { describe, expect, it } from "vitest";
import { holidayForDate } from "./holiday";

describe("holiday logo calendar", () => {
  it("uses New Year around the turn of the year", () => {
    expect(holidayForDate(new Date(2026, 11, 31))).toBe("new-year");
    expect(holidayForDate(new Date(2027, 0, 1))).toBe("new-year");
    expect(holidayForDate(new Date(2027, 0, 4))).toBeNull();
  });

  it("uses the Christmas, Valentine and Halloween windows", () => {
    expect(holidayForDate(new Date(2026, 11, 25))).toBe("christmas");
    expect(holidayForDate(new Date(2027, 1, 14))).toBe("valentines");
    expect(holidayForDate(new Date(2026, 9, 31))).toBe("halloween");
  });

  it("leaves ordinary dates undecorated", () => {
    expect(holidayForDate(new Date(2026, 5, 15))).toBeNull();
    expect(holidayForDate(new Date(2026, 11, 19))).toBeNull();
  });
});
