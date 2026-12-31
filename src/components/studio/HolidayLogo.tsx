import { useState, type CSSProperties, type ReactNode } from "react";
import {
  Gift,
  Ghost,
  Heart,
  Moon,
  PartyPopper,
  Snowflake,
  Sparkles,
  Star,
  TreePine,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { type HolidayKind } from "@/lib/synclab/holiday";
import { HOLIDAY_COUNTRIES, setHolidayCountry, useHolidayCalendar } from "@/lib/synclab/holiday-calendar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const HOLIDAY_ICONS: Record<HolidayKind, readonly [LucideIcon, LucideIcon, LucideIcon]> = {
  "new-year": [PartyPopper, Sparkles, Star],
  valentines: [Heart, Heart, Sparkles],
  halloween: [Ghost, Moon, Sparkles],
  christmas: [Gift, Snowflake, TreePine],
  easter: [Gift, Sparkles, Star],
  national: [PartyPopper, Star, Sparkles],
};

function HolidayParticles({ holiday, count }: { holiday: HolidayKind; count: number }) {
  const Icon = holiday === "christmas" ? Snowflake : holiday === "halloween" ? Ghost : HOLIDAY_ICONS[holiday][1];
  return (
    <span className="holiday-particles" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <Icon key={index} className="holiday-particle" style={{
          "--holiday-x": `${(index * 37 + 7) % 100}%`,
          "--holiday-delay": `${-index * 1.7}s`,
          "--holiday-duration": `${8 + index % 5}s`,
          "--holiday-particle-size": `${10 + index % 4 * 3}px`,
        } as CSSProperties} />
      ))}
    </span>
  );
}

/** Lightweight decorative motion only; no audio-clock or per-frame React work. */
export function HolidayAtmosphere() {
  const { holiday } = useHolidayCalendar();
  if (!holiday) return null;
  return (
    <div className="holiday-atmosphere" data-holiday={holiday.kind}>
      <HolidayParticles holiday={holiday.kind} count={14} />
    </div>
  );
}

export function HolidayCalendarControls() {
  const { country, holiday, unavailable, loading } = useHolidayCalendar();
  const [paused, setPaused] = useState(false);
  const names = new Intl.DisplayNames(["en"], { type: "region" });
  return (
    <div className="holiday-calendar-controls">
      <Select value={country} onValueChange={setHolidayCountry}>
        <SelectTrigger aria-label="Holiday country" className="w-44"><SelectValue placeholder="Choose holiday country" /></SelectTrigger>
        <SelectContent>{HOLIDAY_COUNTRIES.map((code) => <SelectItem key={code} value={code}>{names.of(code) ?? code}</SelectItem>)}</SelectContent>
      </Select>
      <span>{unavailable ? "Holiday calendar unavailable" : loading ? "Loading holidays…" : holiday?.name ?? "National holidays · check your country"}</span>
      {holiday && <button type="button" className="holiday-motion-toggle" onClick={() => {
        document.documentElement.setAttribute("data-holiday-paused", String(!paused));
        setPaused(!paused);
      }}>{paused ? "Resume holiday animation" : "Pause holiday animation"}</button>}
    </div>
  );
}

export function HolidayDecorations({
  holiday,
  className,
}: {
  holiday: HolidayKind;
  className?: string;
}) {
  const [First, Second, Third] = HOLIDAY_ICONS[holiday];
  return (
    <span
      className={cn("holiday-decorations", className)}
      data-holiday={holiday}
      aria-hidden="true"
    >
      <span className="holiday-decoration holiday-decoration-one">
        <First />
      </span>
      <span className="holiday-decoration holiday-decoration-two">
        <Second />
      </span>
      <span className="holiday-decoration holiday-decoration-three">
        <Third />
      </span>
      <HolidayParticles holiday={holiday} count={6} />
      {holiday === "christmas" && <span className="holiday-snowcap" />}
    </span>
  );
}

/** A shared logo frame: the date is read after mount so server and browser markup agree. */
export function HolidayLogo({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const { holiday } = useHolidayCalendar();
  return (
    <div className={cn("holiday-logo", className)} data-holiday={holiday?.kind}>
      {children}
      {holiday && <HolidayDecorations holiday={holiday.kind} />}
    </div>
  );
}
