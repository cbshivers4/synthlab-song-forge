import { useIsLandscapePhone } from "@/hooks/use-mobile";
import { useT } from "@/lib/i18n/language";
import { InstallAppButton } from "./InstallAppButton";

/** Phone-only guidance; never changes access to recording or MIDI. */
export function PhoneAvailabilityNotice() {
  const phone = useIsLandscapePhone();
  const t = useT();
  if (!phone) return null;
  return (
    <aside
      aria-label="Phone availability"
      className="my-3 rounded-md border border-border bg-background p-3 text-sm leading-relaxed text-foreground"
    >
      <p>
        {t("Also available on desktop and tablet at")}{" "}
        <a className="font-semibold text-primary underline" href="https://synclabsapp.com">
          https://synclabsapp.com
        </a>
        .
      </p>
      <p className="mt-2">
        {t(
          "On iPhone and iPad, MIDI controllers aren’t supported in Safari. Microphone recording is supported when you allow microphone access.",
        )}
      </p>
      <InstallAppButton />
    </aside>
  );
}
