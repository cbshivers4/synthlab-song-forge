import { useEffect, useState, type ReactNode } from "react";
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
import { holidayForDate, type HolidayKind } from "@/lib/synclab/holiday";

const HOLIDAY_ICONS: Record<HolidayKind, readonly [LucideIcon, LucideIcon, LucideIcon]> = {
  "new-year": [PartyPopper, Sparkles, Star],
  valentines: [Heart, Heart, Sparkles],
  halloween: [Ghost, Moon, Sparkles],
  christmas: [Gift, Snowflake, TreePine],
};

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
  const [holiday, setHoliday] = useState<HolidayKind | null>(null);
  useEffect(() => setHoliday(holidayForDate(new Date())), []);
  return (
    <div className={cn("holiday-logo", className)} data-holiday={holiday ?? undefined}>
      {children}
      {holiday && <HolidayDecorations holiday={holiday} />}
    </div>
  );
}
