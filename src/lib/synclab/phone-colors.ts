/**
 * Phone colour settings: device-only preferences (never project data, never applied on a computer).
 * They restyle the whole phone studio through CSS variables. Level meters keep their own
 * green → yellow → red colours, which never read these variables.
 */
import { useSyncExternalStore } from "react";
import { inkFor } from "./color-prefs";

export type PhoneBackground = "graphite" | "black" | "charcoal" | "midnight" | "custom";

export interface PhoneColors {
  background: PhoneBackground;
  /** Used when background is "custom". */
  customBackground: string;
  accent: string;
  /** Record button and recording highlights: classic red, or the accent colour. */
  record: "red" | "accent";
  /** The eight phone track colours (--track-1 … --track-8). Red is kept for recording only. */
  tracks: string[];
}

export const PHONE_BACKGROUNDS: Record<Exclude<PhoneBackground, "custom">, string> = {
  graphite: "#15191c",
  black: "#0b0b0c",
  charcoal: "#1b1c1f",
  midnight: "#0c1222",
};

export const PHONE_ACCENTS = [
  "#45c8b5",
  "#22d3ee",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
  "#ff3b5c",
  "#f97316",
  "#facc15",
  "#84cc16",
  "#f2f5f4",
] as const;

export const PHONE_RECORD_RED = "#ff3b5c";

/** Default phone track palette: none of them reads as red. */
export const PHONE_TRACK_COLORS = [
  "#38bdf8",
  "#a78bfa",
  "#facc15",
  "#4ade80",
  "#fb923c",
  "#e879f9",
  "#2dd4bf",
  "#94a3b8",
] as const;

export const PHONE_COLORS_DEFAULTS: PhoneColors = {
  background: "graphite",
  customBackground: "#15191c",
  accent: "#45c8b5",
  record: "red",
  tracks: [...PHONE_TRACK_COLORS],
};

const HEX = /^#[0-9a-f]{6}$/i;
const hexOr = (value: unknown, fallback: string) =>
  typeof value === "string" && HEX.test(value.trim()) ? value.trim().toLowerCase() : fallback;

/** Never trust stored values. */
export function sanitizePhoneColors(raw: unknown): PhoneColors {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<
    Record<keyof PhoneColors, unknown>
  >;
  const d = PHONE_COLORS_DEFAULTS;
  const background =
    r.background === "custom" ||
    (typeof r.background === "string" && r.background in PHONE_BACKGROUNDS)
      ? (r.background as PhoneBackground)
      : d.background;
  return {
    background,
    customBackground: hexOr(r.customBackground, d.customBackground),
    accent: hexOr(r.accent, d.accent),
    record: r.record === "accent" ? "accent" : "red",
    tracks: PHONE_TRACK_COLORS.map((fallback, i) => {
      const picked = hexOr(Array.isArray(r.tracks) ? r.tracks[i] : undefined, fallback);
      return looksRed(picked) ? fallback : picked;
    }),
  };
}

/** True for colours a musician would call red: on the phone that colour means "recording". */
export function looksRed(hex: string): boolean {
  // Built-in track colours are written as oklch(lightness chroma hue); red sits around hue 0–40.
  const oklch = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)/i.exec(hex);
  if (oklch) {
    const hue = Number(oklch[3]) % 360;
    return Number(oklch[2]) >= 0.1 && (hue <= 40 || hue >= 355);
  }
  if (!HEX.test(hex)) return false;
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  if (max !== r || delta < 0.25) return false;
  const light = (max + min) / 2;
  const saturation = delta / (1 - Math.abs(2 * light - 1) || 1);
  const hue = (60 * (((g - b) / delta) % 6) + 360) % 360;
  return (hue <= 16 || hue >= 340) && saturation >= 0.45 && light >= 0.25 && light <= 0.8;
}

/**
 * The colour a track shows on the phone timeline: its own colour, unless that is red (or not a
 * plain colour), when it takes the phone palette slot for its row instead.
 */
export function phoneTrackColor(
  own: string | undefined,
  index: number,
  palette: readonly string[],
) {
  const slot = palette[((index % 8) + 8) % 8] ?? PHONE_TRACK_COLORS[0];
  return own && !looksRed(own) ? own : slot;
}

const channels = (hex: string): [number, number, number] => {
  const n = parseInt(hexOr(hex, "#000000").slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const toHex = (rgb: readonly number[]) =>
  `#${rgb
    .map((c) =>
      Math.round(Math.min(255, Math.max(0, c)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

/** Blend two #rrggbb colours; amount 0 keeps a, 1 gives b. */
export function mixHex(a: string, b: string, amount: number): string {
  const x = channels(a);
  const y = channels(b);
  return toHex(x.map((c, i) => c + ((y[i] ?? c) - c) * amount));
}

const luminance = (hex: string) => {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = channels(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};

/** WCAG contrast ratio between two colours, 1 (none) to 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** An accent this close to the background is hard to see on buttons, the playhead and active tabs. */
export const LOW_CONTRAST = 3;
export const accentTooFaint = (p: PhoneColors) =>
  contrastRatio(p.accent, phoneBackground(p)) < LOW_CONTRAST;

export const phoneBackground = (p: PhoneColors) =>
  p.background === "custom" ? p.customBackground : PHONE_BACKGROUNDS[p.background];

/** Hue (0–360) and brightness (0–100) sliders build a vivid colour. */
export function hueColor(hue: number, brightness: number): string {
  const h = ((hue % 360) + 360) % 360;
  const l = Math.min(0.9, Math.max(0.2, brightness / 100));
  const s = 0.85;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return toHex([f(0) * 255, f(8) * 255, f(4) * 255]);
}

/** Every variable the phone studio reads. Graphite keeps its original hand-picked surface. */
export function phoneColorVars(p: PhoneColors): Record<string, string> {
  const bg = phoneBackground(p);
  const light = luminance(bg) > 0.4;
  const fg = light ? "#101214" : "#f2f5f4";
  const surface = p.background === "graphite" ? "#30383b" : mixHex(bg, fg, 0.11);
  const rec = p.record === "accent" ? p.accent : PHONE_RECORD_RED;
  return {
    "--background": bg,
    "--foreground": fg,
    "--surface": surface,
    "--surface-2": surface,
    "--primary": p.accent,
    "--primary-foreground": inkFor(p.accent),
    "--accent-foreground": inkFor(p.accent),
    "--destructive": rec,
    "--pz-rec": rec,
    "--bg": bg,
    "--rec": rec,
    ...Object.fromEntries(p.tracks.map((color, i) => [`--track-${i + 1}`, color])),
  };
}

export const isDefaultPhoneColors = (p: PhoneColors) =>
  (Object.keys(PHONE_COLORS_DEFAULTS) as (keyof PhoneColors)[]).every(
    (key) => String(p[key]) === String(PHONE_COLORS_DEFAULTS[key]),
  );

const KEY = "synclab.phone-colors";
let cached: PhoneColors | null = null;
const subs = new Set<() => void>();

export function phoneColors(): PhoneColors {
  if (cached) return cached;
  try {
    cached = sanitizePhoneColors(JSON.parse(localStorage.getItem(KEY) || "{}"));
  } catch {
    cached = { ...PHONE_COLORS_DEFAULTS };
  }
  return cached;
}

/** Preview a change at once; `save` also keeps it on this device. */
export function setPhoneColors(patch: Partial<PhoneColors>, save = false) {
  cached = sanitizePhoneColors({ ...phoneColors(), ...patch });
  if (save) {
    try {
      localStorage.setItem(KEY, JSON.stringify(cached));
    } catch {
      /* storage blocked: the colours stay for this visit */
    }
  }
  for (const fn of subs) fn();
}

const subscribe = (fn: () => void) => {
  subs.add(fn);
  return () => {
    subs.delete(fn);
  };
};

export function usePhoneColors(): PhoneColors {
  return useSyncExternalStore(subscribe, phoneColors, () => PHONE_COLORS_DEFAULTS);
}

/** Paint the variables on an element; inline !important wins over the phone theme stylesheet. */
export function applyPhoneColors(el: HTMLElement, p: PhoneColors) {
  const vars = phoneColorVars(p);
  for (const [name, value] of Object.entries(vars)) {
    if (isDefaultPhoneColors(p)) el.style.removeProperty(name);
    else el.style.setProperty(name, value, "important");
  }
}

export function clearPhoneColors(el: HTMLElement) {
  for (const name of Object.keys(phoneColorVars(PHONE_COLORS_DEFAULTS)))
    el.style.removeProperty(name);
}
