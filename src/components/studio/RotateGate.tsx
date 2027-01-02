import { useEffect } from "react";
import { installSidewaysPopupScroll } from "@/lib/synclab/sideways-scroll";
import { installPhoneFullscreen } from "@/lib/synclab/phone-fullscreen";

/**
 * Physical orientation remains browser-controlled; CSS supplies a sideways canvas for the
 * studio. `upright` leaves the screen the way the phone is held (sign-in and registration),
 * so those fields are reachable upright or sideways.
 */
export function PhoneOrientation({ upright = false }: { upright?: boolean }) {
  useEffect(() => {
    const releaseScroll = installSidewaysPopupScroll();
    const releaseFullscreen = installPhoneFullscreen();
    return () => {
      releaseScroll();
      releaseFullscreen();
    };
  }, []);
  useEffect(() => {
    if (upright) return undefined;
    document.documentElement.classList.add("phone-sideways-default");
    return () => {
      document.documentElement.classList.remove("phone-sideways-default");
    };
  }, [upright]);
  return null;
}
