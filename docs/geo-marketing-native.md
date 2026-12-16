# Geo Marketing: native geofencing and beacons (Phase 3)

The website cannot do background geofencing or beacon scanning, and does not pretend to.
This is what a future iOS/Android app plugs into.

## What already exists
- `geo_campaigns.zones`: `[{ id, label, lat, lng, radiusMiles }]` per campaign (founder-only).
- `geo_beacons`: registered devices (`protocol` ibeacon/eddystone, `beacon_uuid`, `major`, `minor`,
  `proximity`, `campaign_id`, `active`).
- `geo_campaign_events`: accepts `kind = 'beacon'` with `beacon_id`; only server code writes it.
- `src/lib/geo/proximity.ts`: the `ProximityProvider` contract, `PROXIMITY_RULES`, `matchZones`
  and `beaconProblems`. `webProximity` is the web implementation: one foreground reading only.

## What the app must add
1. A signed-in, opted-in endpoint that returns only the active zones and beacons near the caller.
2. iOS: CoreLocation region monitoring and iBeacon ranging; `NSLocationWhenInUseUsageDescription`
   and `NSBluetoothAlwaysUsageDescription` strings that explain the purpose. Do not request
   "Always" location for advertising.
3. Android: Geofencing API and BLE scanning; `ACCESS_FINE_LOCATION`, `BLUETOOTH_SCAN`
   (`neverForLocation` where it applies) and `POST_NOTIFICATIONS`. No `ACCESS_BACKGROUND_LOCATION`
   for advertising.
4. A Settings switch for location offers and one for Bluetooth offers, both off by default, plus the
   OS permission prompt only when the person turns one on.
5. A server route that records a `beacon` or zone event for an opted-in account: campaign, beacon
   and time only, never coordinates or a trail.

## Rules (also in `PROXIMITY_RULES`)
- Off until turned on; can be turned off again.
- Ask at the moment of use, with a plain explanation.
- Foreground access; never background location only for advertising.
- No continuous tracking, no stored position history.
- Never an unsolicited notification to a nearby phone.
