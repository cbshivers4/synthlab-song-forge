import { useCallback, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { canvasPoint, canvasRect, sidewaysCanvas } from "@/lib/synclab/canvas-point";
import { dragWindowOffset, type WindowOffset } from "@/lib/synclab/window-drag";

/** Where each window was left this session, so reopening it puts it back there. */
const remembered = new Map<string, WindowOffset>();
const CENTRE: WindowOffset = { x: 0, y: 0 };
const viewport = () =>
  sidewaysCanvas()
    ? { w: window.innerHeight, h: window.innerWidth }
    : { w: window.innerWidth, h: window.innerHeight };
const place = (o: WindowOffset): CSSProperties =>
  o.x === 0 && o.y === 0 ? {} : { left: `calc(50% + ${o.x}px)`, top: `calc(50% + ${o.y}px)` };

/**
 * Lets a centred dialog be dragged by its header. The window follows the pointer through direct
 * style writes (no React work per move, so playback is never starved) and commits once on release.
 * Double-click the header to send it back to the centre.
 */
export function useMovableWindow(id: string) {
  const [offset, setOffset] = useState<WindowOffset>(() => remembered.get(id) ?? CENTRE);
  const live = useRef(offset);
  const drag = useRef<{
    point: { x: number; y: number };
    start: WindowOffset;
    box: { left: number; top: number; width: number };
    win: HTMLElement;
  } | null>(null);
  const commit = useCallback(
    (next: WindowOffset) => {
      live.current = next;
      remembered.set(id, next);
      setOffset(next);
    },
    [id],
  );
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    const target = e.target;
    if (
      !(target instanceof Element) ||
      target.closest('button,input,select,a,[role="button"],[role="slider"]')
    )
      return;
    const win = e.currentTarget.closest<HTMLElement>('[role="dialog"]');
    if (!win) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      point: canvasPoint(e.clientX, e.clientY),
      start: live.current,
      box: canvasRect(win),
      win,
    };
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d) return;
    const point = canvasPoint(e.clientX, e.clientY);
    const next = dragWindowOffset(
      d.start,
      point.x - d.point.x,
      point.y - d.point.y,
      d.box,
      viewport(),
    );
    live.current = next;
    d.win.style.left = `calc(50% + ${next.x}px)`;
    d.win.style.top = `calc(50% + ${next.y}px)`;
  };
  const end = () => {
    if (!drag.current) return;
    drag.current = null;
    commit(live.current);
  };
  return {
    style: place(offset),
    handle: {
      onPointerDown,
      onPointerMove,
      onPointerUp: end,
      onPointerCancel: end,
      onLostPointerCapture: end,
      onDoubleClick: (e: { target: EventTarget }) => {
        if (e.target instanceof Element && e.target.closest("button")) return;
        commit(CENTRE);
      },
    },
  };
}
