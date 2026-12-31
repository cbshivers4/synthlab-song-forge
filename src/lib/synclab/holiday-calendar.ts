import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { TEST_MODE } from "./test-mode";
import { holidayForDate, nationalHolidayForDate } from "./holiday";

export const HOLIDAY_COUNTRIES = "AD AG AI AL AM AO AR AT AU AW AX BA BB BD BE BF BG BH BI BJ BL BM BO BQ BR BS BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GT GW GY HK HN HR HT HU ID IE IM IQ IS IT JE JM JP KE KH KI KM KN KR KY KZ LC LI LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MN MP MQ MR MS MT MW MX MZ NA NC NE NF NG NI NL NO NR NU NZ PA PE PF PG PH PL PM PN PR PT PW PY RO RS RU RW SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TK TN TO TR TT TV TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS YE ZA ZM ZW".split(" ");
const schema = z.array(z.object({
  date: z.string(), name: z.string(), countryCode: z.string(),
  nationalHoliday: z.boolean(), holidayTypes: z.array(z.string()),
}));
const KEY = "synclab.holiday-country";

export function setHolidayCountry(country: string) {
  if (!HOLIDAY_COUNTRIES.includes(country)) return;
  try { localStorage.setItem(KEY, country); } catch { /* Device preferences may be unavailable. */ }
  window.dispatchEvent(new CustomEvent("synclab:holiday-country", { detail: country }));
}

export function useHolidayCalendar() {
  const [country, setCountry] = useState("");
  const [date, setDate] = useState<Date | null>(null);
  useEffect(() => {
    setDate(new Date());
    let saved = "";
    try { saved = localStorage.getItem(KEY) ?? ""; } catch { /* No persistence required. */ }
    const region = new Intl.Locale(navigator.language).region ?? "";
    setCountry(HOLIDAY_COUNTRIES.includes(saved) ? saved : HOLIDAY_COUNTRIES.includes(region) ? region : "");
    const change = (event: Event) => setCountry(String((event as CustomEvent<string>).detail));
    window.addEventListener("synclab:holiday-country", change);
    return () => window.removeEventListener("synclab:holiday-country", change);
  }, []);
  const year = date?.getFullYear() ?? 0;
  const query = useQuery({
    queryKey: ["national-holidays", country, year],
    enabled: !!country && !!date && !TEST_MODE,
    staleTime: 86400000,
    retry: false,
    queryFn: async ({ signal }) => {
      const years = date?.getMonth() === 11 ? [year, year + 1] : [year];
      const results = await Promise.all(years.map(async (value) => {
        const response = await fetch(`https://nagerholidays.com/api/v4/Holidays/${country}/${value}`, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
        if (!response.ok) throw new Error("Holiday calendar unavailable");
        return schema.parse(await response.json());
      }));
      return results.flat();
    },
  });
  const holiday = date ? TEST_MODE ? (() => {
    const kind = holidayForDate(date);
    return kind ? { kind, name: "Test holiday" } : null;
  })() : nationalHolidayForDate(date, country, query.data ?? []) : null;
  return { country, holiday, unavailable: query.isError, loading: query.isFetching };
}