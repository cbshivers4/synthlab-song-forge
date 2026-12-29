/**
 * Sideways phone keyboard.
 *
 * When the phone is held upright the app is drawn sideways (CSS-rotated body), but the
 * phone's own keyboard always follows the device, so it comes up turned 90° from the app.
 * A web page cannot rotate the system keyboard. On that canvas we therefore keep the
 * system keyboard closed (inputmode="none") and draw our own, turned with the app.
 * A truly rotated phone keeps its normal keyboard: nothing here runs off the sideways canvas.
 */
import { canvasRect, sidewaysCanvas } from "@/lib/synclab/canvas-point";

export type EditState = { value: string; start: number; end: number };
export type EditKey = "backspace" | "left" | "right" | { text: string };

/** Pure: one key applied to a text value and its selection. */
export function applyEditKey(s: EditState, key: EditKey): EditState {
  const start = Math.max(0, Math.min(s.start, s.end, s.value.length));
  const end = Math.max(start, Math.min(Math.max(s.start, s.end), s.value.length));
  if (key === "left") {
    const p = start === end ? Math.max(0, start - 1) : start;
    return { value: s.value, start: p, end: p };
  }
  if (key === "right") {
    const p = start === end ? Math.min(s.value.length, end + 1) : end;
    return { value: s.value, start: p, end: p };
  }
  if (key === "backspace") {
    if (start !== end) {
      return { value: s.value.slice(0, start) + s.value.slice(end), start, end: start };
    }
    if (start === 0) return { value: s.value, start: 0, end: 0 };
    return {
      value: s.value.slice(0, start - 1) + s.value.slice(start),
      start: start - 1,
      end: start - 1,
    };
  }
  const p = start + key.text.length;
  return { value: s.value.slice(0, start) + key.text + s.value.slice(end), start: p, end: p };
}

/** Pure: the closest value a number box accepts while a number is half typed ("12." -> "12"). */
export function numberBoxValue(buffer: string): string {
  let v = buffer;
  while (v && (!/\d$/.test(v) || !Number.isFinite(Number(v)))) v = v.slice(0, -1);
  return v.trim() === "" ? "" : v;
}

const TEXT_TYPES = new Set(["", "text", "search", "email", "password", "url", "tel", "number"]);

type Field = HTMLInputElement | HTMLTextAreaElement;

/** Pure-ish: is this a box the user types words or numbers into? */
export function isTypingField(el: unknown): el is Field {
  if (typeof HTMLElement === "undefined" || !(el instanceof HTMLElement)) return false;
  const appKeys = el.dataset["swReadonly"] === "1";
  if (el instanceof HTMLTextAreaElement) return (!el.readOnly || appKeys) && !el.disabled;
  if (!(el instanceof HTMLInputElement)) return false;
  return (
    TEXT_TYPES.has((el.getAttribute("type") ?? "").toLowerCase()) &&
    (!el.readOnly || appKeys) && !el.disabled
  );
}

/**
 * Pure: which edge the keyboard sits on so it does not cover the box being typed in.
 * It stays at the bottom when the box clears it there, moves to the top when the box clears
 * it there, and otherwise sits opposite the half the box is in.
 */
export function dockFor(
  field: { top: number; bottom: number },
  canvasHeight: number,
  keyboardHeight: number,
): "top" | "bottom" {
  if (field.bottom <= canvasHeight - keyboardHeight) return "bottom";
  if (field.top >= keyboardHeight) return "top";
  return (field.top + field.bottom) / 2 > canvasHeight / 2 ? "top" : "bottom";
}

const LETTERS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
const SYMBOLS = ["1234567890", '-/:;()$&@"', ".,?!'#%+=_"];

let installed = false;

export function installSidewaysKeyboard() {
  if (installed || typeof window === "undefined") return;
  installed = true;

  let target: Field | null = null;
  let layer: "letters" | "symbols" = "letters";
  let shift: "off" | "once" | "lock" = "off";
  let numberBuffer = "";
  let repeat = 0;
  let watch = 0;
  const root = document.createElement("div");
  root.className = "sw-kbd";
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", "On-screen keyboard");
  root.hidden = true;

  const isNumber = (el: Field) => el instanceof HTMLInputElement && el.type === "number";
  const wantsNative = (el: Field) => el.dataset["swNative"] === "1";

  const suppress = (el: Field) => {
    if (el.dataset["swInputmode"] === undefined) {
      el.dataset["swInputmode"] = el.getAttribute("inputmode") ?? "";
    }
    if (el.getAttribute("inputmode") !== "none") el.setAttribute("inputmode", "none");
    // Android number keyboards can ignore inputmode="none". Keep native editing
    // closed before focus; our keys still write through the native value setter.
    if (!el.readOnly) {
      el.dataset["swReadonly"] = "1";
      el.readOnly = true;
    }
  };
  const restore = (el: Field) => {
    if (el.dataset["swReadonly"] === "1") {
      delete el.dataset["swReadonly"];
      el.readOnly = false;
    }
    const was = el.dataset["swInputmode"];
    if (was === undefined) return;
    delete el.dataset["swInputmode"];
    if (was) el.setAttribute("inputmode", was);
    else el.removeAttribute("inputmode");
  };

  const key = (label: string, action: string, cls = "", aria?: string) => {
    const b = document.createElement("button");
    b.type = "button";
    b.tabIndex = -1;
    b.className = `sw-kbd-key ${cls}`.trim();
    b.dataset["k"] = action;
    b.textContent = label;
    if (aria) b.setAttribute("aria-label", aria);
    return b;
  };

  const render = () => {
    root.replaceChildren();
    const rows = layer === "letters" ? LETTERS : SYMBOLS;
    const upper = layer === "letters" && shift !== "off";
    rows.forEach((chars, i) => {
      const row = document.createElement("div");
      row.className = "sw-kbd-row";
      if (i === 2 && layer === "letters") {
        const s = key("⇧", "shift", "sw-kbd-wide", shift === "lock" ? "Caps lock on" : "Shift");
        s.dataset["on"] = shift;
        row.append(s);
      }
      for (const c of chars) {
        const ch = upper ? c.toUpperCase() : c;
        row.append(key(ch, `c:${ch}`));
      }
      if (i === 2) row.append(key("⌫", "backspace", "sw-kbd-wide", "Delete"));
      root.append(row);
    });
    const bottom = document.createElement("div");
    bottom.className = "sw-kbd-row";
    const email = target instanceof HTMLInputElement && target.type === "email";
    bottom.append(
      key(
        layer === "letters" ? "123" : "ABC",
        "layer",
        "sw-kbd-wide",
        layer === "letters" ? "Numbers and symbols" : "Letters",
      ),
      key(email ? "@" : ",", email ? "c:@" : "c:,"),
      key("space", "c: ", "sw-kbd-space", "Space"),
      key(".", "c:."),
      key("◀", "left", "", "Move left"),
      key("▶", "right", "", "Move right"),
      key("Phone keys", "native", "sw-kbd-wide sw-kbd-small", "Use the phone's own keyboard"),
      key("Hide", "hide", "sw-kbd-wide sw-kbd-small", "Hide keyboard"),
      key("↵", "enter", "sw-kbd-wide sw-kbd-enter", "Enter"),
    );
    root.append(bottom);
  };

  const place = () => {
    if (!target) return;
    // Naming dialogs normally face the native keyboard. With our sideways keyboard,
    // reserve its full height and keep the whole form (not just the input) above it.
    document.documentElement.style.setProperty("--sw-keyboard-height", `${root.offsetHeight}px`);
    if (target.closest(".name-editor-dialog")) {
      root.dataset["dock"] = "bottom";
      return;
    }
    const r = canvasRect(target);
    root.dataset["dock"] = dockFor(r, window.innerWidth, root.offsetHeight);
  };

  const hide = () => {
    clearInterval(repeat);
    clearInterval(watch);
    root.hidden = true;
    target = null;
  };

  const show = (el: Field) => {
    if (target !== el) {
      target = el;
      numberBuffer = isNumber(el) ? el.value : "";
      const mode = el.dataset["swInputmode"] ?? "";
      layer =
        isNumber(el) ||
        mode === "numeric" ||
        mode === "decimal" ||
        (el as HTMLInputElement).type === "tel"
          ? "symbols"
          : "letters";
      shift = "off";
    }
    if (!root.isConnected) document.body.append(root);
    render();
    root.hidden = false;
    place();
    clearInterval(watch);
    // Boxes removed from the page do not always report losing focus.
    watch = window.setInterval(() => {
      if (!target) return;
      if (!target.isConnected || document.activeElement !== target || !sidewaysCanvas()) {
        const t = target;
        hide();
        if (!sidewaysCanvas()) restore(t);
      }
    }, 300);
  };

  const setValue = (el: Field, value: string) => {
    const proto =
      el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
    if (setter) setter.call(el, value);
    else el.value = value;
  };

  const edit = (k: EditKey) => {
    const el = target;
    if (!el) return;
    let next: EditState;
    let caret = true;
    if (isNumber(el)) {
      // Number boxes report no caret and reject half-typed numbers, so edit a text copy at its end.
      const n = numberBuffer.length;
      next = applyEditKey({ value: numberBuffer, start: n, end: n }, k);
      numberBuffer = next.value;
      next = { ...next, value: numberBoxValue(numberBuffer) };
      caret = false;
    } else {
      let start = el.value.length;
      let end = start;
      try {
        if (el.selectionStart !== null && el.selectionEnd !== null) {
          start = el.selectionStart;
          end = el.selectionEnd;
        } else caret = false;
      } catch {
        caret = false;
      }
      next = applyEditKey({ value: el.value, start, end }, k);
    }
    const changed = next.value !== el.value;
    if (changed) {
      const max = el.maxLength;
      if (max >= 0 && next.value.length > max && next.value.length > el.value.length) return;
      setValue(el, next.value);
    }
    if (caret) {
      try {
        el.setSelectionRange(next.start, next.end);
      } catch {
        /* this kind of box has no caret */
      }
    }
    if (changed) {
      const text = typeof k === "object" ? k.text : null;
      el.dispatchEvent(
        new InputEvent("input", {
          bubbles: true,
          inputType: text === null ? "deleteContentBackward" : "insertText",
          data: text,
        }),
      );
    }
  };

  const enter = () => {
    const el = target;
    if (!el) return;
    const init = {
      key: "Enter",
      code: "Enter",
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true,
    };
    const proceed = el.dispatchEvent(new KeyboardEvent("keydown", init));
    if (proceed && el.isConnected) {
      if (el instanceof HTMLTextAreaElement) edit({ text: "\n" });
      else el.form?.requestSubmit();
    }
    if (el.isConnected) el.dispatchEvent(new KeyboardEvent("keyup", init));
  };

  const press = (action: string) => {
    if (!target) return;
    if (action.startsWith("c:")) {
      edit({ text: action.slice(2) });
      if (shift === "once") {
        shift = "off";
        render();
      }
    } else if (action === "backspace" || action === "left" || action === "right") edit(action);
    else if (action === "shift") {
      shift = shift === "off" ? "once" : shift === "once" ? "lock" : "off";
      render();
    } else if (action === "layer") {
      layer = layer === "letters" ? "symbols" : "letters";
      render();
    } else if (action === "enter") enter();
    else if (action === "hide") {
      const el = target;
      hide();
      el.blur();
    } else if (action === "native") {
      // This box uses the phone's own keyboard until the page is reloaded.
      const el = target;
      el.dataset["swNative"] = "1";
      hide();
      restore(el);
      el.blur();
      el.focus({ preventScroll: true });
    }
  };

  const inKeyboard = (e: Event) => e.target instanceof Node && root.contains(e.target);

  // Keys never take focus from the box being typed in, and never count as a tap "outside"
  // a menu or window (which would close it), so every listener runs first and stops there.
  window.addEventListener(
    "pointerdown",
    (e) => {
      if (inKeyboard(e)) {
        e.stopImmediatePropagation();
        e.preventDefault();
        clearInterval(repeat);
        const action = (e.target as HTMLElement).closest<HTMLElement>("[data-k]")?.dataset["k"];
        if (!action) return;
        press(action);
        if (action === "backspace" || action === "left" || action === "right") {
          const started = performance.now();
          repeat = window.setInterval(() => {
            if (performance.now() - started > 420) press(action);
          }, 70);
        }
        return;
      }
      // Close the phone's keyboard before the box takes focus, so it never flashes up.
      if (sidewaysCanvas() && isTypingField(e.target) && !wantsNative(e.target)) {
        suppress(e.target);
        if (document.activeElement === e.target) show(e.target);
      }
    },
    true,
  );
  for (const type of ["pointerup", "pointercancel"] as const) {
    window.addEventListener(type, () => clearInterval(repeat), true);
  }
  for (const type of ["mousedown", "mouseup", "click", "pointerup", "touchend"] as const) {
    window.addEventListener(
      type,
      (e) => {
        if (!inKeyboard(e)) return;
        e.stopImmediatePropagation();
        if (type !== "touchend") e.preventDefault();
      },
      true,
    );
  }
  root.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  root.addEventListener("contextmenu", (e) => e.preventDefault());

  window.addEventListener(
    "focusin",
    (e) => {
      const el = e.target;
      if (!isTypingField(el)) return;
      if (!sidewaysCanvas() || wantsNative(el)) {
        restore(el);
        return;
      }
      suppress(el);
      show(el);
    },
    true,
  );
  window.addEventListener(
    "focusout",
    (e) => {
      if (e.target === target) hide();
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        restore(e.target);
      }
    },
    true,
  );
  window.addEventListener("resize", () => {
    if (!target) return;
    if (sidewaysCanvas()) place();
    else {
      const el = target;
      hide();
      restore(el);
    }
  });
}
