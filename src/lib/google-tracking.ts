import { permitsOrdinaryAds, updateGoogleAdConsent } from "./ad-consent";
import { TEST_MODE } from "./synclab/test-mode";

/** Supplied by the owner. Purchase reporting stays unwired until its label is verified. */
export const GOOGLE_ADS_ID = "AW-989577184";

export async function syncGoogleTracking(): Promise<boolean> {
  if (TEST_MODE) return false;
  const allowed = await permitsOrdinaryAds();
  // Recheck after asynchronous region lookup; a withdrawal during it wins.
  const latest = await permitsOrdinaryAds();
  updateGoogleAdConsent(allowed && latest ? "granted" : "denied");
  if (!allowed || !latest) return false;
  if (document.querySelector("script[data-google-ads]")) return true;
  window.dataLayer ||= [];
  window.gtag ||= (...args: unknown[]) => {
    window.dataLayer.push(args);
  };
  window.gtag("set", "developer_id.dZjgwMW", true);
  window.gtag("js", new Date());
  window.gtag("config", GOOGLE_ADS_ID);
  const script = document.createElement("script");
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ADS_ID}`;
  script.async = true;
  script.dataset["googleAds"] = "";
  document.head.appendChild(script);
  return true;
}
