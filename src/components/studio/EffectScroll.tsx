import { useId, useRef, type ReactNode } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { TimelineVScrollbar } from "./timeline/VScrollbar";

/** Reserve a phone-only scroll strip, separate from the effect's sound controls. */
export function EffectScroll({ children, className }: { children: ReactNode; className?: string }) {
  const viewport = useRef<HTMLDivElement>(null);
  const id = useId();
  const phone = useIsMobile();
  return (
    <div
      className="effect-scroll relative flex min-h-0 flex-1 flex-col overflow-hidden"
      data-phone-scroll={phone || undefined}
    >
      <div
        ref={viewport}
        id={id}
        className={cn(
          "effect-scroll-body min-h-0 flex-1 overflow-y-auto overscroll-contain",
          className,
        )}
      >
        <div>{children}</div>
      </div>
      {phone && (
        <TimelineVScrollbar scrollRef={viewport} controls={id} label="Scroll effects up and down" />
      )}
    </div>
  );
}
