import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useRouterState } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { needsAnswer, onConsentChange, readChoice } from "@/lib/consent";
import { CONSENT_NOTICE, saveNoticeChoices } from "@/lib/consent-notice";
import { syncGoogleTracking } from "@/lib/google-tracking";
import { syncAdClick } from "@/lib/ad-click";
import { TEST_MODE } from "@/lib/synclab/test-mode";
import { useT } from "@/lib/i18n/language";

export function CookieConsent() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [advertising, setAdvertising] = useState(false);
  const [gpc, setGpc] = useState(false);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const policy = path === "/privacy";
  const t = useT();

  useEffect(() => {
    if (TEST_MODE) return;
    const node = document.createElement("div");
    node.id = "synclab-cookie-layer";
    document.body.append(node);
    setHost(node);
    let active = true;
    const refresh = () => {
      void needsAnswer(["analytics", "advertising"]).then((needed) => {
        if (active) setOpen(needed);
      });
      setAnalytics(readChoice("analytics") === "granted");
      setAdvertising(readChoice("advertising") === "granted");
      setGpc(
        (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true,
      );
      void syncGoogleTracking();
      void syncAdClick();
    };
    refresh();
    const unsubscribe = onConsentChange(refresh);
    return () => {
      active = false;
      unsubscribe();
      node.remove();
    };
  }, []);

  useEffect(() => {
    if (!open || policy) return;
    const content = document.getElementById("synclab-page-content");
    if (!content) return;
    const wasInert = content.inert;
    const previousOverflow = document.body.style.overflow;
    content.inert = true;
    document.body.style.overflow = "hidden";
    return () => {
      content.inert = wasInert;
      document.body.style.overflow = previousOverflow;
    };
  }, [open, policy]);

  useEffect(() => {
    const node = modal.current;
    if (!open || policy || !node || node.open) return;
    // Native modal focus/inert handling avoids Radix rewriting lazy SSR routes during hydration.
    node.showModal();
    return () => {
      if (node.open) node.close();
    };
  }, [open, policy]);

  useEffect(() => {
    if (!open || !policy || !panel.current) return;
    const node = panel.current;
    const previous = document.body.style.paddingBottom;
    const resize = () => {
      document.body.style.paddingBottom = `${node.offsetHeight + 16}px`;
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(node);
    return () => {
      observer.disconnect();
      document.body.style.paddingBottom = previous;
    };
  }, [open, policy, settings]);

  const save = (a: boolean, ads: boolean) => {
    saveNoticeChoices(a ? "granted" : "denied", ads ? "granted" : "denied", t(CONSENT_NOTICE));
    setOpen(false);
    setSettings(false);
  };
  const showSettings = useCallback(() => {
    setAnalytics(readChoice("analytics") === "granted");
    setAdvertising(readChoice("advertising") === "granted");
    setSettings(true);
    setOpen(true);
  }, []);
  useEffect(() => {
    if (TEST_MODE) return;
    window.addEventListener("synclab:cookie-settings", showSettings);
    return () => window.removeEventListener("synclab:cookie-settings", showSettings);
  }, [showSettings]);
  if (!host) return null;
  const choices = (
    <>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {t(CONSENT_NOTICE)}{" "}
        <Link to="/privacy" className="underline text-foreground">
          {t("Privacy Notice")}
        </Link>
      </p>
      {settings && (
        <div className="grid gap-3 rounded-md border border-border bg-muted/30 p-3">
          <div className="flex items-center justify-between gap-3">
            <span>
              {t("Necessary")}{" "}
              <span className="text-xs text-muted-foreground">
                {t("— sign-in, preferences and checkout")}
              </span>
            </span>
            <span className="text-xs">{t("Always on")}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="cookie-analytics">
              {t("Analytics, provided by Lovable and SaaS Toolkit")}
            </label>
            <Switch
              id="cookie-analytics"
              checked={analytics}
              disabled={gpc}
              onCheckedChange={setAnalytics}
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="cookie-advertising">{t("Advertising, provided by Google Ads")}</label>
            <Switch
              id="cookie-advertising"
              checked={advertising}
              disabled={gpc}
              onCheckedChange={setAdvertising}
            />
          </div>
          {gpc && (
            <p className="text-xs text-muted-foreground">
              {t(
                "Your browser’s privacy signal applies. Analytics and advertising choices are off.",
              )}
            </p>
          )}
          <Button onClick={() => save(analytics, advertising)}>{t("Save choices")}</Button>
        </div>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="min-h-11" onClick={() => save(false, false)}>
          {t("Reject all")}
        </Button>
        <Button
          variant="outline"
          className="min-h-11"
          disabled={gpc}
          onClick={() => save(true, true)}
        >
          {t("Accept all")}
        </Button>
      </div>
      {!settings && (
        <Button variant="ghost" onClick={() => setSettings(true)}>
          {t("Cookie settings")}
        </Button>
      )}
    </>
  );
  const style =
    "grid max-h-[calc(var(--app-vh,100dvh)_-_32px)] w-[min(540px,calc(100%_-_32px))] gap-4 overflow-y-auto rounded-lg border border-border bg-background p-5 text-foreground shadow-xl";
  return createPortal(
    <>
      {!open && (
        <button
          className="cookie-settings-floating fixed bottom-1 left-1 z-[60] rounded border border-border bg-background/95 px-2 py-1 text-xs text-foreground"
          onClick={showSettings}
        >
          {t("Cookie settings")}
        </button>
      )}
      {open && policy ? (
        <div
          ref={panel}
          role="region"
          aria-label={t("Cookie choices")}
          className={`${style} fixed bottom-2 left-1/2 z-[1000] -translate-x-1/2`}
        >
          <h2 className="text-lg font-semibold">{t("Your privacy choices")}</h2>
          {choices}
        </div>
      ) : open ? (
        <dialog
          ref={modal}
          aria-modal="true"
          aria-labelledby="cookie-title"
          aria-describedby="cookie-description"
          className={`${style} fixed left-1/2 top-1/2 z-[1001] m-0 -translate-x-1/2 -translate-y-1/2 backdrop:bg-black/75`}
          onCancel={(e) => e.preventDefault()}
        >
          <h2 id="cookie-title" className="text-lg font-semibold">
            {t("Your privacy choices")}
          </h2>
          <p id="cookie-description" className="sr-only">
            {t(
              "Choose analytics and advertising permissions. You can change them at any time in Cookie settings.",
            )}
          </p>
          {choices}
        </dialog>
      ) : null}
    </>,
    host,
  );
}
