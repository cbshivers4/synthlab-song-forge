import { useEffect } from "react";
import { Globe } from "lucide-react";
import {
  LANGUAGES,
  initLanguage,
  setLanguage,
  useLanguage,
  type LanguageId,
} from "@/lib/i18n/language";
import { TEST_MODE } from "@/lib/synclab/test-mode";

/** Mounted once in the root: applies the saved or browser language after the page has loaded. */
export function LanguageBoot() {
  useEffect(() => {
    if (!TEST_MODE) void initLanguage();
  }, []);
  return null;
}

/** Each language is listed in its own name, so anyone can find theirs. */
export function LanguagePicker({ className = "" }: { className?: string }) {
  const language = useLanguage();
  return (
    <label
      className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-md border border-border bg-background px-2 text-xs text-foreground ${className}`}
    >
      <Globe className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
      <select
        aria-label="Language"
        value={language}
        onChange={(e) => void setLanguage(e.target.value as LanguageId)}
        className="min-h-8 cursor-pointer bg-transparent text-xs text-foreground outline-hidden"
      >
        {LANGUAGES.map((l) => (
          <option key={l.id} value={l.id} lang={l.id} className="bg-background text-foreground">
            {l.name}
          </option>
        ))}
      </select>
    </label>
  );
}
