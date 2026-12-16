import { createFileRoute, Link } from "@tanstack/react-router";
import { LegalFooter } from "@/components/legal/LegalPage";
import { StartChoice } from "@/components/plan/StartChoice";
import { billingOfPlan, levelOfPlan } from "@/lib/synclab/plan-tier";
import { LanguagePicker } from "@/components/LanguagePicker";
import { rich, useT } from "@/lib/i18n/language";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing & free trial — SYNCLAB" },
      {
        name: "description",
        content:
          "Start SYNCLAB free for 14 days. Pro is $9.95 a month or $119.40 a year; Premium, with the AI tools and mastering, is $19.95 a month or $239.40 a year.",
      },
      { property: "og:title", content: "Pricing & free trial — SYNCLAB" },
      {
        property: "og:description",
        content:
          "14 days free. Pro $9.95/month or $119.40/year; Premium with AI tools and mastering $19.95/month or $239.40/year.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PricingRoute,
});

const FREE = [
  "Full studio: timeline, unlimited tracks, recording",
  "Instruments, drum machine, piano roll, sampler",
  "Mixer, effects, automation, arrangement sections",
  "Projects can't be saved, exported or mastered",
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
  const bold = { b: (inner: string, key: number) => <strong key={key}>{inner}</strong> };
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
        <h1 className="text-4xl font-bold tracking-tight">{t("Try SYNCLAB free for 14 days")}</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
          {rich(
            t(
              "Free Access needs no card at all. <b>Pro</b> ($9.95 a month or $119.40 a year) has everything except the AI tools and mastering. <b>Premium</b> ($19.95 a month or $239.40 a year) has everything. Both plans start with a 14-day trial that needs a card — nothing is charged during the 14 days, and if you cancel before the trial ends you pay nothing.",
            ),
            bold,
          )}
        </p>

        <div className="mt-10">
          <StartChoice
            freeAvailable
            onStartFree={() => window.location.assign("/?start=free")}
            onStartPremium={(plan) =>
              window.location.assign(`/?start=${levelOfPlan(plan)}&plan=${billingOfPlan(plan)}`)
            }
          />
          <p className="mt-3 text-center text-xs text-muted-foreground">
            {t(
              "You'll sign in or create your account first. Free Access can be used once per account.",
            )}
          </p>
        </div>

        <section className="mt-12 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-border/70 p-6">
            <h2 className="text-lg font-semibold">{t("Free version")}</h2>
            <p className="mt-2 text-3xl font-bold">
              $0{" "}
              <span className="text-base font-normal text-muted-foreground">
                {t("/ no saving")}
              </span>
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("What every account has when no trial or plan is running.")}
            </p>
            <ul className="mt-5 space-y-2">
              {FREE.map((f) => (
                <Check key={f}>{t(f)}</Check>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-border/70 p-6">
            <h2 className="text-lg font-semibold">{t("Cancelling is easy")}</h2>
            <ul className="mt-5 space-y-2">
              <Check>{t("Settings → Account shows your plan, days remaining and end date")}</Check>
              <Check>{t("Cancel the trial or plan there in two taps — no emails or calls")}</Check>
              <Check>{t("Cancel during the trial and you are never charged")}</Check>
              <Check>
                {t(
                  "Switch between Pro and Premium, monthly and yearly, or update your card any time",
                )}
              </Check>
            </ul>
          </div>
        </section>

        <p className="mt-8 text-xs text-muted-foreground">
          {rich(
            t(
              "Prices in USD. Sales tax or VAT is added at checkout where required. Payments are handled by Paddle, our Merchant of Record. 30-day money-back guarantee — see our <a>refund policy</a>.",
            ),
            {
              a: (inner, key) => (
                <Link key={key} to="/refunds" className="underline">
                  {inner}
                </Link>
              ),
            },
          )}
        </p>
      </main>

      <footer className="border-t border-border/60 py-8">
        <LegalFooter />
      </footer>
    </div>
  );
}
