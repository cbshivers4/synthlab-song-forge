Sideways-canvas typing uses lib/sideways-keyboard (inputmode="none" + own rotated keys; OS keyboards cannot rotate); keys stop events in window capture so fields keep focus and menus stay open.

Effect recents use stable PluginDef IDs in synclab/recent-effects.ts; both additions and explicit editor openings update that single device-local list so channel, insert and timeline pickers stay synchronized without changing saved songs.

My Library folders (synclab/library-folders.ts): a folder is a name per kind and location; items keep it in their folder field, empty folders live in library_folders (account) or localStorage (device). Folder export/import is a ZIP (zip.ts buildZip/readZip) so phones without a folder picker can round-trip.

Direct Dropbox OAuth (dropbox/) uses single-use database requests bound to the authenticated user, PKCE, and encrypted per-user tokens; only server code reads them. Folder calls and streamed downloads authenticate the caller, never use shared provider tokens, and My Library imports copy through the existing library helper without deleting Dropbox originals. Test mode disables all connection/server actions.

Google Ads purchases are reported server-side from the Paddle webhook (ad-conversion.server.ts, live env only, once per subscription) for accounts with a consented ad click in ad_click_attributions (service-role only); the browser never fires a purchase event because trials convert with no browser present.
