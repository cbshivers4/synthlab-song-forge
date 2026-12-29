import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalFooter } from "@/components/legal/LegalPage";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useT } from "@/lib/i18n/language";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "SYNCLAB is free — no card needed" },
      {
        name: "description",
        content:
          "SYNCLAB is a free music studio in your browser. Save, export and master your songs with no card, no trial and no time limit. AI tools are not included.",
      },
      { property: "og:title", content: "SYNCLAB is free — no card needed" },
      {
        property: "og:description",
        content:
          "A free music studio in your browser: save, export and master with no card and no time limit.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PricingRoute,
});

const INCLUDED = [
  "Full studio: timeline, unlimited tracks, recording",
  "Instruments, drum machine, piano roll, sampler",
  "Mixer, effects, automation, arrangement sections",
  "Saving projects to your account",
  "WAV and MP3 export",
  "Mastering and Sound Check",
];

const NOT_INCLUDED = [
  "AI tools: Co-Producer, Generate Stem, Separate Stems, spoken vocal samples and lyric transcription",
];

function Check({ children }: { children: string }) {
  return (
    <li className="flex gap-2 text-sm text-muted-foreground">
      <span className="text-primary">✓</span>
      <span>{children}</span>
    </li>
  );
}

function PricingRoute() {
  const t = useT();
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
          <Link to="/" className="text-sm font-bold tracking-[0.2em]">
            SYNCLAB
          </Link>
          <div className="flex items-center gap-2">
            <LanguagePicker />
            <Link
              to="/"
              className="rounded-md bg-primary px-4 py-2 text-xs font-bold text-primary-foreground"
            >
              {t("OPEN THE STUDIO")}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 py-12">
        <h1 className="text-4xl font-bold tracking-tight">{t("SYNCLAB is free")}</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          {t(
            "No card, no trial and no time limit. Create an account to save your songs, export WAV and MP3 files and master them.",
          )}
        </p>

        <section className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-border/70 p-6">
            <h2 className="text-lg font-semibold">{t("Included")}</h2>
            <p className="mt-2 text-3xl font-bold">$0</p>
            <ul className="mt-5 space-y-2">
              {INCLUDED.map((f) => (
                <Check key={f}>{t(f)}</Check>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-border/70 p-6">
            <h2 className="text-lg font-semibold">{t("Not included")}</h2>
            <ul className="mt-5 space-y-2">
              {NOT_INCLUDED.map((f) => (
                <li key={f} className="text-sm text-muted-foreground">
                  {t(f)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <p className="mt-8 text-xs text-muted-foreground">
          {t("No payment is taken anywhere in SYNCLAB.")}
        </p>
      </main>

      <footer className="border-t border-border/60 py-8">
        <LegalFooter />
      </footer>
    </div>
  );
}
