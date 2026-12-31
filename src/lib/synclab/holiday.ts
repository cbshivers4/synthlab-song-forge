export type HolidayKind = "new-year" | "valentines" | "halloween" | "christmas";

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
