import { describe, expect, it } from "vitest";
import { holidayForDate, nationalHolidayForDate, type NationalHoliday } from "./holiday";

describe("country-based major holidays", () => {
  const national: NationalHoliday = { date: "2027-07-04", name: "Independence Day", countryCode: "US", nationalHoliday: true, holidayTypes: ["Public"] };
  it("shows the country's national public holiday near its date", () => {
    expect(nationalHolidayForDate(new Date(2027, 6, 4), "US", [national])).toEqual({ kind: "national", name: "Independence Day" });
    expect(nationalHolidayForDate(new Date(2027, 6, 4), "CA", [national])).toBeNull();
  });
  it("excludes regional and optional observances", () => {
    expect(nationalHolidayForDate(new Date(2027, 6, 4), "US", [{ ...national, nationalHoliday: false }])).toBeNull();
    expect(nationalHolidayForDate(new Date(2027, 6, 4), "US", [{ ...national, holidayTypes: ["Observance"] }])).toBeNull();
  });
  it("stays undecorated away from the holiday and when no calendar is available", () => {
    expect(nationalHolidayForDate(new Date(2027, 6, 10), "US", [national])).toBeNull();
    expect(nationalHolidayForDate(new Date(2027, 6, 4), "US", [])).toBeNull();
  });
});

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
