/**
 * App language. English text is the key: t("Save") returns the translation for the chosen
 * language, or the English text itself when none exists, so an untranslated screen still reads
 * correctly. The choice is a device preference (never project data) and translations load on
 * demand, so English visitors download none.
 */
import { useSyncExternalStore, type ReactNode } from "react";

export const LANGUAGES = [
  { id: "en", name: "English" },
  { id: "es", name: "Español" },
  { id: "fr", name: "Français" },
  { id: "de", name: "Deutsch" },
  { id: "pt", name: "Português" },
  { id: "ja", name: "日本語" },
  { id: "zh", name: "简体中文" },
] as const;

export type LanguageId = (typeof LANGUAGES)[number]["id"];
export type Dictionary = Readonly<Record<string, string>>;
export type Vars = Readonly<Record<string, string | number>>;
export type Translate = (text: string, vars?: Vars) => string;

export const LANGUAGE_KEY = "synclab-language";

const isLanguage = (v: unknown): v is LanguageId => LANGUAGES.some((l) => l.id === v);

/** The saved choice wins; otherwise the first browser language we support; otherwise English. */
export function pickLanguage(stored: string | null, browser: readonly string[]): LanguageId {
  if (isLanguage(stored)) return stored;
  for (const tag of browser) {
    const base = tag.toLowerCase().split("-")[0];
    if (isLanguage(base)) return base;
  }
  return "en";
}

/** Replace {name} placeholders; unknown placeholders stay visible rather than vanish. */
export function fill(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    name in vars ? String(vars[name]) : whole,
  );
}

export function translate(dict: Dictionary | null, text: string, vars?: Vars): string {
  return fill(dict?.[text] ?? text, vars);
}

/** Turn <b>…</b> style markers in a translated sentence into elements, keeping word order free. */
export function rich(
  text: string,
  tags: Readonly<Record<string, (inner: string, key: number) => ReactNode>>,
): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /<(\w+)>(.*?)<\/\1>/g;
  let last = 0;
  let key = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const render = tags[m[1] ?? ""];
    out.push(render ? render(m[2] ?? "", key++) : (m[2] ?? ""));
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const english: Translate = (text, vars) => fill(text, vars);

let language: LanguageId = "en";
// A new function per change, so memoised components re-render with the new wording.
let current: Translate = english;
const cache = new Map<LanguageId, Dictionary>();
const listeners = new Set<() => void>();

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

// One file per language, fetched only when that language is chosen.
const loaders: Record<Exclude<LanguageId, "en">, () => Promise<{ default: Dictionary }>> = {
  es: () => import("./strings/es"),
  fr: () => import("./strings/fr"),
  de: () => import("./strings/de"),
  pt: () => import("./strings/pt"),
  ja: () => import("./strings/ja"),
  zh: () => import("./strings/zh"),
};

async function dictionaryFor(id: LanguageId): Promise<Dictionary | null> {
  if (id === "en") return null;
  const hit = cache.get(id);
  if (hit) return hit;
  const dict = (await loaders[id]()).default;
  cache.set(id, dict);
  return dict;
}

async function apply(id: LanguageId): Promise<void> {
  const dict = await dictionaryFor(id);
  language = id;
  current = dict ? (text, vars) => translate(dict, text, vars) : english;
  if (typeof document !== "undefined") document.documentElement.lang = id;
  listeners.forEach((fn) => fn());
}

/** Choose a language on this device. */
export function setLanguage(id: LanguageId): Promise<void> {
  try {
    localStorage.setItem(LANGUAGE_KEY, id);
  } catch {
    /* storage unavailable: the choice lasts for this visit */
  }
  return apply(id);
}

/** Run once in the browser after the page has loaded. */
export function initLanguage(): Promise<void> {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(LANGUAGE_KEY);
  } catch {
    /* storage unavailable */
  }
  const id = pickLanguage(stored, navigator.languages ?? [navigator.language]);
  return id === language ? Promise.resolve() : apply(id);
}

/** Translate from outside React (toasts raised by helpers). */
export const tNow: Translate = (text, vars) => current(text, vars);

export function useT(): Translate {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => english,
  );
}

export function useLanguage(): LanguageId {
  return useSyncExternalStore(
    subscribe,
    () => language,
    () => "en" as LanguageId,
  );
}
