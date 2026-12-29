Sideways-canvas typing uses lib/sideways-keyboard (inputmode="none" + own rotated keys; OS keyboards cannot rotate); keys stop events in window capture so fields keep focus and menus stay open.

Effect recents use stable PluginDef IDs in synclab/recent-effects.ts; both additions and explicit editor openings update that single device-local list so channel, insert and timeline pickers stay synchronized without changing saved songs.

My Library folders (synclab/library-folders.ts): a folder is a name per kind and location; items keep it in their folder field, empty folders live in library_folders (account) or localStorage (device). Folder export/import is a ZIP (zip.ts buildZip/readZip) so phones without a folder picker can round-trip.

Direct Dropbox OAuth (dropbox/) uses single-use database requests bound to the authenticated user, PKCE, and encrypted per-user tokens; only server code reads them. Folder calls and streamed downloads authenticate the caller, never use shared provider tokens, and My Library imports copy through the existing library helper without deleting Dropbox originals. Test mode disables all connection/server actions.

Google Ads purchases are reported server-side from the Paddle webhook (ad-conversion.server.ts, live env only, once per subscription) for accounts with a consented ad click in ad_click_attributions (service-role only); the browser never fires a purchase event because trials convert with no browser present.

Languages: UI text goes through `useT()` from src/lib/i18n/language.ts with the English sentence as the key (`t("Save")`, `{name}` placeholders, `rich()` for inline tags); one dictionary file per language in src/lib/i18n/strings, lazy-loaded; a missing key shows English, and i18n.test.ts fails when a `t("…")` literal lacks a translation. Language is a device pref, off in test mode; brand/product names and legal pages stay English.

Control names and live values come from one DOM-written label per document (src/lib/control-tip.ts, wording in synclab/control-tip-text.ts), installed in __root and each pop-out window; it reads aria-label/aria-valuetext, so new controls need those rather than their own tooltip, and it never uses React state (no re-render during playback).

Generate Stem uses generate-stem.functions.ts → generate-stem.server.ts with the Gateway SDK and reserveAiUse/refundAiUse, preserving Lyria and account eligibility; it never separates stems, so generation does not restore the removed separator.
