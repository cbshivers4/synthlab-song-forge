import { useEffect, useRef, type ReactNode } from "react";
import { getEngine } from "@/lib/synclab/audio-engine";
import { subscribeMeterClock } from "@/lib/synclab/meter-clock";

export type MpcTone = "grey" | "orange" | "blue" | "red" | "green" | "dark";

/** One hardware button of the pad sampler unit: cap on top, printed second function underneath. */
export function MpcButton({
  label,
  sub,
  tone = "grey",
  lit,
  pressed,
  onClick,
  ariaLabel,
  title,
  disabled,
  children,
}: {
  label: ReactNode;
  /** printed under the cap: what the button does while SHIFT is on */
  sub?: string | undefined;
  tone?: MpcTone;
  /** the button's lamp is on */
  lit?: boolean | undefined;
  /** toggle state for assistive tech (omit for one-shot buttons) */
  pressed?: boolean | undefined;
  onClick: () => void;
  ariaLabel?: string | undefined;
  title?: string | undefined;
  disabled?: boolean | undefined;
  children?: ReactNode;
}) {
  return (
    <span className="mpc-btn-cell">
      <button
        type="button"
        className="mpc-btn"
        data-tone={tone}
        data-lit={lit ? "true" : undefined}
        aria-pressed={pressed}
        aria-label={ariaLabel}
        title={title}
        disabled={disabled}
        onClick={onClick}
      >
        {children ?? label}
      </button>
      <span className="mpc-btn-sub" aria-hidden="true">
        {sub ?? "\u00a0"}
      </span>
    </span>
  );
}

const LED_STEPS = [0.03, 0.12, 0.3, 0.7];

/** LED ladder fed by the pad channel's real level, written straight to the DOM at 20 fps. */
export function MpcMeter({ trackId }: { trackId: string | null }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const leds = Array.from(el.querySelectorAll<HTMLElement>("[data-led]"));
    const paint = (level: number) => {
      for (const led of leds) {
        const on = level >= (LED_STEPS[Number(led.dataset["led"])] ?? 1);
        if ((led.dataset["on"] === "true") !== on) led.dataset["on"] = on ? "true" : "false";
      }
    };
    if (!trackId) {
      paint(0);
      return;
    }
    return subscribeMeterClock(() => paint(getEngine().getTrackLevel(trackId)));
  }, [trackId]);
  return (
    <div ref={ref} className="mpc-meter" role="img" aria-label="Pad channel level">
      {[0, 1].map((col) => (
        <span key={col} className="mpc-meter-col">
          {[3, 2, 1, 0].map((n) => (
            <span key={n} data-led={n} data-on="false" data-hot={n === 3 ? "true" : undefined} />
          ))}
        </span>
      ))}
    </div>
  );
}
