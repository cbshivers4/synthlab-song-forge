import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { TimelineVScrollbar } from "./timeline/VScrollbar";

/** Touch screens of any size (tablets included), where browsers hide their own scroll bars. */
function useTouchScreen(enabled: boolean) {
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const mql = window.matchMedia("(pointer: coarse)");
    const onChange = () => setTouch(mql.matches);
    mql.addEventListener("change", onChange);
    onChange();
    return () => mql.removeEventListener("change", onChange);
  }, [enabled]);
  return enabled && touch;
}

/**
 * Reserve a scroll strip separate from the sound controls. Phones always get it; `touch` also
 * shows it on tablets, and `fill` lets the content take the full height before it scrolls.
 */
export function EffectScroll({
  children,
  className,
  touch = false,
  fill = false,
  label = "Scroll effects up and down",
  fitPhone: _fitPhone = false,
}: {
  children: ReactNode;
  className?: string;
  touch?: boolean;
  fill?: boolean;
  label?: string;
  /** Kept for callers; phone devices now show full size and scroll (owner, Dec 21). */
  fitPhone?: boolean;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const id = useId();
  const phone = useIsMobile();
  const tablet = useTouchScreen(touch);
  const bar = phone || tablet;
  return (
    <div
      className="effect-scroll relative flex min-h-0 flex-1 flex-col overflow-hidden"
      data-phone-scroll={phone || undefined}
      data-phone-full={phone || undefined}
      data-touch-scroll={tablet && !phone ? true : undefined}
    >
      <div
        ref={viewport}
        id={id}
        className={cn(
          "effect-scroll-body min-h-0 flex-1 overflow-y-auto overscroll-contain",
          className,
        )}
      >
        <div className={fill ? "flex h-full min-w-0 flex-col" : undefined}>{children}</div>
      </div>
      {bar && <TimelineVScrollbar scrollRef={viewport} controls={id} label={label} />}
    </div>
  );
}
