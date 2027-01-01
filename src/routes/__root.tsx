import "../lib/synclab/test-mode"; // must load first: blocks outside requests in ?test=1 mode
import { TEST_MODE } from "../lib/synclab/test-mode";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import consentDefaults from "../lib/consent-defaults.js?raw";
import { CookieConsent } from "@/components/privacy/CookieConsent";
import { LanguageBoot } from "@/components/LanguagePicker";
import { canTrack, onConsentChange } from "@/lib/consent";
import { Toaster } from "@/components/ui/sonner";
import { StudioProvider } from "@/lib/synclab/store";
import { AppProvider } from "@/lib/synclab/app-state";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { installSidewaysModalScroll } from "@/lib/sideways-scroll";
import { installSidewaysKeyboard } from "@/lib/sideways-keyboard";
import { installControlTips } from "@/lib/control-tip";
import { FOUNDER_TOASTER_ID, FounderAlerts } from "@/components/founder/FounderAlerts";
import { VisitTracker } from "@/components/founder/VisitTracker";
import { useIsLandscapePhone } from "@/hooks/use-mobile";
import { SidewaysSelectPicker } from "@/components/studio/SidewaysSelectPicker";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: import("@tanstack/react-router").ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const message = error instanceof Error ? error.message : String(error ?? "");
  // Old and new app code mixed after an update (page left open across a publish): a fresh load fixes it.
  const stale =
    /is not a function|dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk/i.test(
      message,
    );
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
    if (!stale) return;
    // Reload once by itself; if it happens again within a minute, leave the buttons to the user.
    const last = Number(sessionStorage.getItem("synclab-stale-reload") || 0);
    if (Date.now() - last > 60_000) {
      sessionStorage.setItem("synclab-stale-reload", String(Date.now()));
      window.location.reload();
    }
  }, [error, stale]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {stale
            ? "SYNCLAB was updated while this page was open. Reloading loads the new version."
            : "Something went wrong on our end. You can try refreshing or head back home."}
        </p>
        <p className="mt-3 break-words rounded-md border border-border bg-muted/40 px-3 py-2 font-mono text-xs text-muted-foreground">
          Details:{" "}
          {error instanceof Error ? error.message || error.name : String(error ?? "Unknown error")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              if (stale) {
                window.location.reload();
                return;
              }
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#0b0d0e" },
      { title: "SYNCLAB Studio" },
      { name: "description", content: "A one-page Detroit DAW in the browser." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      // Added to a phone's Home Screen, the app opens full screen without browser bars.
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      {
        name: "google-site-verification",
        content: "SmgESHOtIFaO_YBAnehPcFwr15VCXGrKznDF082T1QM",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Sora:wght@500;600;700;800&family=Manrope:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&family=Google+Sans:wght@500&display=swap",
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/app-icon-192.png" },
    ],
    scripts: [
      { children: consentDefaults },
      { src: "https://appbuild.diy/snippets/appbuild-wrapper-sdk.js", defer: true },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => {
    installSidewaysModalScroll();
    installSidewaysKeyboard();
    return installControlTips();
  }, []);
  useEffect(() => {
    // This provider does not read Consent Mode: load only while analytics is permitted.
    if (TEST_MODE) return;
    let active = true;
    const sync = () => {
      void canTrack("analytics").then((allowed) => {
        if (!active) return;
        const existing = document.getElementById("saas-toolkit-analytics");
        if (!allowed) {
          existing?.remove();
          return;
        }
        if (existing) return;
        const script = document.createElement("script");
        script.id = "saas-toolkit-analytics";
        script.src = "https://saastoolkit.ai/saas-analytics-loader.js";
        script.dataset["trackingId"] = "e7db2a9f8a4353244382d17b6079993a";
        script.async = true;
        document.head.appendChild(script);
      });
    };
    sync();
    const unsubscribe = onConsentChange(sync);
    return () => {
      active = false;
      unsubscribe();
      document.getElementById("saas-toolkit-analytics")?.remove();
    };
  }, []);
  // Phone: messages sit small under the top bar, never over the bottom row of tiles, pads or faders.
  const phone = useIsLandscapePhone();
  const phoneToastTop = "calc(56px + var(--banner-h, 0px))";

  return (
    <>
      <div id="synclab-page-content">
        <QueryClientProvider client={queryClient}>
          <AppProvider>
            <StudioProvider>
              {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
              <Outlet />
              {phone ? (
                <Toaster
                  className="toaster group pz-toasts"
                  position="top-right"
                  offset={{ top: phoneToastTop, right: 8 }}
                  mobileOffset={{ top: phoneToastTop, right: 8 }}
                />
              ) : (
                <Toaster position="bottom-right" />
              )}
              {/* Founder alerts: near the top, expire after three seconds or close with × */}
              <Toaster
                id={FOUNDER_TOASTER_ID}
                position="top-center"
                expand
                visibleToasts={6}
                offset={{ top: 64 }}
                mobileOffset={{ top: 56 }}
                toastOptions={{ closeButtonAriaLabel: "Delete notification" }}
              />
              <FounderAlerts />
              <SidewaysSelectPicker />
              <VisitTracker />
            </StudioProvider>
          </AppProvider>
        </QueryClientProvider>
      </div>
      <LanguageBoot />
      <CookieConsent />
    </>
  );
}
