import { afterEach, describe, expect, it, vi } from "vitest";
import { installControlTips } from "./control-tip";
import { setPlayStep } from "./synclab/playhead";

vi.mock("./synclab/canvas-point", () => ({ sidewaysCanvas: () => false }));

// Minimal DOM fixture: exercises delegated input, timers and playhead subscriptions.
function fixture() {
  const handlers = new Map<string, (e: unknown) => void>();
  const elements: ReturnType<typeof element>[] = [];
  const doc = {
    defaultView: {
      performance: { now: () => Date.now() },
      innerWidth: 1280,
      innerHeight: 1800,
      setTimeout,
      clearTimeout,
      MutationObserver: class {
        observe() {}
        disconnect() {}
      },
      addEventListener() {},
      removeEventListener() {},
    },
    createElement: () => {
      const el = element();
      elements.push(el);
      return el;
    },
    body: { appendChild() {} },
    documentElement: { addEventListener() {}, removeEventListener() {} },
    addEventListener: (type: string, cb: (e: unknown) => void) => handlers.set(type, cb),
    removeEventListener: (type: string) => handlers.delete(type),
  };
  function element(attrs: Record<string, string> = {}) {
    const classes = new Set<string>();
    return {
      ownerDocument: doc,
      nodeType: 1,
      tagName: "BUTTON",
      isConnected: true,
      hidden: true,
      firstChild: null,
      textContent: "",
      offsetWidth: 100,
      offsetHeight: 30,
      style: { setProperty() {}, left: "", top: "" },
      classList: {
        contains: (s: string) => classes.has(s),
        toggle: (s: string, on: boolean) => (on ? classes.add(s) : classes.delete(s)),
      },
      append() {},
      remove() {},
      querySelector: () => null,
      getAttribute: (key: string) => attrs[key] ?? null,
      hasAttribute: (key: string) => key in attrs,
      setAttribute: (key: string, value: string) => {
        attrs[key] = value;
      },
      removeAttribute: (key: string) => {
        delete attrs[key];
      },
      getBoundingClientRect: () => ({ left: 100, right: 200, top: 100, bottom: 130 }),
      closest(selector: string) {
        return selector.includes("data-no-tip") ? null : this;
      },
      matches: () => true,
    };
  }
  vi.stubGlobal("document", doc);
  const uninstall = installControlTips(doc as unknown as Document);
  const tip = elements[0]!;
  const hover = (el: ReturnType<typeof element>) => {
    handlers.get("pointerover")?.({ pointerType: "mouse", target: el });
    vi.advanceTimersByTime(350);
  };
  return { element, tip, elements, handlers, hover, uninstall };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("control tips during playback", () => {
  it("hides hover labels while steps advance and allows them again after playback", () => {
    vi.useFakeTimers();
    const f = fixture();
    try {
      f.hover(f.element({ "aria-label": "Play" }));
      expect(f.tip.hidden).toBe(false);
      setPlayStep(1001);
      vi.advanceTimersByTime(100);
      setPlayStep(1002);
      expect(f.tip.hidden).toBe(true);
      f.hover(f.element({ "aria-label": "Stop" }));
      expect(f.tip.hidden).toBe(true);
      vi.advanceTimersByTime(501);
      f.hover(f.element({ "aria-label": "Play" }));
      expect(f.tip.hidden).toBe(false);
    } finally {
      f.uninstall();
    }
  });

  it("retains knob value readouts while music plays and removes its subscription on exit", () => {
    vi.useFakeTimers();
    const f = fixture();
    try {
      setPlayStep(2001);
      vi.advanceTimersByTime(100);
      setPlayStep(2002);
      const knob = f.element({
        role: "slider",
        "aria-label": "Mix",
        "aria-valuenow": "0.42",
        "aria-valuemin": "0",
        "aria-valuemax": "1",
      });
      f.handlers.get("pointerdown")?.({ target: knob });
      expect(f.tip.hidden).toBe(false);
      expect(f.elements[3]?.textContent).toBe("42%");
      vi.advanceTimersByTime(100);
      setPlayStep(2003);
      expect(f.tip.hidden).toBe(false);
    } finally {
      f.uninstall();
    }
    expect(f.tip.hidden).toBe(true);
    setPlayStep(2004);
    expect(f.tip.hidden).toBe(true);
  });
});
