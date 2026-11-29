import { TEST_MODE } from "./test-mode";

/** Small touch devices only: tablets and computers keep their normal browser window. */
export function wantsPhoneFullscreen(coarsePointer: boolean, width: number, height: number) {
  return coarsePointer && Math.min(width, height) <= 600;
}

/**
 * Phones open the app full screen. Browsers only allow full screen from a touch, so the first
 * touch after the page loads asks for it; leaving full screen on purpose is respected until the
 * next load. iPhone Safari has no full-screen mode for pages (only the Home Screen app, see
 * public/manifest.webmanifest), so nothing happens there.
 */
export function installPhoneFullscreen(): () => void {
  const root = document.documentElement;
  if (TEST_MODE || typeof root.requestFullscreen !== "function") return () => {};
  const release = () => {
    document.removeEventListener("click", enter, true);
    document.removeEventListener("touchend", enter, true);
  };
  function enter() {
    const phone = wantsPhoneFullscreen(
      window.matchMedia("(pointer: coarse)").matches,
      window.innerWidth,
      window.innerHeight,
    );
    const installed = window.matchMedia(
      "(display-mode: fullscreen), (display-mode: standalone)",
    ).matches;
    if (!phone || installed || document.fullscreenElement) return;
    release();
    // Refused inside embedded previews; the app simply stays in the normal window.
    root.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  }
  document.addEventListener("click", enter, true);
  document.addEventListener("touchend", enter, true);
  return release;
}
