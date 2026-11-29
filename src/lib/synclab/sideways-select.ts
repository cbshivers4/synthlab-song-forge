import { sidewaysCanvas } from "./canvas-point";

/**
 * Built-in drop-down lists (<select>) are drawn by the phone itself, always upright, so on the
 * sideways phone canvas they appeared turned 90° from the rest of the app. There the built-in list
 * is switched off (styles.css) and a tap on one opens SidewaysSelectPicker, which is drawn inside
 * the turned canvas and writes the choice back through a normal `change` event, so every existing
 * onChange keeps working untouched.
 */
export const SIDEWAYS_SELECT_EVENT = "synclab:sideways-select";

export interface SelectChoice {
  value: string;
  label: string;
  group: string | null;
  disabled: boolean;
}

export function readSelectChoices(select: HTMLSelectElement): SelectChoice[] {
  return Array.from(select.options).map((o) => {
    const parent = o.parentElement;
    return {
      value: o.value,
      label: o.label || o.text || o.value,
      group: parent instanceof HTMLOptGroupElement ? parent.label : null,
      disabled: o.disabled || (parent instanceof HTMLOptGroupElement && parent.disabled),
    };
  });
}

/** The name to show above the list: its own label, a wrapping/linked <label>, or its title. */
export function selectTitle(select: HTMLSelectElement): string {
  const own = select.getAttribute("aria-label") ?? select.labels?.[0]?.textContent ?? select.title;
  const text = (own ?? "").replace(/\s+/g, " ").trim();
  // A wrapping label also contains the option texts; keep only a short heading.
  return text && text.length <= 40 ? text : "Choose";
}

/** Pick a value exactly as if the user had chosen it in the built-in list. */
export function chooseSelectValue(select: HTMLSelectElement, value: string) {
  if (select.value === value) return;
  select.value = value;
  select.dispatchEvent(new Event("input", { bubbles: true }));
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

/** The enabled <select> under a tap, when the tap landed on something that contains it. */
export function selectAtPoint(
  target: EventTarget | null,
  x: number,
  y: number,
  root: ParentNode = document,
): HTMLSelectElement | null {
  if (!(target instanceof Element)) return null;
  for (const select of root.querySelectorAll<HTMLSelectElement>("select:not(:disabled)")) {
    if (select.multiple || !target.contains(select)) continue;
    const r = select.getBoundingClientRect();
    if (r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return select;
  }
  return null;
}

export function installSidewaysSelect(): () => void {
  const onClick = (event: MouseEvent) => {
    if (!sidewaysCanvas()) return;
    const select = selectAtPoint(event.target, event.clientX, event.clientY);
    if (!select) return;
    event.preventDefault();
    event.stopPropagation();
    window.dispatchEvent(new CustomEvent(SIDEWAYS_SELECT_EVENT, { detail: select }));
  };
  document.addEventListener("click", onClick, true);
  return () => document.removeEventListener("click", onClick, true);
}
