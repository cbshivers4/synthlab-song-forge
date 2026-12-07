# SYNCLAB Desktop Audio Bridge — protocol spec

Protocol version: **1**. Source of truth in the repo:

| File | What it is |
| --- | --- |
| `src/lib/synclab/bridge.ts` | Studio-side client (control link, plugin list, editor frames) |
| `src/lib/synclab/native-insert.ts` | Studio-side audio link (ring buffers, worklet, control message types) |
| `electron/plugin-bridge.cjs` | Today's bridge: a **scanner only**. It never loads plugin code |
| `electron/main.cjs` | Starts the bridge, owns the token, hands the URL to the page |

## What works today, and what does not

- Works: connecting, the token check, scanning, per-plugin scan results, scan progress.
- Implemented on the studio side but with nothing to talk to yet: `open`, editor frames,
  pointer/wheel/key, `param`, `preset`. The bundled scanner answers `open` with
  `HOST_UNAVAILABLE`.
- Designed and unit-tested, not wired to a host: the audio ring buffers. The audio engine
  currently treats every saved native plugin as "no host" and passes its audio through
  untouched. The `insert-*` control messages below are type definitions only; the studio does not
  send them yet.

Nothing in the studio may show a plugin as loaded unless the bridge sent `opened` for it.

## 1. Transport and security

- WebSocket, bound to `127.0.0.1` only. Never listen on other interfaces.
- Default address for a stand-alone bridge: `ws://127.0.0.1:8787`.
- When Electron starts the bridge it passes environment variables:
  `SYNCLAB_BRIDGE_PORT` (`0` = pick a free port), `SYNCLAB_BRIDGE_TOKEN`,
  `SYNCLAB_BRIDGE_VERSION`. The bridge reports the chosen port to its parent with the Node IPC
  message `{ "type": "ready", "port": <int> }`.
- **Token handshake.** Electron generates 24 random bytes (hex) on every launch. The page asks the
  main process (`synclab:plugin-bridge-info`, trusted windows only) and receives
  `ws://127.0.0.1:<port>/?token=<token>`. The bridge compares the `token` query parameter during
  the HTTP upgrade and answers `401 Unauthorized` and closes the socket when it is missing or
  wrong. No message is processed before that check passes.
- Limits in the current bridge: 1 MiB max WebSocket payload; JSON requests over 64 KiB and binary
  requests are ignored. A host must validate every field of every message and must never trust
  paths or ids from the page.

## 2. Version negotiation

The bridge speaks first. Immediately after the socket opens it sends `hello`:

```json
{ "t": "hello", "name": "SYNCLAB Plugin Scanner", "version": "1.0.0",
  "protocol": 1, "minProtocol": 1,
  "formats": ["VST3", "AU", "CLAP"], "audio": false, "capabilities": ["scan"] }
```

- `protocol`: highest protocol version the bridge speaks. `minProtocol`: lowest it still speaks
  (defaults to `protocol`). A `hello` with no `protocol` is treated as version 1.
- The studio speaks exactly one version (`BRIDGE_PROTOCOL` in `bridge.ts`). It is compatible when
  `minProtocol <= BRIDGE_PROTOCOL <= protocol`.
- Compatible: the studio sends `scan` right after `hello`.
- Not compatible: the studio shows "Incompatible version", clears the plugin list, and sends
  nothing further (no `scan`, no `open`).
- `capabilities`: `"scan"` (can list plugins), `"host"` (can load plugins and open editors).
  The studio refuses to send `open` without `"host"`.
- `audio`: `true` only when processed audio really flows back to the studio.
- Bump `protocol` for any change an older peer would misread. Adding optional fields is not a bump.

## 3. Messages

All JSON frames are objects with a string field `t`. Unknown `t` values must be ignored by the
studio and answered with an `error` by the bridge.

### Bridge → studio

| `t` | Fields | Meaning |
| --- | --- | --- |
| `hello` | see section 2 | First frame on every connection |
| `progress` | `done`, `total` (int), `current` (path) | Scan progress |
| `plugins` | `list: BridgePlugin[]`, `folders: BridgeFolder[]` | Full scan result; ends scanning |
| `plugin` | `plugin: BridgePlugin` | Result of rescanning one plugin; replaces the entry with the same `uid` |
| `opened` | `id`, `uid`, `name`, `width`, `height`, `params: BridgeParam[]` | A plugin instance is loaded and its editor exists |
| `params` | `id`, `params: BridgeParam[]` | Current parameter values of an open instance |
| `closed` | `id` | The instance is gone (closed or crashed) |
| `error` | `message`, optional `code` | Shown to the user as-is. Codes in use: `INVALID_MESSAGE`, `HOST_UNAVAILABLE`, `UNSUPPORTED_REQUEST` |

`BridgePlugin`:

| Field | Type | Notes |
| --- | --- | --- |
| `uid` | string, required | Stable id. Scanner uses `<FORMAT>:<absolute path>` |
| `name` | string, required | |
| `format` | `"VST3" \| "AU" \| "CLAP" \| "AAX" \| "VST2"`, required | Entries with another value are dropped |
| `vendor` | string | |
| `path` | string | Absolute path of the bundle |
| `isInstrument` | boolean | |
| `version`, `category` | string | |
| `status` | `"ok" \| "failed" \| "unsupported"` | Missing means `ok` |
| `error` | string | Plain-language reason, shown beside the plugin when `failed` or `unsupported` |

`BridgeFolder`: `{ path: string, exists: boolean, count: number, custom: boolean }`.

`BridgeParam`: `{ index: number, name: string, value: number (0..1), text?: string }`.

### Bridge → studio, binary (editor image)

```
byte 0            idLen (1..255)
bytes 1..idLen    instance id, UTF-8
remaining bytes   one encoded image of the editor (the studio displays it as image/png)
```

Frames for an id that is not open are dropped.

### Studio → bridge

| `t` | Fields | Meaning |
| --- | --- | --- |
| `scan` | `folders: string[]` (extra absolute folders, max 50) | Scan standard + extra folders |
| `scan-one` | `path` (absolute, known plugin extension) | Rescan one plugin; answer with `plugin` |
| `open` | `uid` | Load the plugin; answer `opened` or `error` |
| `close` | `id` | Unload; answer `closed` |
| `pointer` | `id`, `kind: "down"\|"move"\|"up"`, `x`, `y` (editor pixels), `button` (`-1` = none) | |
| `wheel` | `id`, `x`, `y`, `dy` | |
| `key` | `id`, `kind: "down"\|"up"`, `key`, `code`, `mods: { shift, ctrl, alt, meta }` | |
| `param` | `id`, `index`, `value` (0..1) | |
| `preset` | `id`, `action: "prev"\|"next"\|"save"`, `name?` | |

## 4. Audio link (one insert)

Two single-writer / single-reader ring buffers per insert:

- `toHost`: written by the studio's AudioWorklet, read by the host.
- `fromHost`: written by the host, read by the AudioWorklet.

Layout of each ring (little-endian):

```
Int32[0]  write position, frames, wraps at 2^31   (only the writer stores it)
Int32[1]  read position,  frames, wraps at 2^31   (only the reader stores it)
Int32[2]  capacity in frames
Int32[3]  channel count
offset 16 Float32 interleaved samples, capacity × channels
```

- Readable frames = `(write - read + 2^31) mod 2^31`. Writable = `capacity - readable`.
- Sample slot for position `p`: `(p mod capacity) × channels`.
- Positions are read and stored atomically; neither side blocks.
- The worklet waits until `fromHost` holds `PRIME_FRAMES` = **256** frames, then plays host output.
  That is the insert's fixed latency, on top of whatever the plugin reports.
- If `fromHost` has less than one block available, the worklet plays the dry input for that block,
  counts an underrun, and primes again. Without a host it always plays dry. A channel never goes
  silent because of the link.

Control messages for an insert (defined in `NativeInsertMessage`, not sent yet):

| `type` | Fields | Direction |
| --- | --- | --- |
| `insert-attach` | `insertId`, `uid`, `sampleRate`, `channels`, `blockSize`, `state?` (base64) | studio → host |
| `insert-detach` | `insertId` | studio → host |
| `insert-state-get` | `insertId` | studio → host |
| `insert-state` | `insertId`, `state` (base64) | host → studio |
| `insert-latency` | `insertId`, `samples` | host → studio |
| `insert-crashed` | `insertId`, `message` | host → studio |

### Open question to settle before building the host

The rings are `SharedArrayBuffer`s, which need a cross-origin-isolated page
(`nativeLinkSupported()`). A `SharedArrayBuffer` created in the Electron renderer is not known to
be mappable by a separate native process. Confirm this first. If it cannot be shared, keep the
ring layout and semantics above but carry them another way (for example a native addon in
Electron's main process that owns OS shared memory, or a local socket audio stream), and report
the measured latency. This is a protocol version bump only if the JSON messages change.

## 5. Saved projects

A hosted plugin is saved inside the project as `PluginInstance.native`
(`NativePluginRef` in `src/lib/synclab/types.ts`):
`{ format, uid, name, vendor, state? (base64), latencySamples? }`.

- The host must be able to restore a plugin from `uid` + `state` alone.
- A project opened with no compatible bridge keeps this record unchanged, shows the insert as
  "Bridge required", and passes its audio through untouched. The studio never substitutes a
  built-in effect.
