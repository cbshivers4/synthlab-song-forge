Sideways-canvas typing uses lib/sideways-keyboard (inputmode="none" + own rotated keys; OS keyboards cannot rotate); keys stop events in window capture so fields keep focus and menus stay open.

Effect recents use stable PluginDef IDs in synclab/recent-effects.ts; both additions and explicit editor openings update that single device-local list so channel, insert and timeline pickers stay synchronized without changing saved songs.

My Library folders (synclab/library-folders.ts): a folder is a name per kind and location; items keep it in their folder field, empty folders live in library_folders (account) or localStorage (device). Folder export/import is a ZIP (zip.ts buildZip/readZip) so phones without a folder picker can round-trip.
