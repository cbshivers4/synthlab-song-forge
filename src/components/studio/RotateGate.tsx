import { useEffect } from "react";
import { installSidewaysPopupScroll } from "@/lib/synclab/sideways-scroll";
import { installPhoneFullscreen } from "@/lib/synclab/phone-fullscreen";

/** Physical orientation remains browser-controlled; CSS supplies a sideways canvas. */
export function PhoneOrientation() {
  useEffect(() => {
    document.documentElement.classList.add("phone-sideways-default");
    const releaseScroll = installSidewaysPopupScroll();
    const releaseFullscreen = installPhoneFullscreen();
    return () => {
      releaseScroll();
      releaseFullscreen();
      document.documentElement.classList.remove("phone-sideways-default");
    };
  }, []);
  return null;
}
