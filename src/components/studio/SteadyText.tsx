import type { CSSProperties } from "react";

/**
 * A readout that changes many times a second (a knob's number, the song position). It keeps its
 * own measured box, sized by its character count, so new digits are drawn on their own. Without
 * it every change made the browser measure — and restyle — the whole panel around the readout,
 * which is what held up the song clock and the playhead while a control was moving.
 *
 * Where the browser can't do this (see the @supports rule for .steady-text) it is a plain span.
 */
export function SteadyText({ text, minCh = 0 }: { text: string; minCh?: number }) {
  return (
    <span
      className="steady-text"
      style={{ "--steady-ch": Math.max(minCh, text.length) } as CSSProperties}
    >
      {text}
    </span>
  );
}
