export type InstallPlatform = "android" | "apple" | "other";

/** Chrome/Edge's one-use install prompt; other browsers use the visible manual steps. */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export function installPlatform(userAgent: string, maxTouchPoints = 0): InstallPlatform {
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "apple";
  // iPadOS can present a Mac user agent while still being a touch device.
  if (/macintosh/i.test(userAgent) && maxTouchPoints > 1) return "apple";
  return "other";
}

export function installedDisplayMode(mediaMatches: boolean, appleStandalone: boolean): boolean {
  return mediaMatches || appleStandalone;
}

/** Call in the browser only; the guard keeps server rendering safe. */
export function appIsInstalled(): boolean {
  if (typeof window === "undefined") return false;
  const mediaMatches = window.matchMedia(
    "(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)",
  ).matches;
  const appleStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return installedDisplayMode(mediaMatches, appleStandalone);
}
