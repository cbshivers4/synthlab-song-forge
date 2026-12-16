import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LANGUAGES, fill, pickLanguage, rich, translate } from "./language";
import es from "./strings/es";
import fr from "./strings/fr";
import de from "./strings/de";
import pt from "./strings/pt";
import ja from "./strings/ja";
import zh from "./strings/zh";
import { ABOUT_SYNCLAB, AUDIENCES, SHOT_CAPTIONS } from "@/lib/geo/audiences";
import { CONSENT_NOTICE } from "@/lib/consent-notice";

const DICTS = { es, fr, de, pt, ja, zh };

/** Every literal passed to t("…") anywhere in the app. */
function usedKeys(): string[] {
  const keys = new Set<string>();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (/\.tsx?$/.test(name) && !name.includes(".test.")) {
        const src = readFileSync(path, "utf8");
        for (const m of src.matchAll(/(?<![\w.])t\(\s*"((?:[^"\\]|\\.)*)"/g))
          keys.add(JSON.parse(`"${m[1] ?? ""}"`) as string);
      }
    }
  };
  walk(join(process.cwd(), "src/components"));
  walk(join(process.cwd(), "src/routes"));
  return [...keys];
}

const dataKeys = [
  ABOUT_SYNCLAB,
  CONSENT_NOTICE,
  ...Object.values(SHOT_CAPTIONS),
  ...Object.values(AUDIENCES).flatMap((a) => [
    a.eyebrow,
    a.headline,
    a.subheadline,
    ...a.features.flatMap((f) => [f.title, f.text]),
  ]),
];

describe("app languages", () => {
  it("uses the saved choice, then the browser's language, then English", () => {
    expect(pickLanguage("de", ["fr-FR"])).toBe("de");
    expect(pickLanguage(null, ["pt-BR", "en-US"])).toBe("pt");
    expect(pickLanguage(null, ["ja-JP", "es-MX"])).toBe("ja");
    expect(pickLanguage(null, ["zh-CN"])).toBe("zh");
    expect(pickLanguage(null, ["ko-KR"])).toBe("en");
    expect(pickLanguage("xx", ["en-US"])).toBe("en");
  });

  it("falls back to the full English sentence when a translation is missing", () => {
    expect(translate(es, "Save")).toBe("Guardar");
    expect(translate(es, "A sentence nobody translated")).toBe("A sentence nobody translated");
    expect(translate(null, "{days} Days Free", { days: 14 })).toBe("14 Days Free");
  });

  it("fills placeholders and keeps unknown ones visible", () => {
    expect(fill("Copy {count} Tracks", { count: 3 })).toBe("Copy 3 Tracks");
    expect(fill("Hello {name}", {})).toBe("Hello {name}");
  });

  it("keeps marked words in place when word order changes", () => {
    const out = rich("on <b>Friday</b> then", { b: (inner) => `[${inner}]` });
    expect(out).toEqual(["on ", "[Friday]", " then"]);
  });

  it("has every used sentence in every language, with the same placeholders", () => {
    const marks = (s: string) => (s.match(/\{\w+\}|<\/?\w+>/g) ?? []).sort().join(" ");
    const keys = [...usedKeys(), ...dataKeys];
    expect(keys.length).toBeGreaterThan(150);
    for (const [id, dict] of Object.entries(DICTS)) {
      const missing = keys.filter((k) => !(k in dict));
      expect(missing, `missing in ${id}`).toEqual([]);
      const broken = Object.entries(dict).filter(([en, tr]) => marks(en) !== marks(tr));
      expect(broken, `placeholders differ in ${id}`).toEqual([]);
    }
    expect(LANGUAGES.map((l) => l.id)).toEqual(["en", ...Object.keys(DICTS)]);
  });
});
