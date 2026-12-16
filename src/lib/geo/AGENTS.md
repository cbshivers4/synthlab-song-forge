# Geo Marketing

- Founder-only dashboard at /geo-marketing (src/components/geo): campaigns and beacons are read and written from the browser under admin-only RLS (has_role), never through a server function that trusts the client; activity rows are written only by server code and totals come from the geo_marketing_report database function, which checks the role itself.
- Promo pages (/go/$slug per campaign, /for/$audience general) share PromoPage and the copy in audiences.ts; every claim there must be a real feature and every screenshot a real capture of the app. Public server functions return only what the page shows.
- Counting: one visit per visitor, day and way of arriving (source "qr" is a scan), only while the campaign isLive; a new account is credited when it was created after that device's promo visit (creditsSignup), and trials/paid are read from free_access_trials and subscriptions at report time, so no payment code changes.
- Only approximate city/region/country from the connection is stored, with a random per-device code. Never store GPS positions.
- GPS geofencing and beacon detection are native-only: proximity.ts is the contract (docs/geo-marketing-native.md), webProximity is a single foreground reading, and screens must say what needs an ad account, a phone app or beacon hardware instead of simulating it.
- QR codes always encode PROMO_ORIGIN (the published site) and load the qrcode package with a dynamic import, keeping it out of server rendering.
