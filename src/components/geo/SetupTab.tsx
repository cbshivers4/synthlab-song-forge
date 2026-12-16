import { useState } from "react";
import { CheckCircle2, CircleDashed, LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PROXIMITY_RULES, matchZones, webProximity } from "@/lib/geo/proximity";
import type { Campaign } from "./geo-queries";

const READY = [
  "Campaigns with dates, budget, goals, target places and zones",
  "A promo page and a unique QR code (PNG and SVG) for every campaign",
  "Counting of visits, QR scans, button taps, new accounts, trials and paid plans",
  "Analytics with date ranges, campaign comparison and an exportable report",
  "Zone export (place, coordinates, radius) for an ad platform's location targeting",
];

const NEEDS: { title: string; needs: string; text: string }[] = [
  {
    title: "Showing ads to people in your zones",
    needs: "Needs a Google Ads or Meta (Facebook and Instagram) ad account",
    text: "Ad platforms are how a nearby phone sees SYNCLAB. Create the ad there, paste each zone's place and radius into its location targeting, and use the campaign's share link with ?s=ad as the ad's destination so visits and conversions show up here. Connecting an ad account so campaigns are created for you is not set up yet.",
  },
  {
    title: "Automatic GPS zones (geofencing)",
    needs: "Needs a SYNCLAB app for iPhone and Android",
    text: "A website can read a position once, while it is open and after the person agrees. It cannot watch for a zone in the background. The zone list and the rules below are ready for an app to use.",
  },
  {
    title: "Bluetooth beacon detection",
    needs: "Needs the phone app and physical beacon devices",
    text: "Beacons can be registered now. Detecting them needs the app; browsers cannot scan continuously, and iPhone browsers cannot use Bluetooth.",
  },
  {
    title: "App Store and Google Play buttons",
    needs: "Needs the published store listings",
    text: "The promo pages show these buttons as soon as the store links exist. Until then they show Try SyncLab only.",
  },
];

export function SetupTab({ campaigns }: { campaigns: Campaign[] }) {
  const [state, setState] = useState<
    | { kind: "idle" }
    | { kind: "busy" }
    | { kind: "error"; message: string }
    | { kind: "done"; lines: string[]; accuracy: number }
  >({ kind: "idle" });
  const withZones = campaigns.filter((c) => c.zones.some((z) => z.lat !== null));

  const test = async () => {
    setState({ kind: "busy" });
    try {
      const point = await webProximity.currentPosition();
      const hits = matchZones(withZones, point);
      setState({
        kind: "done",
        accuracy: Math.round(point.accuracy),
        lines: hits.flatMap((h) =>
          h.zones.map((z) => `${h.campaign.name}: inside "${z.label}" (${z.radiusMiles} mi)`),
        ),
      });
    } catch (e) {
      setState({
        kind: "error",
        message: e instanceof Error ? e.message : "The test did not work.",
      });
    }
  };

  return (
    <section className="grid gap-6">
      <div>
        <h2 className="font-display text-base font-bold">Setup and what each part needs</h2>
        <p className="text-sm text-muted-foreground">
          What works today, and what waits on something outside this website.
        </p>
      </div>

      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-bold">Working now</h3>
        <ul className="mt-3 grid gap-2">
          {READY.map((r) => (
            <li key={r} className="flex gap-2 text-sm">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />
              {r}
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {NEEDS.map((n) => (
          <div key={n.title} className="rounded-lg border border-border bg-card p-4">
            <h3 className="flex gap-2 text-sm font-bold">
              <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
              {n.title}
            </h3>
            <p className="mt-1 text-xs font-semibold text-destructive">{n.needs}</p>
            <p className="mt-2 text-xs text-muted-foreground">{n.text}</p>
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-bold">Check a zone from this device</h3>
        <p className="mt-1 max-w-3xl text-xs text-muted-foreground">
          Reads this device's location once to tell you whether you are standing inside one of your
          zones, for example when you visit a store. Your browser will ask for permission. The
          position is used on this screen only: it is not saved or sent anywhere, and nothing keeps
          tracking after the check.
        </p>
        <Button
          className="mt-3"
          size="sm"
          variant="outline"
          disabled={state.kind === "busy" || withZones.length === 0}
          onClick={() => void test()}
        >
          <LocateFixed className="size-4" />
          {state.kind === "busy" ? "Checking…" : "Check my location once"}
        </Button>
        {withZones.length === 0 && (
          <p className="mt-2 text-xs text-muted-foreground">
            Add a zone with coordinates to a campaign first.
          </p>
        )}
        <div className="mt-3 text-sm" role="status">
          {state.kind === "error" && <p className="text-destructive">{state.message}</p>}
          {state.kind === "done" &&
            (state.lines.length ? (
              <ul className="grid gap-1">
                {state.lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            ) : (
              <p>You are not inside any campaign zone (accuracy about {state.accuracy} m).</p>
            ))}
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card p-4">
        <h3 className="text-sm font-bold">
          Privacy rules built into the location and beacon layer
        </h3>
        <ul className="mt-3 grid list-disc gap-1 pl-5 text-xs text-muted-foreground">
          {PROXIMITY_RULES.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
