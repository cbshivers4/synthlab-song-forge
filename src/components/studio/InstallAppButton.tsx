import { useEffect, useId, useState } from "react";
import { Check, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/i18n/language";
import {
  appIsInstalled,
  installPlatform,
  type BeforeInstallPromptEvent,
  type InstallPlatform,
} from "@/lib/synclab/install-app";

type InstallStatus = "instructions" | "accepted" | null;

/** Uses the browser's real install prompt, with honest manual steps when none is offered. */
export function InstallAppButton() {
  const t = useT();
  const statusId = useId();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<InstallStatus>(null);
  const [platform, setPlatform] = useState<InstallPlatform>("other");

  useEffect(() => {
    setInstalled(appIsInstalled());
    setPlatform(installPlatform(navigator.userAgent, navigator.maxTouchPoints));
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
      setStatus(null);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      setStatus(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const instructions =
    platform === "android"
      ? t("On Android, open Chrome's ⋮ menu and choose Install app or Add to Home screen.")
      : platform === "apple"
        ? t("On iPhone or iPad, open SYNCLAB in Safari, tap Share, then Add to Home Screen.")
        : t("Open your browser menu and choose Install app or Add to Home screen.");

  const install = async () => {
    if (installed || busy) return;
    if (!deferred) {
      setStatus("instructions");
      return;
    }
    setBusy(true);
    setStatus(null);
    // The browser prompt is single-use, even when the visitor dismisses it.
    setDeferred(null);
    try {
      await deferred.prompt();
      const choice = await deferred.userChoice;
      setStatus(choice.outcome === "accepted" ? "accepted" : "instructions");
    } catch {
      setStatus("instructions");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3">
      <Button
        type="button"
        variant="outline"
        className="w-full gap-2 font-semibold"
        disabled={installed || busy}
        aria-describedby={installed || status ? statusId : undefined}
        onClick={() => void install()}
      >
        {installed ? <Check aria-hidden="true" /> : <Download aria-hidden="true" />}
        {installed ? t("SYNCLAB installed") : t("Install SYNCLAB")}
      </Button>
      {(installed || status) && (
        <p id={statusId} aria-live="polite" className="mt-2 text-sm font-medium leading-relaxed">
          {installed
            ? t("Open it from the SYNCLAB icon on your home screen.")
            : status === "accepted"
              ? t("Install accepted. Your browser is adding SYNCLAB to your home screen.")
              : instructions}
        </p>
      )}
    </div>
  );
}
