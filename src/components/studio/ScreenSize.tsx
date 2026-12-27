import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  beginScreenSizeDrag,
  endScreenSizeDrag,
  draggedScreenSize,
  setScreenSize,
  useScreenSize,
} from "@/lib/synclab/screen-size";

export function ScreenSize() {
  const size = useScreenSize();
  const section = useRef<HTMLElement>(null);
  const gesture = useRef<{ x: number; value: number; width: number } | null>(null);
  const [held, setHeld] = useState<{
    left: number;
    top: number;
    width: number;
    height: number;
    zoom: number;
  } | null>(null);
  return (
    <div style={held ? { height: held.height / held.zoom } : undefined}>
      <section
        ref={section}
        className="panel p-3"
        style={
          held
            ? {
                position: "fixed",
                left: `calc(${held.left}px / var(--desktop-screen-zoom, 1))`,
                top: `calc(${held.top}px / var(--desktop-screen-zoom, 1))`,
                width: held.width / held.zoom,
                transform: `scale(calc(${held.zoom} / var(--desktop-screen-zoom, 1)))`,
                transformOrigin: "0 0",
                zIndex: 1000,
              }
            : undefined
        }
      >
        <h2 className="font-semibold">App screen size</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Fit the whole studio to your monitor. Smaller shows more tracks and controls; larger makes
          everything easier to read. This computer only.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            disabled={size <= 75}
            onClick={() => setScreenSize(size - 5)}
            aria-label="Smaller app screen"
          >
            −
          </Button>
          <label className="flex items-center gap-3">
            Size
            <input
              type="range"
              aria-label="App screen size"
              min={75}
              max={150}
              step={5}
              value={size}
              style={{ touchAction: "none" }}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const bounds = section.current?.getBoundingClientRect();
                if (!bounds) return;
                e.preventDefault();
                e.currentTarget.focus({ preventScroll: true });
                e.currentTarget.setPointerCapture(e.pointerId);
                beginScreenSizeDrag(section.current ?? undefined);
                const zoom = Number(document.body.style.zoom) || 1;
                const inset = 8 * zoom;
                const width = Math.max(1, rect.width - 2 * inset);
                const clicked = draggedScreenSize(75, e.clientX - rect.left - inset, width);
                const thumbX = rect.left + inset + ((size - 75) / 75) * width;
                const value = Math.abs(e.clientX - thumbX) <= 12 * zoom ? size : clicked;
                gesture.current = { x: e.clientX, value, width };
                setHeld({
                  left: bounds.left,
                  top: bounds.top,
                  width: bounds.width,
                  height: bounds.height,
                  zoom,
                });
                setScreenSize(value);
              }}
              onPointerMove={(e) => {
                const drag = gesture.current;
                if (drag)
                  setScreenSize(draggedScreenSize(drag.value, e.clientX - drag.x, drag.width));
              }}
              onLostPointerCapture={() => {
                endScreenSizeDrag();
                gesture.current = null;
                setHeld(null);
              }}
              onPointerUp={(e) => {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }}
              onPointerCancel={() => {
                endScreenSizeDrag();
                gesture.current = null;
                setHeld(null);
              }}
              onKeyDown={(e) => {
                if (
                  [
                    "ArrowLeft",
                    "ArrowRight",
                    "ArrowUp",
                    "ArrowDown",
                    "Home",
                    "End",
                    "PageUp",
                    "PageDown",
                  ].includes(e.key)
                ) {
                  e.stopPropagation();
                }
              }}
              onChange={(e) => setScreenSize(Number(e.target.value))}
            />
            <output className="w-12 font-mono tabular-nums">{size}%</output>
          </label>
          <Button
            variant="outline"
            disabled={size >= 150}
            onClick={() => setScreenSize(size + 5)}
            aria-label="Larger app screen"
          >
            +
          </Button>
          <Button variant="secondary" onClick={() => setScreenSize(100)}>
            Reset to 100%
          </Button>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Drag to preview the size; release to fit the workspace. Also in View → App screen size.
          Timeline zoom remains separate.
        </p>
      </section>
    </div>
  );
}
