Sideways-canvas typing uses lib/sideways-keyboard (inputmode="none" + own rotated keys; OS keyboards cannot rotate); keys stop events in window capture so fields keep focus and menus stay open.

Effect recents use stable PluginDef IDs in synclab/recent-effects.ts; both additions and explicit editor openings update that single device-local list so channel, insert and timeline pickers stay synchronized without changing saved songs.
