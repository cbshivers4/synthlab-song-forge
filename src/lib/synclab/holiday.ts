export type HolidayKind = "new-year" | "valentines" | "halloween" | "christmas" | "easter" | "national";

export type NationalHoliday = {
  date: string;
  name: string;
  countryCode: string;
  nationalHoliday: boolean;
  holidayTypes: string[];
};

/** Only nationwide public holidays, from the selected country's calendar. */
export function nationalHolidayForDate(date: Date, country: string, holidays: NationalHoliday[]) {
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const matches = holidays.filter((holiday) => {
    if (holiday.countryCode !== country || !holiday.nationalHoliday || !holiday.holidayTypes.includes("Public")) return false;
    const day = Date.parse(`${holiday.date}T00:00:00Z`);
    const distance = (day - today) / 86400000;
    return distance >= -1 && distance <= 3;
  }).sort((a, b) => Math.abs(Date.parse(a.date) - today) - Math.abs(Date.parse(b.date) - today));
  const holiday = matches[0];
  if (!holiday) return null;
  const name = holiday.name.toLowerCase();
  const kind: HolidayKind = /new year/.test(name) ? "new-year" : /christmas/.test(name) ? "christmas" : /easter|good friday/.test(name) ? "easter" : "national";
  return { kind, name: holiday.name };
}

/** Local-calendar holiday windows for the small seasonal logo accents. */
export function holidayForDate(date: Date): HolidayKind | null {
  const month = date.getMonth();
  const day = date.getDate();
  if ((month === 11 && day >= 27) || (month === 0 && day <= 3)) return "new-year";
  if (month === 11 && day >= 20) return "christmas";
  if (month === 1 && day >= 7 && day <= 14) return "valentines";
  if (month === 9 && day >= 24) return "halloween";
  return null;
}
