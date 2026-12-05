/** Pure maths for windows the user drags around the screen. */
export interface WindowOffset {
  x: number;
  y: number;
}

/** Part of a dragged window that always stays on screen, so it can be grabbed again. */
export const KEEP_VISIBLE = 96;
/** Height of the grab bar that must stay reachable at the bottom edge. */
export const KEEP_HEADER = 48;

/**
 * Next offset for a window dragged by (dx, dy) from `start`, where `box` is its on-screen box
 * when the drag began. The top never leaves the screen and a strip of the window stays visible
 * on every side.
 */
export function dragWindowOffset(
  start: WindowOffset,
  dx: number,
  dy: number,
  box: { left: number; top: number; width: number },
  view: { w: number; h: number },
): WindowOffset {
  const minLeft = Math.min(0, KEEP_VISIBLE - box.width);
  const maxLeft = Math.max(0, view.w - KEEP_VISIBLE);
  const maxTop = Math.max(0, view.h - KEEP_HEADER);
  const left = Math.min(maxLeft, Math.max(minLeft, box.left + dx));
  const top = Math.min(maxTop, Math.max(0, box.top + dy));
  return { x: start.x + (left - box.left), y: start.y + (top - box.top) };
}
