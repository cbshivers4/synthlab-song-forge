import { TEST_MODE } from "./test-mode";

/** Small touch devices only: tablets and computers keep their normal browser window. */
export function wantsPhoneFullscreen(coarsePointer: boolean, width: number, height: number) {
  return coarsePointer && Math.min(width, height) <= 600;
}

/** Pure: should this touch ask the browser for full screen? */
export function shouldEnterFullscreen(o: {
  phone: boolean;
  installed: boolean;
  active: boolean;
  leftOnPurpose: boolean;
}) {
  return o.phone && !o.installed && !o.active && !o.leftOnPurpose;
}

/**
 * Phones run the app full screen by default. Browsers only allow full screen from a touch, so
 * every touch while the app is not full screen asks for it again: after a refused request, and
 * after the phone dropped full screen while the app was in the background. Leaving full screen
 * on purpose (the phone's back gesture while the app is in front) is respected until the app is
 * next brought back to the front. iPhone Safari has no full-screen mode for pages (only the Home
 * Screen app, see public/manifest.webmanifest), so nothing happens there.
 */
export function installPhoneFullscreen(): () => void {
  const root = document.documentElement;
  if (TEST_MODE || typeof root.requestFullscreen !== "function") return () => {};
  let leftOnPurpose = false;
  function enter() {
    const phone = wantsPhoneFullscreen(
      window.matchMedia("(pointer: coarse)").matches,
      window.innerWidth,
      window.innerHeight,
    );
    const installed = window.matchMedia(
      "(display-mode: fullscreen), (display-mode: standalone)",
    ).matches;
    if (
      !shouldEnterFullscreen({
        phone,
        installed,
        active: !!document.fullscreenElement,
        leftOnPurpose,
      })
    )
      return;
    // Refused inside embedded previews; the next touch simply asks again.
    root.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  }
  const onChange = () => {
    if (
      !document.fullscreenElement &&
      document.visibilityState === "visible" &&
      document.hasFocus()
    )
      leftOnPurpose = true;
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") leftOnPurpose = false;
  };
  document.addEventListener("click", enter, true);
  document.addEventListener("touchend", enter, true);
  document.addEventListener("fullscreenchange", onChange);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    document.removeEventListener("click", enter, true);
    document.removeEventListener("touchend", enter, true);
    document.removeEventListener("fullscreenchange", onChange);
    document.removeEventListener("visibilitychange", onVisible);
  };
}
