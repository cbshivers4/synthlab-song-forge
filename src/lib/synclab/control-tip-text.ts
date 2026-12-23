/**
 * Words for the on-screen control label: what a control is, and how far it has been moved.
 * Pure, so the wording is tested without a page.
 */

export interface ControlReading {
  /** The control's name, e.g. "Pan" or "Cutoff". */
  label: string;
  /** aria-valuetext, when the control writes its own value text. */
  text?: string | null | undefined;
  /** aria-valuenow / input value. */
  now?: number | null | undefined;
  min?: number | null | undefined;
  max?: number | null | undefined;
}

const isPan = (label: string) => /\b(pan|panning|balance|bal)\b/i.test(label);

const tidy = (n: number) => {
  const a = Math.abs(n);
  const s = a >= 100 ? n.toFixed(0) : a >= 10 ? n.toFixed(1) : n.toFixed(2);
  return (s.includes(".") ? s.replace(/\.?0+$/, "") : s).replace(/^-0$/, "0");
};

/** Panning in words: "Center", "Left 35%", "Right 100%". */
export function panWords(r: ControlReading): string | null {
  const t = (r.text ?? "").trim();
  if (/^(c|ctr|center|centre|0)$/i.test(t)) return "Center";
  const side = /^(l|left|r|right)\s*(\d+(?:\.\d+)?)\s*%?$/i.exec(t);
  if (side) return `${/^l/i.test(side[1]!) ? "Left" : "Right"} ${Math.round(Number(side[2]))}%`;
  if (r.now === null || r.now === undefined || !Number.isFinite(r.now)) return null;
  const min = r.min ?? -1;
  const max = r.max ?? 1;
  const mid = (min + max) / 2;
  const half = (max - min) / 2;
  if (!(half > 0)) return null;
  const pct = Math.round(((r.now - mid) / half) * 100);
  if (pct === 0) return "Center";
  return `${pct < 0 ? "Left" : "Right"} ${Math.min(100, Math.abs(pct))}%`;
}

/** How much a knob or slider is set to, in the control's own units when it has them. */
export function valueWords(r: ControlReading): string {
  if (isPan(r.label)) {
    const pan = panWords(r);
    if (pan) return pan;
  }
  const t = (r.text ?? "").trim();
  if (t) return t.replace(/\bdecibels?\b/i, "dB");
  if (r.now === null || r.now === undefined || !Number.isFinite(r.now)) return "";
  const min = r.min ?? 0;
  const max = r.max ?? 1;
  // Plain 0–1 controls read as a percentage; everything else shows its own number.
  if (min === 0 && max === 1) return `${Math.round(r.now * 100)}%`;
  if (min === -1 && max === 1) {
    const pct = Math.round(r.now * 100);
    return `${pct > 0 ? "+" : ""}${pct}%`;
  }
  return tidy(r.now);
}

/** On/off words for switches and toggle buttons. */
export function stateWords(pressed: string | null, checked: string | null): string {
  const v = pressed ?? checked;
  if (v === "true") return "On";
  if (v === "false") return "Off";
  if (v === "mixed") return "Partly on";
  return "";
}

/** Shortens long text taken from a control's own caption. */
export function clip(text: string, max = 70): string {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}
