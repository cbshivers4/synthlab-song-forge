import { useState } from "react";
import { useHydrated } from "@tanstack/react-router";
import { Check, Crown, Minus, Music2, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { rich, useT } from "@/lib/i18n/language";
import {
  FREE_ACCESS_DAYS,
  PLAN_NAMES,
  PLAN_PRICES,
  TRIAL_DAYS,
  formatPlanDate,
  planIdFor,
  type Billing,
  type PlanId,
  type PlanLevel,
} from "@/lib/synclab/plan-tier";

const DAY = 86_400_000;

export const FREE_ACCESS_FEATURES = [
  "No credit card required",
  "Explore the full SYNCLAB studio",
  "Instruments, recording, beat-making tools and sound library",
  "Save your projects and export WAV / MP3",
  "Upgrade any time",
];
export const FREE_ACCESS_MISSING = [
  "AI tools (Co-Producer, Generate Stem, Separate Stems)",
  "Mastering",
];

export const PRO_FEATURES = [
  "All instruments, effects and production tools",
  "Recording, mixing and the full sound library",
  "Save, export and sync your projects across devices",
];
export const PRO_MISSING = ["AI tools (Co-Producer, Generate Stem, Separate Stems)", "Mastering"];

export const PREMIUM_FEATURES = [
  "Everything in SYNCLAB — nothing left out",
  "AI music tools: Co-Producer, Generate Stem, Separate Stems",
  "Mastering: the Mastering tool, Sound Check and Studio master on export",
  "All instruments, effects and production tools",
  "Save, export and sync your projects across devices",
];

const FEATURES: Record<PlanLevel, string[]> = { pro: PRO_FEATURES, premium: PREMIUM_FEATURES };

function Item({ children, off }: { children: string; off?: boolean }) {
  const t = useT();
  return (
    <li className={cn("flex gap-2 text-sm", off ? "text-muted-foreground" : "text-foreground")}>
      {off ? (
        <Minus
          className="mt-0.5 size-4 shrink-0 text-muted-foreground"
          aria-label={t("Not included")}
        />
      ) : (
        <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
      )}
      <span>{children}</span>
    </li>
  );
}

/** Monthly / Yearly choice shared by every plan screen. */
export function BillingToggle({
  value,
  onChange,
}: {
  value: Billing;
  onChange: (b: Billing) => void;
}) {
  const t = useT();
  return (
    <div
      role="radiogroup"
      aria-label={t("Billing period")}
      className="mx-auto grid w-full max-w-xs grid-cols-2 gap-1 rounded-sm border border-border bg-surface-2 p-1"
    >
      {(["monthly", "yearly"] as const).map((id) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          onClick={() => onChange(id)}
          className={cn(
            "rounded-sm px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest transition-colors",
            value === id ? "bg-primary text-primary-foreground" : "text-muted-foreground",
          )}
        >
          {id === "monthly" ? t("Monthly") : t("Yearly")}
        </button>
      ))}
    </div>
  );
}

export interface StartChoiceProps {
  /** Free Access can be started (never used on this account). */
  freeAvailable: boolean;
  busy?: boolean;
  onStartFree: () => void;
  onStartPremium: (plan: PlanId) => void;
  /** Fixed "today" for the disclosed dates (tests / SSR); defaults to now. */
  now?: number;
}

/** The ways to start: Free Access (no card) or a 14-day trial of Pro or Premium (card, auto-renews). */
export function StartChoice({
  freeAvailable,
  busy,
  onStartFree,
  onStartPremium,
  now,
}: StartChoiceProps) {
  const [billing, setBilling] = useState<Billing>("monthly");
  const hydrated = useHydrated();
  const t = useT();
  const today = now ?? Date.now();
  // Dates use the visitor's own calendar and language, so they're only shown in the browser.
  const billDate = hydrated
    ? formatPlanDate(today + TRIAL_DAYS * DAY)
    : t("the day your {days}-day trial ends", { days: TRIAL_DAYS });

  return (
    <div className="space-y-4">
      <BillingToggle value={billing} onChange={setBilling} />
      <div className="grid gap-4 md:grid-cols-3">
        <section
          aria-labelledby="start-free-title"
          className="flex flex-col rounded-md border border-border bg-surface-2 p-5"
        >
          <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
            <Music2 className="size-4" aria-hidden /> {t("Free Access")}
          </div>
          <h3 id="start-free-title" className="mt-2 font-display text-2xl">
            {t("{days} Days Free", { days: FREE_ACCESS_DAYS })}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">{t("$0 · nothing to cancel")}</p>
          <ul className="mt-4 space-y-2">
            {FREE_ACCESS_FEATURES.map((f) => (
              <Item key={f}>{t(f)}</Item>
            ))}
            {FREE_ACCESS_MISSING.map((f) => (
              <Item key={f} off>
                {t("Not included: {item}", { item: t(f) })}
              </Item>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            {t(
              "After {days} days, saving and export pause until you pick a plan. Your songs stay in your account.",
              { days: FREE_ACCESS_DAYS },
            )}
          </p>
          <div className="mt-auto pt-4">
            <Button
              variant="secondary"
              className="w-full font-bold tracking-widest"
              disabled={busy || !freeAvailable}
              onClick={onStartFree}
            >
              {t("START FREE")}
            </Button>
            {!freeAvailable && (
              <p className="mt-2 text-center text-xs text-muted-foreground">
                {t("Free Access has already been used on this account.")}
              </p>
            )}
          </div>
        </section>

        {(["pro", "premium"] as const).map((level) => {
          const plan = planIdFor(level, billing);
          const price = PLAN_PRICES[plan];
          const name = PLAN_NAMES[level];
          const top = level === "premium";
          return (
            <section
              key={level}
              aria-labelledby={`start-${level}-title`}
              data-plan={level}
              className={cn(
                "flex flex-col rounded-md p-5",
                top ? "border-2 border-primary bg-primary/10" : "border border-border bg-surface-2",
              )}
            >
              <div
                className={cn(
                  "flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest",
                  top ? "text-primary" : "text-muted-foreground",
                )}
              >
                {top ? (
                  <Crown className="size-4" aria-hidden />
                ) : (
                  <Star className="size-4" aria-hidden />
                )}{" "}
                {name}
                {top ? t(" · everything") : ""}
              </div>
              <h3 id={`start-${level}-title`} className="mt-2 font-display text-2xl">
                {price.label}
                <span className="text-sm text-muted-foreground"> / {t(price.per)}</span>
              </h3>
              <p className="mt-1 text-sm text-foreground">
                {t("First {days} days free", { days: TRIAL_DAYS })}
              </p>
              <ul className="mt-4 space-y-2">
                {FEATURES[level].map((f) => (
                  <Item key={f}>{t(f)}</Item>
                ))}
                {level === "pro" &&
                  PRO_MISSING.map((f) => (
                    <Item key={f} off>
                      {t("Not included: {item}", { item: t(f) })}
                    </Item>
                  ))}
                <Item>{t("Requires a credit card")}</Item>
              </ul>
              <p className="mt-4 text-xs text-foreground">
                {rich(
                  t(
                    "Nothing is charged today. If you don't cancel, {price} per {per} is charged on <b>{date}</b> and then {every} until you cancel. Cancel any time before then in Settings → Account and you pay nothing.",
                    {
                      price: price.label,
                      per: t(price.per),
                      date: billDate,
                      every: price.per === "year" ? t("every year") : t("every month"),
                    },
                  ),
                  { b: (inner, key) => <strong key={key}>{inner}</strong> },
                )}
              </p>
              <div className="mt-auto pt-4">
                <Button
                  variant={top ? "default" : "secondary"}
                  className="w-full font-bold tracking-widest"
                  disabled={busy}
                  onClick={() => onStartPremium(plan)}
                >
                  {t("START {plan} TRIAL", { plan: name.toUpperCase() })}
                </Button>
                <p className="mt-2 text-center font-mono text-[10px] text-muted-foreground">
                  {t("Secure checkout by Paddle · tax added where required")}
                </p>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
