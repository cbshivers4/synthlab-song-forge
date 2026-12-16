/**
 * Location and beacon integration layer (Phase 3).
 *
 * What a web browser can and cannot do, stated once so no screen pretends otherwise:
 * - A web page CAN read the device position once, in the foreground, after the person taps a
 *   button and allows it. That is the only thing `webProximity` does.
 * - A web page CANNOT watch for a zone in the background, CANNOT scan for Bluetooth beacons
 *   continuously (Safari on iPhone and iPad has no Web Bluetooth at all) and CANNOT send a
 *   notification to a phone that is merely nearby.
 *
 * Reliable geofencing and beacon monitoring need a native iOS/Android app implementing
 * `ProximityProvider` (iOS: CoreLocation region + iBeacon monitoring; Android: Geofencing API +
 * BLE scanning). The contract every implementation must keep is in `PROXIMITY_RULES`.
 * See docs/geo-marketing-native.md.
 */
import { zonesContaining, type Zone } from "./campaigns";

export const PROXIMITY_RULES = [
  "Location and Bluetooth are off until the person turns them on, and can be turned off again in Settings.",
  "Ask only at the moment the feature is used, after explaining why in plain words.",
  "Use foreground (while-in-use) access; never request background location only for advertising.",
  "No continuous tracking and no stored history of positions: keep only that a zone or beacon was met.",
  "Never send an unsolicited notification to a nearby phone; a person must have opted in.",
] as const;

export interface ProximityPoint {
  lat: number;
  lng: number;
  /** Metres, as reported by the device. */
  accuracy: number;
}

/** A registered beacon as a native app would monitor it. */
export interface BeaconRegion {
  id: string;
  protocol: "ibeacon" | "eddystone";
  uuid: string;
  major: number;
  minor: number;
  proximity: "immediate" | "near" | "far";
}

export type ProximityPermission = "granted" | "denied" | "prompt" | "unsupported";

/** What each platform's app must provide. Only `currentPosition` exists on the web. */
export interface ProximityProvider {
  readonly platform: "web" | "ios" | "android";
  readonly backgroundGeofencing: boolean;
  readonly beaconMonitoring: boolean;
  permission(): Promise<ProximityPermission>;
  /** One reading, in the foreground, after a tap. */
  currentPosition(): Promise<ProximityPoint>;
  /** Native only. */
  monitorZones?(zones: Zone[], onEnter: (zone: Zone) => void): Promise<() => void>;
  /** Native only. */
  monitorBeacons?(
    regions: BeaconRegion[],
    onNear: (region: BeaconRegion) => void,
  ): Promise<() => void>;
}

export const webProximity: ProximityProvider = {
  platform: "web",
  backgroundGeofencing: false,
  beaconMonitoring: false,
  async permission() {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) return "unsupported";
    try {
      const status = await navigator.permissions.query({ name: "geolocation" });
      return status.state;
    } catch {
      return "prompt";
    }
  },
  currentPosition() {
    return new Promise<ProximityPoint>((resolve, reject) => {
      if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
        reject(new Error("This browser cannot share its location."));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (p) =>
          resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
        (e) =>
          reject(
            new Error(
              e.code === e.PERMISSION_DENIED
                ? "Location is turned off for this site. Allow it in your browser to run the test."
                : "The device could not work out its location. Try again.",
            ),
          ),
        { enableHighAccuracy: false, maximumAge: 0, timeout: 15_000 },
      );
    });
  },
};

/** Which campaign zones a single reading falls inside. Nothing is stored. */
export function matchZones<T extends { name: string; zones: Zone[] }>(
  campaigns: T[],
  point: { lat: number; lng: number },
): { campaign: T; zones: Zone[] }[] {
  return campaigns
    .map((campaign) => ({ campaign, zones: zonesContaining(campaign.zones, point) }))
    .filter((m) => m.zones.length > 0);
}

export const BEACON_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Problems with a beacon's identifiers, in plain words; empty when it is valid. */
export function beaconProblems(b: { beacon_uuid: string; major: number; minor: number }): string[] {
  const out: string[] = [];
  if (!BEACON_UUID_PATTERN.test(b.beacon_uuid.trim())) {
    out.push(
      "The beacon ID must look like 8-4-4-4-12 letters and numbers (it is printed in the beacon's app).",
    );
  }
  for (const [label, v] of [
    ["Major", b.major],
    ["Minor", b.minor],
  ] as const) {
    if (!Number.isInteger(v) || v < 0 || v > 65535)
      out.push(`${label} must be a whole number from 0 to 65535.`);
  }
  return out;
}
