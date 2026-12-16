import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { LegalFooter } from "@/components/legal/LegalPage";
import logoAsset from "@/assets/synclab-logo-neon.jpg.asset.json";
import timeline from "@/assets/promo/synclab-timeline.jpg.asset.json";
import mixer from "@/assets/promo/synclab-mixer.jpg.asset.json";
import synth from "@/assets/promo/synclab-synth.jpg.asset.json";
import drums from "@/assets/promo/synclab-drums.jpg.asset.json";
import djDecks from "@/assets/promo/synclab-dj-decks.jpg.asset.json";
import mastering from "@/assets/promo/synclab-mastering.jpg.asset.json";
import {
  ABOUT_SYNCLAB,
  AUDIENCES,
  SHOT_CAPTIONS,
  STORE_LINKS,
  type ShotId,
} from "@/lib/geo/audiences";
import type { AudienceId, PromoSource } from "@/lib/geo/campaigns";
import { rememberRef, visitorId } from "@/lib/geo/attribution";
import { trackPromoEvent } from "@/utils/geo-marketing.functions";
import { LanguagePicker } from "@/components/LanguagePicker";
import { useT } from "@/lib/i18n/language";

const SHOTS: Record<ShotId, { url: string; w: number; h: number }> = {
  timeline: { url: timeline.url, w: 1440, h: 900 },
  mixer: { url: mixer.url, w: 1232, h: 494 },
  synth: { url: synth.url, w: 1232, h: 1066 },
  drums: { url: drums.url, w: 1232, h: 1066 },
  "dj-decks": { url: djDecks.url, w: 1232, h: 812 },
  mastering: { url: mastering.url, w: 1232, h: 812 },
};

interface Props {
  audience: AudienceId;
  /** Campaign wording; empty uses the page's own. */
  headline?: string;
  subheadline?: string;
  /** Campaign link code, or "" for the general page. */
  slug: string;
  source: PromoSource;
}

const isAutomated = () => typeof navigator !== "undefined" && navigator.webdriver === true;

export function PromoPage({ audience, headline, subheadline, slug, source }: Props) {
  const copy = AUDIENCES[audience];
  const t = useT();
  const counted = useRef(false);

  // Count the visit once and remember the page on this device, so a new account can be credited.
  useEffect(() => {
    if (counted.current || isAutomated()) return;
    counted.current = true;
    rememberRef({ slug, page: audience });
    trackPromoEvent({
      data: { slug, page: audience, kind: "visit", source, visitorId: visitorId() },
    }).catch(() => undefined);
  }, [slug, audience, source]);

  const tryIt = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (isAutomated()) return;
    e.preventDefault();
    const go = () => window.location.assign("/");
    // Count the tap, but never keep someone waiting for it.
    void Promise.race([
      trackPromoEvent({
        data: { slug, page: audience, kind: "cta", source, visitorId: visitorId() },
      }),
      new Promise((r) => setTimeout(r, 700)),
    ])
      .catch(() => undefined)
      .then(go);
  };

  const cta = (extra = "") => (
    <a
      href="/"
      onClick={tryIt}
      className={`inline-flex h-12 items-center justify-center rounded-md bg-primary px-7 text-sm font-bold tracking-wide text-primary-foreground shadow-lg transition-colors hover:bg-primary/90 ${extra}`}
    >
      {t("Try SyncLab")}
    </a>
  );
  const [first, ...rest] = copy.shots;
  const hero = SHOTS[first];

  return (
    <div className="h-[100dvh] overflow-y-auto bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3">
          <Link to="/" className="flex min-w-0 items-center gap-3">
            <img
              src={logoAsset.url}
              alt="SYNCLAB logo"
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-md object-cover"
            />
            <span className="truncate font-display text-sm font-extrabold tracking-[0.2em]">
              SYNCLAB
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-3">
            <LanguagePicker />
            <Link
              to="/pricing"
              className="text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              {t("Pricing")}
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:py-20">
          <div>
            <p className="font-mono text-xs font-bold uppercase tracking-[0.25em] text-primary">
              {t(copy.eyebrow)}
            </p>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              {headline || t(copy.headline)}
            </h1>
            <p className="mt-5 max-w-xl text-base text-muted-foreground">
              {subheadline || t(copy.subheadline)}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              {cta()}
              {STORE_LINKS.appStore && (
                <a
                  href={STORE_LINKS.appStore}
                  className="inline-flex h-12 items-center rounded-md border border-border px-5 text-sm font-semibold hover:bg-accent"
                >
                  {t("Download on the App Store")}
                </a>
              )}
              {STORE_LINKS.googlePlay && (
                <a
                  href={STORE_LINKS.googlePlay}
                  className="inline-flex h-12 items-center rounded-md border border-border px-5 text-sm font-semibold hover:bg-accent"
                >
                  {t("Get it on Google Play")}
                </a>
              )}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              {t("Opens in your browser. Free Access for 14 days, no card needed.")}
            </p>
          </div>
          <figure className="overflow-hidden rounded-xl border border-border bg-card shadow-2xl">
            <img
              src={hero.url}
              alt={t("SYNCLAB screenshot: {caption}", { caption: t(SHOT_CAPTIONS[first]) })}
              width={hero.w}
              height={hero.h}
              fetchPriority="high"
              className="block h-auto w-full"
            />
          </figure>
        </section>

        <section className="border-y border-border/60 bg-card/40">
          <div className="mx-auto max-w-6xl px-5 py-12">
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {t("What is SYNCLAB?")}
            </h2>
            <p className="mt-3 max-w-3xl text-sm text-muted-foreground">{t(ABOUT_SYNCLAB)}</p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {copy.features.map((f) => (
                <li key={f.title} className="rounded-lg border border-border bg-background p-5">
                  <h3 className="text-sm font-bold text-primary">{t(f.title)}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{t(f.text)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-12">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {t("See the real app")}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {t("Screenshots of SYNCLAB running in a browser.")}
          </p>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {rest.map((id) => (
              <figure key={id} className="overflow-hidden rounded-xl border border-border bg-card">
                <img
                  src={SHOTS[id].url}
                  alt={t("SYNCLAB screenshot: {caption}", { caption: t(SHOT_CAPTIONS[id]) })}
                  width={SHOTS[id].w}
                  height={SHOTS[id].h}
                  loading="lazy"
                  className="block aspect-[16/10] w-full object-cover object-left-top"
                />
                <figcaption className="px-4 py-3 text-xs text-muted-foreground">
                  {t(SHOT_CAPTIONS[id])}
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="border-t border-border/60">
          <div className="mx-auto flex max-w-6xl flex-col items-center px-5 py-14 text-center">
            <h2 className="font-display text-3xl font-extrabold tracking-tight">
              {t("Make your next track today")}
            </h2>
            <p className="mt-3 max-w-xl text-sm text-muted-foreground">
              {t("Start with Free Access for 14 days. No card, nothing to install.")}
            </p>
            {cta("mt-7")}
          </div>
        </section>
      </main>

      <footer className="border-t border-border/60 py-8">
        <LegalFooter />
      </footer>
    </div>
  );
}
