import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { startControlColors } from "@/lib/synclab/control-colors";
import { PortalHostProvider } from "@/components/ui/portal-host";
import { installControlTips } from "@/lib/control-tip";

/** Panels that can be popped out into their own window (e.g. a second monitor), in menu order. */
export const DETACHABLE = [
  { id: "mixer", label: "Mixer", size: "width=1320,height=560" },
  { id: "piano", label: "Piano roll / drum roll", size: "width=1280,height=760" },
  { id: "drums", label: "Drum Machine", size: "width=1200,height=720" },
  { id: "synth", label: "Synth", size: "width=1100,height=760" },
  { id: "pads", label: "Pad Sampler", size: "width=1100,height=780" },
  { id: "keys", label: "Keyboard", size: "width=1200,height=380" },
  { id: "plugins", label: "Effects rack", size: "width=1200,height=760" },
  { id: "mastering", label: "Mastering", size: "width=1200,height=800" },
  { id: "dj", label: "DJ Decks", size: "width=1320,height=860" },
  { id: "reel-recorder", label: "Tape & CD Recorder", size: "width=1200,height=820" },
  { id: "video-sampler", label: "Video Sampler", size: "width=1200,height=820" },
  { id: "live", label: "Live View", size: "width=1200,height=800" },
  { id: "looper", label: "Live Looper", size: "width=920,height=780" },
  { id: "drummer", label: "Live Drummer", size: "width=1100,height=800" },
  { id: "livekeys", label: "Live Keys", size: "width=1100,height=800" },
  { id: "bassgen", label: "Melody Generator", size: "width=1100,height=800" },
  { id: "amprig", label: "Amps & Pedals", size: "width=1200,height=800" },
] as const;
export type DetachId = (typeof DETACHABLE)[number]["id"];
export const isDetachable = (id: string | null): id is DetachId =>
  DETACHABLE.some((d) => d.id === id);

let detached: DetachId[] = [];
const pendingWindows = new Map<DetachId, Window>();
const closingTimers = new Map<DetachId, number>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export const setDetached = (id: DetachId, on: boolean, opened?: Window) => {
  if (opened) pendingWindows.set(id, opened);
  const has = detached.includes(id);
  if (on === has) return;
  detached = on ? [...detached, id] : detached.filter((d) => d !== id);
  emit();
};
/** Must be called directly from a click; opening in an effect is blocked by Safari and Chrome. */
export function popOutPanel(id: DetachId): boolean {
  if (detached.includes(id)) {
    pendingWindows.get(id)?.focus();
    return true;
  }
  const opened = window.open(
    "",
    `synclab-${id}`,
    `${DETACHABLE.find((d) => d.id === id)!.size},resizable=yes`,
  );
  if (!opened) return false;
  setDetached(id, true, opened);
  return true;
}
const EMPTY: DetachId[] = [];
export function useDetached() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => detached,
    () => EMPTY,
  );
}

/** Preset window sizes (percent of the screen) offered in the popup header. */
const PRESETS = [
  { label: "S", w: 0.45, h: 0.45 },
  { label: "M", w: 0.65, h: 0.65 },
  { label: "L", w: 0.85, h: 0.85 },
  { label: "FULL", w: 1, h: 1 },
] as const;

/**
 * Renders children into a real browser/desktop window, so it can be dragged to
 * another monitor. React context survives the portal, so studio state and audio
 * stay live. Typing keys pressed in the popup are forwarded to the studio.
 */
export function DetachedWindow({
  id,
  title,
  onClose,
  children,
}: {
  id: DetachId;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const [container, setContainer] = useState<HTMLElement | null>(null);
  const [winRef, setWinRef] = useState<Window | null>(null);

  useEffect(() => {
    const previousClose = closingTimers.get(id);
    if (previousClose !== undefined) {
      window.clearTimeout(previousClose);
      closingTimers.delete(id);
    }
    const win = pendingWindows.get(id);
    if (!win) {
      onClose();
      return;
    }
    win.document.title = `SYNCLAB — ${title}`;
    win.document.head.innerHTML = "";
    win.document.body.innerHTML = "";
    document.querySelectorAll("link[rel='stylesheet'], style").forEach((node) => {
      win.document.head.appendChild(node.cloneNode(true));
    });
    // keep knob/slider/front-panel colour changes live in the popped-out window too
    const stopControlColors = startControlColors(win.document);
    win.document.documentElement.className = document.documentElement.className;
    win.document.documentElement.style.cssText = document.documentElement.style.cssText;
    win.document.body.className = "bg-background text-foreground";
    win.document.body.style.margin = "0";
    const root = win.document.createElement("div");
    root.style.height = "100vh";
    root.style.overflow = "auto";
    win.document.body.appendChild(root);
    win.focus();
    // Name controls and show knob/slider values in this window too.
    const stopControlTips = installControlTips(win.document);
    setContainer(root);
    setWinRef(win);

    // Forward typing keys so the computer keyboard still plays notes while the popup is focused.
    const forward = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (
        t &&
        (t.tagName === "INPUT" ||
          t.tagName === "TEXTAREA" ||
          t.tagName === "SELECT" ||
          t.isContentEditable)
      )
        return;
      window.dispatchEvent(new KeyboardEvent(e.type, e));
    };
    win.addEventListener("keydown", forward);
    win.addEventListener("keyup", forward);
    // Drags that finish on a page-wide listener (note editors, rulers) must hear moves and
    // releases made in this window; positions are already relative to this window's content.
    const forwardPointer = (e: PointerEvent) => document.dispatchEvent(new PointerEvent(e.type, e));
    for (const type of ["pointermove", "pointerup", "pointercancel"] as const)
      win.addEventListener(type, forwardPointer);

    const poll = window.setInterval(() => {
      if (win.closed) {
        window.clearInterval(poll);
        onClose();
      }
    }, 400);
    const closeChild = () => win.close();
    window.addEventListener("beforeunload", closeChild);
    return () => {
      window.clearInterval(poll);
      stopControlColors();
      stopControlTips();
      window.removeEventListener("beforeunload", closeChild);
      // React Strict Mode replays effects in development. Defer closing so its
      // immediate second setup can reuse the same native/browser window.
      const timer = window.setTimeout(() => {
        if (!win.closed) win.close();
        if (pendingWindows.get(id) === win) pendingWindows.delete(id);
        closingTimers.delete(id);
      }, 0);
      closingTimers.set(id, timer);
      setContainer(null);
      setWinRef(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resizeTo = (wFrac: number, hFrac: number) => {
    if (!winRef || winRef.closed) return;
    const w = Math.round(winRef.screen.availWidth * wFrac);
    const h = Math.round(winRef.screen.availHeight * hFrac);
    winRef.resizeTo(w, h);
  };

  return container
    ? createPortal(
        <PortalHostProvider value={container.ownerDocument.body}>
          <div className="flex h-full flex-col">
            <div className="detached-window-handle flex shrink-0 items-center gap-1 border-b border-border bg-card px-2 py-1">
              <span className="mr-auto text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                {title}
              </span>
              <span className="text-[9px] uppercase tracking-wider text-muted-foreground">
                Size
              </span>
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="detached-window-control rounded border border-border px-1.5 py-0.5 text-[9px] font-semibold text-muted-foreground hover:bg-accent hover:text-foreground"
                  onClick={() => resizeTo(p.w, p.h)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="min-h-0 flex-1 overflow-auto">{children}</div>
          </div>
        </PortalHostProvider>,
        container,
      )
    : null;
}
