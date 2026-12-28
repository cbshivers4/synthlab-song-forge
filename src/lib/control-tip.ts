/**
 * On-screen control label: resting a mouse pointer on any button, knob, slider, switch, tab, box
 * or titled item names it, and moving a knob or slider (mouse, finger, wheel or keys) shows how
 * much it is set to — panning reads "Left 35%" / "Right 35%" / "Center".
 *
 * One plain DOM element per document, written directly (no React state), so naming and value
 * readouts can never re-render the studio or interrupt playback.
 */
import { rotateSidewaysRect, sidewaysCanvas } from "@/lib/synclab/canvas-point";
import { subscribePlayStep } from "@/lib/synclab/playhead";
import { clip, stateWords, valueWords } from "@/lib/synclab/control-tip-text";

const TARGETS =
  'button, [role="button"], [role="slider"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"], [role="combobox"], [role="spinbutton"], a[href], input, select, textarea, summary, [title], [data-tip]';
const HOVER_DELAY_MS = 350;
const VALUE_LINGER_MS = 900;

type El = HTMLElement | SVGElement;
const isEl = (n: unknown): n is El =>
  !!n && typeof n === "object" && (n as Node).nodeType === 1 && "closest" in (n as object);

function kindOf(el: El): string {
  const role = el.getAttribute("role");
  const tag = el.tagName.toLowerCase();
  const type = (el.getAttribute("type") ?? "").toLowerCase();
  if (role === "slider") return el.classList.contains("hardware-knob-dial") ? "Knob" : "Slider";
  if (tag === "input" && type === "range") return "Slider";
  if (role === "switch" || role === "checkbox" || type === "checkbox") return "Switch";
  if (role === "radio" || type === "radio") return "Choice";
  if (role === "tab") return "Tab";
  if (role === "combobox" || tag === "select") return "Menu";
  if (tag === "input" && (type === "number" || role === "spinbutton")) return "Number box";
  if (tag === "input" && type === "file") return "File picker";
  if (tag === "input" || tag === "textarea") return "Text box";
  if (tag === "a") return "Link";
  if (tag === "button" || role === "button" || tag === "summary") {
    return el.getAttribute("aria-haspopup") ? "Menu button" : "Button";
  }
  return "";
}

function textOfIds(doc: Document, ids: string | null): string {
  if (!ids) return "";
  return ids
    .split(/\s+/)
    .map((id) => doc.getElementById(id)?.textContent ?? "")
    .join(" ");
}

/** The control's name, from what the app already says about it. */
function nameOf(el: El, savedTitle: string): string {
  const doc = el.ownerDocument;
  const own =
    el.getAttribute("data-tip") ||
    el.getAttribute("aria-label") ||
    textOfIds(doc, el.getAttribute("aria-labelledby"));
  if (own?.trim()) return clip(own);
  const field = el as HTMLInputElement;
  if ("labels" in field && field.labels?.length) {
    const t = field.labels[0]?.textContent;
    if (t?.trim()) return clip(t);
  }
  // A shared slider keeps its name on the wrapper around the thumb.
  if (el.getAttribute("role") === "slider") {
    const holder = el.parentElement?.closest("[aria-label], [title]");
    const t = holder?.getAttribute("aria-label") || holder?.getAttribute("title");
    if (t?.trim()) return clip(t);
    // Otherwise the short caption printed beside it (e.g. "Tempo", "Swing") names it.
    let box: HTMLElement | null = el.parentElement;
    for (let i = 0; box && i < 5; i++, box = box.parentElement) {
      const words = (box.innerText ?? "").replace(/\s+/g, " ").trim();
      if (words.length > 40) break;
      if (/[a-z]/i.test(words)) return clip(words);
    }
  }
  const text = (el as HTMLElement).innerText ?? el.textContent ?? "";
  if (text.trim()) return clip(text);
  const pic = el.querySelector("img[alt], svg[aria-label]");
  const alt = pic?.getAttribute("alt") || pic?.getAttribute("aria-label");
  if (alt?.trim()) return clip(alt);
  if (savedTitle.trim()) return clip(savedTitle);
  const hint = el.getAttribute("placeholder") || el.getAttribute("name");
  return hint?.trim() ? clip(hint) : "";
}

function sliderValue(el: El, name: string): string {
  const num = (attr: string) => {
    const raw = el.getAttribute(attr);
    if (raw === null || raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };
  const input = el.tagName === "INPUT" ? (el as HTMLInputElement) : null;
  return valueWords({
    label: name,
    text: el.getAttribute("aria-valuetext"),
    now: input ? Number(input.value) : num("aria-valuenow"),
    min: input ? (input.min === "" ? 0 : Number(input.min)) : num("aria-valuemin"),
    max: input ? (input.max === "" ? 100 : Number(input.max)) : num("aria-valuemax"),
  });
}

const isSlider = (el: El) =>
  el.getAttribute("role") === "slider" ||
  (el.tagName === "INPUT" && el.getAttribute("type") === "range");

/** The knob or slider a press belongs to, including presses on a shared slider's track. */
function sliderFrom(target: El): El | null {
  const direct = target.closest<El>('[role="slider"], input[type="range"]');
  if (direct) return direct;
  let node: Element | null = target;
  for (let i = 0; node && i < 4; i++, node = node.parentElement) {
    if (!node.hasAttribute("data-orientation")) continue;
    const thumb = node.querySelector<El>(
      ':scope > [role="slider"], :scope > span > [role="slider"]',
    );
    if (thumb) return thumb;
  }
  return null;
}

/**
 * Rewrites a label's words in place. Replacing the text node counts as adding an element to the
 * page, which makes the browser re-check its "contains…" style rules and restyle whole panels.
 */
function setWords(el: HTMLElement, words: string) {
  const node = el.firstChild;
  if (node && node.nodeType === 3 && !node.nextSibling) {
    if (node.nodeValue !== words) node.nodeValue = words;
  } else el.textContent = words;
}

const installed = new WeakSet<Document>();

/** Call once per document (the main page and each pop-out window). Returns an uninstaller. */
export function installControlTips(doc: Document = document): () => void {
  if (installed.has(doc)) return () => {};
  installed.add(doc);
  const win = doc.defaultView;
  if (!win) return () => {};
  const mainPage = doc === document;

  const tip = doc.createElement("div");
  tip.className = "control-tip";
  tip.setAttribute("aria-hidden", "true");
  tip.hidden = true;
  const nameEl = doc.createElement("span");
  nameEl.className = "control-tip-name";
  const valueBox = doc.createElement("span");
  valueBox.className = "control-tip-value";
  // The number sits in its own measured box (.steady-text), so a new value is drawn by itself.
  const valueEl = doc.createElement("span");
  valueEl.className = "steady-text";
  valueBox.append(valueEl);
  const noteEl = doc.createElement("span");
  noteEl.className = "control-tip-note";
  tip.append(nameEl, valueBox, noteEl);

  let current: El | null = null; // what the tip is about
  let hovered: El | null = null; // what the mouse rests on
  let dragging = false;
  let savedTitle = "";
  let showTimer = 0;
  let hideTimer = 0;
  let lastShown = 0;
  let shownName = "";
  // A value changing under the hand only rewrites the number: naming and placing the label read
  // the page layout, which made every knob step wait for the whole studio to be measured again.
  const watcher = new win.MutationObserver(() => {
    if (current) refresh(current);
  });

  let valueLength = -1;
  function setValue(value: string) {
    setWords(valueEl, value);
    if (value.length !== valueLength) {
      valueLength = value.length;
      valueEl.style.setProperty("--steady-ch", String(value.length));
    }
    if (valueBox.hidden !== !value) valueBox.hidden = !value;
  }

  function refresh(el: El) {
    if (!el.isConnected) return hide();
    const value = isSlider(el)
      ? sliderValue(el, shownName)
      : stateWords(el.getAttribute("aria-pressed"), el.getAttribute("aria-checked"));
    setValue(value);
    lastShown = win!.performance.now();
  }

  const restoreTitle = () => {
    if (current && savedTitle && !current.hasAttribute("title")) {
      current.setAttribute("title", savedTitle);
    }
    savedTitle = "";
  };

  function place(el: El) {
    const r = el.getBoundingClientRect();
    const side = mainPage && sidewaysCanvas();
    const box = side ? rotateSidewaysRect(r, win!.innerWidth) : r;
    const cw = side ? win!.innerHeight : win!.innerWidth;
    const ch = side ? win!.innerWidth : win!.innerHeight;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let left = box.left + (box.right - box.left) / 2 - tw / 2;
    left = Math.max(6, Math.min(cw - tw - 6, left));
    let top = box.top - th - 8;
    if (top < 6) top = Math.min(ch - th - 6, box.bottom + 8);
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
  }

  function render(el: El, moved: boolean) {
    if (!el.isConnected) return hide();
    const name = nameOf(el, savedTitle);
    shownName = name;
    const kind = kindOf(el);
    const slider = isSlider(el);
    const value = slider
      ? sliderValue(el, name)
      : stateWords(el.getAttribute("aria-pressed"), el.getAttribute("aria-checked"));
    if (!name && !value) return hide();
    setWords(nameEl, name ? (kind ? `${name} · ${kind}` : name) : kind);
    setValue(value);
    // A longer explanation the control already carries (its title), when it adds something.
    const extra = clip(savedTitle, 110);
    const adds = !!extra && !moved && extra.toLowerCase() !== name.toLowerCase();
    noteEl.textContent = adds ? extra : "";
    noteEl.hidden = !adds;
    tip.classList.toggle("is-moving", moved && slider);
    if (!tip.isConnected) doc.body.appendChild(tip);
    tip.hidden = false;
    place(el);
    lastShown = win!.performance.now();
  }

  // Keep hover labels out of playback, but retain values while adjusting controls.
  let stepAt = -Infinity;
  let playingAt = -Infinity;
  const playing = () => win.performance.now() - playingAt < 500;
  const offStep = subscribePlayStep(() => {
    const now = win.performance.now();
    if (now - stepAt < 500) {
      playingAt = now;
      if (current && !dragging && !tip.classList.contains("is-moving")) hide();
    }
    stepAt = now;
  });

  function show(el: El, moved = false) {
    if (!moved && playing()) return;
    win!.clearTimeout(hideTimer);
    if (current !== el) {
      restoreTitle();
      watcher.disconnect();
      current = el;
      // The browser's own title bubble would cover ours: park the title while we show it.
      const title = el.getAttribute("title");
      if (title) {
        savedTitle = title;
        el.removeAttribute("title");
      }
      watcher.observe(el, {
        attributes: true,
        attributeFilter: ["aria-valuenow", "aria-valuetext", "aria-pressed", "aria-checked"],
      });
    }
    render(el, moved);
  }

  function hide() {
    win!.clearTimeout(showTimer);
    win!.clearTimeout(hideTimer);
    watcher.disconnect();
    restoreTitle();
    current = null;
    tip.hidden = true;
  }

  const hideSoon = (ms: number) => {
    win.clearTimeout(hideTimer);
    hideTimer = win.setTimeout(() => {
      if (dragging) return;
      if (hovered?.isConnected && hovered.matches(":hover")) show(hovered);
      else hide();
    }, ms);
  };

  const targetOf = (t: EventTarget | null): El | null => {
    if (!isEl(t) || t.closest("[data-no-tip], .control-tip")) return null;
    return t.closest<El>(TARGETS);
  };

  const onOver = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || dragging) return;
    const el = targetOf(e.target);
    if (el === hovered) return;
    hovered = el;
    win.clearTimeout(showTimer);
    if (!el) {
      if (current) hideSoon(80);
      return;
    }
    // Moving from one control straight to the next names it at once.
    const warm = !tip.hidden || win.performance.now() - lastShown < 600;
    showTimer = win.setTimeout(() => show(el), warm ? 60 : HOVER_DELAY_MS);
  };

  const onDown = (e: PointerEvent) => {
    win.clearTimeout(showTimer);
    const t = isEl(e.target) ? e.target : null;
    const slider = t && !t.closest("[data-no-tip]") ? sliderFrom(t) : null;
    if (slider) {
      dragging = true;
      show(slider, true);
    } else if (current) {
      // A click on a button: get out of the way of whatever it opens.
      hideSoon(0);
      hovered = null;
    }
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    hideSoon(VALUE_LINGER_MS);
  };

  // Wheel, arrow keys and native range inputs change a value without a press.
  const onInput = (e: Event) => {
    const t = isEl(e.target) ? e.target : null;
    if (t && isSlider(t) && !t.closest("[data-no-tip]")) {
      show(t, true);
      if (!dragging) hideSoon(VALUE_LINGER_MS);
    }
  };
  const onKey = (e: KeyboardEvent) => {
    const t = isEl(e.target) ? e.target : null;
    if (!t || !isSlider(t) || !/^(Arrow|Page|Home|End)/.test(e.key)) return;
    // Read after the control has taken the key.
    win.setTimeout(() => {
      if (!t.isConnected) return;
      show(t, true);
      hideSoon(VALUE_LINGER_MS);
    }, 0);
  };
  const onWheel = (e: WheelEvent) => {
    const t = isEl(e.target) ? sliderFrom(e.target) : null;
    if (t) {
      win.setTimeout(() => {
        if (!t.isConnected) return;
        show(t, true);
        hideSoon(VALUE_LINGER_MS);
      }, 0);
    } else if (current && !dragging) hide();
  };
  const onLeave = () => {
    hovered = null;
    if (!dragging) hide();
  };
  const onScroll = () => {
    if (current && !dragging) hide();
  };

  const opts = { capture: true, passive: true } as const;
  doc.addEventListener("pointerover", onOver, opts);
  doc.addEventListener("pointerdown", onDown, opts);
  doc.addEventListener("pointerup", onUp, opts);
  doc.addEventListener("pointercancel", onUp, opts);
  doc.addEventListener("input", onInput, opts);
  doc.addEventListener("keydown", onKey, opts);
  doc.addEventListener("wheel", onWheel, opts);
  doc.addEventListener("scroll", onScroll, opts);
  doc.documentElement.addEventListener("pointerleave", onLeave);
  win.addEventListener("blur", onLeave);

  return () => {
    offStep();
    hide();
    tip.remove();
    installed.delete(doc);
    doc.removeEventListener("pointerover", onOver, opts);
    doc.removeEventListener("pointerdown", onDown, opts);
    doc.removeEventListener("pointerup", onUp, opts);
    doc.removeEventListener("pointercancel", onUp, opts);
    doc.removeEventListener("input", onInput, opts);
    doc.removeEventListener("keydown", onKey, opts);
    doc.removeEventListener("wheel", onWheel, opts);
    doc.removeEventListener("scroll", onScroll, opts);
    doc.documentElement.removeEventListener("pointerleave", onLeave);
    win.removeEventListener("blur", onLeave);
  };
}
