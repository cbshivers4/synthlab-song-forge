# Current — Login, Google sign-in, passwords and upright phone login
- [x] Sign-in card rebuilt: Welcome back, Continue with Google (first), Apple, email, password with show/hide, Sign in, Forgot password, Create account; blue accents on the sign-in and new-password screens only.
- [x] Password rules shown before registering (6 characters; leaked/common passwords refused by the sign-in service) and every rejection explained in plain words that stay on screen.
- [x] Registering an email that already has an account sends the person to sign in instead of waiting for an email that never comes.
- [x] Phone login follows how the phone is held (upright or sideways) and scrolls; Projects and the studio stay sideways.
- [x] An ended session returns the Projects screen to sign-in; an open song is never closed for it.
- [x] Checked in the browser: upright/sideways/rotation, show/hide, wrong password, forgot password, leaked password, existing-email registration, new-password page, signed-in phone straight to Projects, sideways studio, sign out. The live Continue with Google button reaches Google's sign-in page.
- [ ] Owner to try before publishing (cannot be done from here): a real Google sign-in, a real new-email registration through the confirmation email, and a real password reset through the emailed link.
- [ ] Owner setting: Google's page says "continue to Lovable" until the owner adds SYNCLAB's own Google credentials under Users → Settings → Sign in methods → Google.

# Current — Phone Add Track and Pad Sampler filter
- [x] Restore the phone's earlier + Track menu: track-type buttons first, then Choose an instrument with the full instrument categories; choosing a sound adds one unarmed track without opening its editor.
- [x] Add a dedicated Pad Sampler Filter page on phone and computer, a Filter shortcut on phone Easy pads, and live cutoff/resonance updates for sounding pads without retriggering.
- [x] Verify both menus, the real filtered audio, phone-sized layouts and the full test suite. Browser checks passed for the phone menu, Easy pads Filter shortcut and live low-pass audio; changed phone screens passed the layout checker. Full suite: 1,964 passed, 16 skipped. The checker still reports unrelated Drum Machine/Synth scope overlaps.

# Current — Voice, attachments and deletion for Musician requests
- [x] The public Recording & collaboration form records voice messages and attaches pictures, audio or other files; text can accompany them or be left out. Up to 5 files, 25 MB each.
- [x] Founder request cards play voice recordings, open private files, copy the sender's email and permanently delete the request with its files.
- [x] The main Messages inbox now has Copy email too.
- [x] Real desktop flow passed with a simulated microphone, two uploaded files, founder playback, both Copy email actions and permanent deletion; phone-size form controls checked at 390×844. Both test rows and all uploaded test files were removed. Full suite: 1,964 passed, 16 skipped. A physical microphone was not tested.

# Current — Attachments in messages
- [x] Send and receive pictures, screenshots, audio and other files in Help Center → My messages; replies work for both the sender and the founder.
- [x] Up to 5 files per reply, 25 MB each; a voice message counts as one. Files stay private to the conversation and are removed when the message is deleted.
- [x] Real signed-in desktop flow passed: incoming attachment, user reply attachment, founder reply attachment, receipt in My messages, opening files and cleanup. Phone 390×844 conversation checked. Full suite: 1,960 passed, 16 skipped.

# Current — Reply to musician requests inside SYNCLAB
- Rule (owner, Jan 1 2027): the founder types the reply inside SYNCLAB and the app emails it to the musician; no mail-app handoff.
- [x] Sender domain notify.synclabsapp.com is active and the app email templates are in place.
- [x] Each reply is stored with its request (the reply text and the time it was sent) and shown on the request card.
- [x] A founder-only server function sends the reply to the address already stored on the request; the browser never supplies the recipient, and a double-pressed Send sends once.
- [x] Checked signed in on the founder dashboard: typed reply, Send reply, "Reply sent" toast, the reply recorded on the card, and a delivered send in the email log. The test row was removed afterwards.
- [x] Full suite 1,956 passed, 16 skipped; build OK.

# Current — Melody Match starter playback
- [x] Add independent Start melody / Stop melody and six Detroit arpeggio starters; choices update the same preview and Start with this melody retains editable notes.
- [x] Computer 1280×1800 and phone 463×960 checks pass for start/stop, unchanged tempo, in-place choice changes, matching-source selection, independent part previews and keeping notes. Ten focused musical tests pass; build OK. Physical devices and listening by ear not checked.

# Current — Detroit electro basslines and arpeggios
- [x] Add eight original Detroit Electro Funk basslines, six Detroit Electro melody starters, six shared selectable electro arpeggios and three new Melody Match bass styles (four variations each).
- [x] Six new musical regression tests pass; desktop 1280×1800 and phone 463×960 checks confirm recipe changes, running previews, arp selection/Another one, added notes and unchanged BPM. Full suite: 1,942 passed, 16 skipped. Not checked by ear or on physical devices.

# Current — Timeline menu and moving holiday decorations
- [x] Restore the compact timeline Add Track dropdown while retaining exact instrument selection; opening a category adds nothing and choosing a sound adds one unarmed track.
- [x] Add seasonal falling particles on login and motion around all existing logo placements; desktop and phone holiday movement, pause and reduced-motion checks passed.
- [x] Follow each person’s country using national public holidays; country override, honest unavailable state and national-only filtering tests added. Browser region is a suggestion, not residence detection.
- [x] Computer, tablet and phone previews verified country switching and logo motion; unavailable-calendar check passed. Full suite: 1,919 passed, 16 skipped. Physical devices were not tested.

# Current — Explicit timeline instrument selection
- [x] Replace automatic synth shortcuts with a shared searchable instrument picker on desktop and phone, including Track menu commands.
- [x] Desktop 1280×1800, tablet 820×1180 and phone 463×960: opening/searching/cancelling add nothing; Rhodes Soul adds one unarmed track with its exact patch, without opening the editor or changing existing tracks. Desktop Track menu and phone menu checked. All 1,916 tests pass (16 skipped); physical devices not tested.

# Current — Choose drum sounds for timeline
- [x] Add a sound picker alongside both existing drum-channel options; move only selected sounds and keep the rest playing in the machine.
- [x] Selected-sound scheduling, banks, retained mixer outputs and returning to one machine covered by 25 drum-channel tests. Phone 463×960 and desktop 1280×1800 preview checks passed; all 1,910 tests passed (16 skipped). Physical devices and account Save/Open were not exercised.

# Current — Individual drum mixer channels
- [x] Add optional individual drum outputs with normal mixer controls and shared drum-machine editing.
- [x] Add split-to-tracks with original retained, banks/patterns preserved and no doubled playback.
- [x] Desktop 1280×1800 and phone 360×670 checks: unity-level outputs, real sound solo/mute, mixer fader, split without doubled audio and uninterrupted transport. Fifteen regression tests cover banks, JSON persistence, collaboration projection, routing and offline scheduling. All 1,899 tests passed (16 skipped). Physical devices and actual account Save/Open were not exercised.

# Current — Voice messages and sheet music
- [x] Voice messages: record in Help → Contact Support / Report a Problem; founder records voice replies in Analytics → Messages; senders hear them in My messages. Recorder checked with a simulated microphone; a real sent voice reply was not tested end to end.
- [x] Sheet music per instrument (File → Sheet music…, phone MENU → Sheet music): notation view, print/PDF, MusicXML. Checked at 1280×1800 and 740×360; the print window itself was not exercised.

# Completed — Musician recording and collaboration requests
- [x] Added a dedicated public musician request form for recording and collaboration requests, with validated fields and bot protection.
- [x] Store each request privately and show the newest requests in a founder-only dashboard section.
- [x] Send one owner notification per new request to the project owner’s Lovable sign-in address.
- [x] Verified a real public submission, a sent owner-email event and the founder list; removed only the test row. All 281 test files passed; phone-size form check passed.

# Current — Message colors and stationary phone keyboard
- [x] White message cards with black text; transparent surroundings and no collapsed cards peeking behind phone messages.
- [x] Keep the recording-position strip out of the instrument layout so count-in completion never shifts the keyboard.
- [x] Preview checks at 360×670 and 740×360: white/black messages, transparent surroundings, collapsed stack hidden, identical keyboard bounds before/during/after count-in, a synth-key tap captured as a note, and Stop. Thirteen recording timing tests pass. Desktop 1280×1800 message styles checked. Physical phones not tested.

# Current — Melody Match preset rhythm
- [x] Confirmed the BPM stays unchanged; the extended synth sounds' own arpeggiators were re-sequencing generated notes.
- [x] Keep Melody Match's written rhythm for every synth part: sound presets no longer re-sequence generated notes with their own arpeggiator.
- [x] Regression tests pass; desktop test-mode checks at 1280×1800 covered Chords, Answer melody, Arpeggio, Stabs, FX and Bassline with Cascade Arp. BPM stayed 120, playback continued and no steps were missed. Physical devices and listening by ear were not tested.

# Current — Phone keyboard direction
- [x] Confirmed owner wants the typing keyboard aligned with the sideways phone app, not the native upright keypad.
- [x] Native editing is suppressed before tapping into a field, including Android number inputs that ignore inputmode; Phone keys and leaving the field restore native editing.
- [x] Eight keyboard tests pass; previews at 360×669 and 412×915 entered 85 BPM through aligned keys with the field uncovered. Phone keys and rotation restore native editing; 740×360 phone and 1280×1800 desktop retain normal typing. Build OK; physical phone keyboard not tested.

# Current — Audible tempo when arming
- [x] Arming a track while stopped sounds a steady metronome at the current tempo, with the first beat accented. Shared phone/computer and MIDI arm state; no song start or recording until requested.
- [x] Disarm or Stop silences the guide; rearm starts it again. Play/Record hand off without doubled clicks; existing recording count-in and its slim phone strip retained. Metronome sound/volume preferences retained.
- [x] Five focused timing/audio-unlock tests pass. Real master-audio capture in local test mode at 1280×1800 and 360×670 measured 0.5-second beats at the demo's 120 BPM; disarm, Stop, rearm and recording count-in passed. Physical phone/controller not checked.

# Current — Restyle four tools; remove only stem separation
- [x] Keep Hum to Beat, Convert Voice and Mastering; restore Generate Stem with its previous AI-access rules and music model, without stem separation.
- [x] Clearer lettering, larger mastering/pitch knobs and teal/blue white-letter buttons on those four tools only, phone and computer. Other instruments/effects unchanged.
- [x] Remove Separate Stems from navigation, search and appearance; no saved music touched.
- [x] All four sections opened at 1280×1800 and sideways phone 360×670; colored keys, 64px knobs and voice/mastering keyboard adjustments checked without page errors. Focused tests pass; build OK.
- Not exercised: real paid music generation, physical phone recording or the owner's saved projects.

# Current — SYNCLAB free, no card
- Rule (owner, Dec 28 2026): the whole app is free with no card; AI tools stay off for free accounts (founder and existing Premium only); stop charging the one $9.95 subscriber.
- [x] Plan rules, account card and badge; database lets every signed-in account save; mastering free; AI tools unchanged (founder + older Premium).
- [x] Prices and trial offers removed from sign-in, pricing, promo pages, help, legal pages and campaign email copy (six languages).
- [x] The only subscription was a test-mode one (no real money; no live subscriptions exist); set to cancel at its period end.
- [x] Sign-in and pricing pages checked at 1280×1800 and 360×670; 1,853 tests and build pass. Not exercised: a real non-founder account saving a song and seeing its account card (no such test login here).
- [ ] Owner: the 30-day emails are sent from Loops, so the copy there still mentions trials and prices until it is replaced with the new wording shown on the founder dashboard.

# Current — Repeated playback freezes
- Measured a 12-channel Melody Match song on a deliberately slowed (4×) computer: the screen was saturated by track level meters re-laying-out the timeline 20×/s, the whole ruler redrawing every step, every track row and clip redrawing on Play/Stop, and silent synth parts being built for every note.
- [x] Meters scale instead of resize; ruler/overview playheads isolated; rows and clips ignore Play/Stop; short song notes skip silent oscillators/LFOs/noise (same sound, already used on phones).
- [x] Slowed run, 15 s: frame gaps over 60 ms 103 → 19, skipped steps 18 → 7, long screen stalls 94 (9.1 s) → 8 (1.8 s). Normal speed: steady playback has no gaps; Play-press stall ~640 → ~235 ms. 1,857 tests and build pass; timeline, playheads and meters checked at 1280×1800.
- [ ] Not confirmed on the owner's computer or song (recording could not be reproduced exactly; audio thread load not measurable here). Remaining Play-press stall is mostly preview-only overhead plus the follow scroll.

# Current — Playback start and MIDI response
- Rule: Play starts promptly; MIDI sliders, knobs and buttons change the sound and visible control without waiting for a whole-studio redraw.
- Code audit: desktop/phone timeline and mixer, learned synth/drum/sampler/track and bus effect knobs, factory CC/Mackie buttons, master, custom buses, aux returns and VCA groups. Fixed delayed feedback paths plus custom-bus audio/VCA hardware commits. DJ controls act directly; external MIDI, learned pad triggers, Pad Sampler and Live View registered actions dispatch without paced track commits. Song MIDI clock uses the shared transport; Live Drummer/Keys intentionally follow song/bar timing. Export and Cloud functions do not handle hardware messages. These additional paths were code-read, not all exercised with hardware.
- [x] Immediate timeline and learned knob feedback; keep live positions until their screen commit, and apply controller switches to audio immediately.
- [x] Start scheduling before passive screen work and reduce the ready-song lead-in.
- [x] Desktop simulated hardware faders followed each painted frame; learned synth cutoff, pan, mute/solo press-release and MIDI Play/Stop checked. First master signal ~26–32 ms on the local demo; no skipped steps in the short playing-control check. Fifty-six regression tests and build pass. Physical controller, the owner’s saved song and speaker latency remain unverified.

# Current — Playback control-tip trial
- [x] Applied the owner-uploaded hover suppression during advancing song playback; live knob/slider values remain visible.
- [x] Five focused tests and desktop 1280×1800 preview checks pass: stopped hover, playing hover suppression, live slider adjustment, playback continuation and stopped hover recovery; zero additional skipped steps in the short demo check.
- [ ] Original repeated freezes remain unconfirmed: waits on the owner trying this change with the affected song/computer; this is a control-tip trial, not a verified cure for that recording.

# Current — Support email alerts
- [x] Authenticated support/contact/problem submissions store under caller RLS before owner notification; private attachments stay in the Messages inbox, duplicate clicks and honeypot email are blocked. No email domain, queues or new tables required.
- [x] Signed-in desktop support test reached My messages and Lovable recorded a sent owner notification; only its exact test row was removed. Sixteen focused support tests and build checked. Physical devices and delivery into the owner’s mailbox not independently inspected; hourly email allowance can skip a notification without losing its stored message.

# Current — Set date and time
- [x] Settings Date & time: custom displayed clock with seconds, device-local adjustment, ticking and reset to device time; help documents display-only limits.
- [x] Desktop 1280×1800 and phone 740×360: setting, ticking, reload persistence, invalid-date handling, reset and unchanged playback/tempo pass; two clock rule tests and build pass. Physical devices not tested.

# Current — Melody-first matching and drum kits
- [x] Original two-bar melody starters create editable notes without needing an existing beat; existing channels stay untouched.
- [x] Whole-kit and per-drum choices drive live previews, waveform rendering and added whole/separate drums; named drum presets retain kit choices. Desktop 1280×1800 and phone 740×360 checks pass with playback continuing; focused rules tests and build checked. Physical devices and listening by ear not tested.

# Current — Complete Melody Match verses
- [x] Keep full typed phrases and whole repeated verses; remove added air from typed speech and allow enough bars for long phrases.
- [x] Desktop and landscape phone: six-second audio retains its ending through Say, Sing and repeat renders; imported verse becomes an eight-second complete cycle with matching loop end. Timing and clean-speech tests pass; build OK. Paid generated speech and physical devices not tested.

# Current — Studio readability
- [x] Larger, stronger text on all five AI tools, Melody Match, left tools menu, timeline bars and track names; orange active Mute and yellow active Solo with dark bold lettering.
- [x] Desktop and landscape phone timeline, Mute/Solo clicks, Hum to Beat and Melody Match checked; all four paid AI panels inspected signed in on desktop without generating or saving. Build OK. Physical devices and paid AI generation not exercised.

# Current — Easier all-in-one beat workflow
- [x] Computer-only opt-in All-in-one beat screen: timeline above the existing editor and mixer, Instrument/Notes/Effects shortcuts, previous/next channel, timeline resizing, independent scrolling and Standard screen return. Phone unchanged, logo and musical settings untouched; device-local layout, manual Save retained. Help updated.
- [x] Four workspace tests, build and targeted lint passed. Browser checks at 1280×1800 and 1366×900 passed for instrument/channel switches, Notes/Effects, real fader changes while playing, timeline resizing, reload persistence and Standard screen return; zero additional skipped steps. Phone 360×670 ignores the computer preference. Physical monitors, large-song stress and account save/reopen not checked.

# Dec 27 — Vocal comping
- [x] AUDIO TOOLS → VOCAL COMP: existing/loaded aligned take lanes, exact section splits/merges, selected takes, 2–100 ms joins, background 24-bit WAV preview, dry Play/Stop and guarded Apply; originals and imports preserved under clip.alts without truncation. Same timeline position and length; manual Save and normal Undo/Redo retained. Draft choices are not saved.
- [x] Eleven focused audio/timing/preservation/cancel tests and all 1,702 shared studio tests pass; build and targeted lint clean. Desktop 1280×1800, landscape phone 740×360 and sideways phone 360×670 checks passed for section choices, short-take protection, preview invalidation, dry audition, Apply, original/import preservation, stereo WAV/pitches/join continuity, Undo/Redo and closing without Apply; zero additional missed steps. Help updated. Not checked by ear on real vocals, physical devices, ten-minute/many-take stress or Cloud save/reopen.

# Dec 27 — Mix Assistant
- [x] Mixer → Mix Assistant: editable roles/focus, six-second real peak measurement, preview, atomic guarded Apply and Undo; free/on-device, faders only, active/locked volume automation and silent/muted/bypassed channels preserved. Manual Save unchanged.
- [x] Eight focused rules tests and all 1,691 shared studio tests pass; build OK, targeted lint has no errors. Desktop 1280×1800, landscape phone 740×360 and sideways 360×670 checks passed for stopped guard, measurement, protected automation, stale proposals, Apply/Undo and Cancel with zero additional missed steps. Help updated. Not checked by ear, on physical devices, large sessions or Cloud save/reopen.

# Dec 26 — On-screen motorized faders
- [x] Shared mixer faders and isolated dB readouts follow heard Volume automation without changing saved levels; same 20 fps display clock, manual slider gestures retained.
- [x] 11 focused tests pass; desktop/phone browser checks passed for rising/falling caps, live readout, Stop reset, Off/manual keyboard control and Touch recording; measured desktop playback with zero missed steps (without full-window screenshot capture). Help updated. Physical devices and large-session stress not checked.

# Dec 26 — Help & Support capability guidance
- [x] Add searchable capabilities/limits overview, audio clip tools, Melodyne round trip, Bounce in place and device recovery articles; keep existing Track Stacks and screen-size guides.
- [x] Correct stale account-save, phone track-colour and tape/cassette guidance; keep support contact delivery unchanged.
- [x] Preview checks passed for search and all five new expanded articles; capability limits and recovery guidance visible, build OK. Physical phone layout and support-message sending not re-tested; no support delivery or audio logic changed.

# Dec 26 — Whole-app monitor sizing
- [x] View → App screen size and Appearance slider (75–150%, reset); desktop-only device preference, whole-studio sizing and window-height fit; phone excluded, music untouched.
- [x] Five focused tests pass. Browser checks at 1280×1800 and 1158×986: 80%/150% fill the monitor, menu placement, reload persistence, Appearance reset, scaled loop-end keyboard edit, and switching to phone clears scaling. Build OK. Physical monitors, detached windows and playback stress not checked.

# Dec 24 — Bounce in place
- [x] Track menu → Bounce in place: prints the track with its own effects (2 s tail when effects are on) to a new BOUNCE audio track that inherits fader, pan, bus, VCA, sends and stack; original muted, not removed; repeated bounces are numbered.
- [x] Five focused tests; desktop browser at 1280×1800 bounced the bass during playback with 0 missed steps, level/pan carried over, 8 s clip for 4 bars at 120. Not checked: listening by ear, phone menu tap, long songs, Cloud save/reopen.
- [x] Short phones: Track Stacks button moved into the phone mixer's top row (its own row cut off channel buttons at 312px tall).

# Dec 24 — Track Stacks
- [x] Track Stacks: create/name/edit members, shared linked fader, collapse in timeline and mixer, ungroup keeps all tracks and levels. Reuses saved/shared folders; existing bus/VCA routing, notes and effects retained.
- [x] Seven focused tests plus existing mixer/history tests; all 1,783 studio tests pass. Desktop browser checks creation, relative fader balance, zero/reset, live sound, collapse and Undo/Redo with no missed steps; sideways phone checks creation, rename, membership, fader and ungroup. JSON save/reopen tested; real Cloud save/reopen, a second live collaborator and physical phone not exercised.

# Dec 24 — Audio clip tools
- [x] AUDIO TOOLS in the audio clip editor: Warp (markers, hits to grid, fit to bars, pitch kept), Strip silence with fades, Chords (on-device, add as chord track), Lyrics (AI, timed lines, editable), Note pitch (own note editor) and Melodyne WAV round trip. Clip gain and fades were already in the editor; gain knob now labelled CLIP GAIN.
- [x] 15 focused tests on generated audio; browser at 1334x986 in test mode exercised every tool on an imported recording; lyric service tried once on a generated spoken line (timed lines returned). Not checked: phone layout, listening by ear, long songs, Cloud save/reopen of warped clips, lyrics through a signed-in account. ARA/Melodyne inside the app is not possible in a browser and is stated as such.

# Dec 24 — Compact computer timeline
- [x] Medium 104px desktop lanes and tighter 64px bar spacing; matching ruler and unchanged 360px logo. Browser checks at 1334×986 confirm alignment, visible controls and keyboard resizing; build OK. Phone presentation and audio processing unchanged.

# Dec 24 — Granular space textures
- [x] Twelve original space textures added to the existing Granular Synth and regular preset browser; SPACE TEXTURES picker, stars/arrows, existing sources and controls retained. Not copied samples or the SpaceCraft dual engine.
- [x] Browser at 1280×1800 and 360×670: texture selection, measured non-clipped audio, live switches and grain edits preserve playback and notes; readable picker checked. All twelve measured distinct spectra (minimum distance 0.86); all 1,645 sound tests pass and build OK. Physical phone, listening by ear and Cloud save/reopen not checked.

# Dec 24 — Acid Bass classic models
- [x] Classic Models in Acid Bass: SH-101-style source mixer/sub/manual pulse width/portamento/arpeggio and MS-20-style dual oscillators/ring/high-low filters/envelopes/signed patch connections; four recipes per model, existing controls retained.
- [x] Browser at 1280×1800 and 360×670: model switches, pulse/filter knobs, ring, arp and MG→HP edits preserve playback, notes and 303 memories; phone scroll reaches patching. Eight presets produce non-clipped audio and distinct measured spectra (minimum distance 0.42). All 1,642 sound tests pass; build OK. Physical phone, MIDI hardware, listening by ear and Cloud save/reopen not checked. External CV/ESP, hardware self-oscillation, automatic PWM and original 100-note SH-101 sequencing are not implemented. Dev-only source-tag Fragment warnings were observed on the phone; no page errors.

# Dec 24 — First-pass playback
- [x] Keep the song clock at the requested start while active recordings/samples decode; warm songs start immediately, and Stop cancels pending playback.
- [x] Browser audio capture at 1280×1800 and 360×670: cold first pass, warm replay and Stop during loading pass. All 1,636 sound tests pass; physical phone and the owner's specific song not tested.

# Current — DJ deck choice
- [x] MIX WITH offers Turntables / Pioneer CDJ-style on phone and desktop, with digital displays and jog-wheel scratching/seeking on the same live deck engine.
- [x] Browser at 1280×1800, 360×669 and 740×360: uploaded files on both decks keep playing through style switches; audio sources, gain, crossfader and active mix recording retained. Jog keyboard seek and return to tone-arm view pass. 53 DJ tests pass. Physical phones/controllers not tested; on-screen CDJ styling does not add hardware support.

# Current — Reverse recordings
- [x] Clip Reverse now changes playback, with a forward reset; whole-track / loop / fractional-bar ranges print 24-bit reversed audio on a new muted channel, keeping the original and manual saving.
- [x] 38 focused tests pass. Browser at 1280×1800 and 360×669: short and whole-track recordings, clean peaks, continuing song playback and clip direction reset pass. Actual trimmed PCM plays backwards. Physical phone, long-song stress and Cloud save/reopen not exercised.

# Current — TB-303-style Acid Bass
- [x] Classic tone bank, pitch/time writing, ties, 1–16 steps, 64 memories and chain materialization.
- [x] Phone/desktop test-mode controls pass; 38 focused tests pass. Actual offline sound engine: all seven tone controls change audio, accent raises level/brightness, slides have no silent blocks or clipping. JSON save/open and shared scheduling tested; actual Cloud save/open, physical MIDI and phone speaker not exercised. Slides do not cross the whole sequence loop boundary; modelled sound, not identical hardware.

# Dec 22 — Desktop playback pauses while tweaking
- [x] Timeline rows, menu bar, tool rail, toolbars, status bar, shortcuts and live-player bridges no longer redraw on sound/mix edits; closed preset browser and closed drop-down options are not rebuilt; Melody Match voice knobs render once the hand rests (180 ms) and queue the song ahead first.
- [x] Measured on production builds (before vs after, 3-channel demo, CPU slowed 3x): page-busy time while dragging fell on Mixer 1.7 s -> 0.4-0.65 s and Melody Match 8.9 s -> 2.1 s; synth, drums and Melody Generator about the same. 0 missed beats before and after; an actual stop was never reproduced. Remaining per-move hitch (0.1-0.2 s at 3x) is mostly browser drawing of the open screen, not measured on a large song or the owner's computer.
- [ ] If stops remain after publishing: need which screen and how many channels/effects; next step is cutting what the open editor itself redraws and paints per move.

# Dec 21 — Pads, navy Open instrument, FX list, piano keys
- [x] Phone drum pads play on finger touch-down, once per tap (17/17 at 360×669 and 740×360; mouse click once on desktop). All 828 pads across 50 kits measured non-silent and level; real phone not tested.
- [x] Navy "Open instrument" button on phone and desktop timeline; FX Rack effect list no longer clipped inside inner boxes; piano roll keys drawn as a real keyboard in every theme.

# Dec 21 — Individual effect displays and phone fit
- [x] Varied useful displays, screen-free simple pedals, large knobs and dynamics sliders; preserve audio and settings.
- [x] All 76 built-in effects checked in mixer windows at 360×669 and 740×360: whole-device fit, no scrolling, control keyboard edits and Close; all 76 desktop rack faces checked at 1280×1800. Six FX playing edits and phone rack fit also checked at 669×312. 87 effect tests pass; physical phones not tested.

# Dec 20 — Compact effect faceplates
- [x] Removed Six FX's stretched empty section height, tightened tall/desktop/module panels, and retained all controls and fixed exits.
- [x] Six FX windows checked at 360×669, 740×360 and 1280×1800: all six menus/eight knobs retained, Amount edit while playing, Close reachable, no horizontal overflow. Six representative rack devices checked at all three sizes; nine effect tests pass. Full all-device stress scan was stopped; physical devices and every effect individually were not checked.

# Dec 20 — Phone drum-roll tools
- [x] Expose desktop quick-fill/sample/rhythm/probability controls in phone drum roll; drum-name tap opens Tools, desktop actions unchanged.
- [x] Browser at 360×670, 740×360 and 1280×1800: quick fill, Flam, Roll and Probability update the real drum while playback continues; no page errors. Eleven existing drum-action tests pass. Physical phone and sample-file import not tested.

# Dec 20 — Phone splash and Robot Voice gate
- [x] Smaller phone-only splash logo; desktop stays 290px. Browser checked at 360×601, 740×360 and 1280×1800.
- [x] Adjustable noise gate shared by all Robot Voice outputs and saved voices; Off preserves old voices. All 25 voice tests pass; Gate keyboard edits and visible layout checked at all three sizes with no page errors. Physical phone not tested.

# Dec 19 — Guitars & Basses
Done: 8 guitars + 6 bass guitars (modelled strings, guitar.ts), 24 presets, panel on phone and desktop, Add track/tools entries, STRUM for chords, help article. Checked at 360x669, 740x360, 1280x1800 (add, pick type, chord playback audible, no missed steps). Physical devices not checked.

# Dec 19 — Piano-roll chord entry
- [x] Shared chord picker with single-note entry, individual editable chord notes and bounded placement; existing music preserved.
- [x] 28 focused tests pass. Browser at 360×669, 740×360 and 1280×1800: Major, Minor, Minor 7th and single-note taps place expected pitches; menu choices preserve ongoing playback. Physical devices not tested.

# Dec 19 — Sample bank order and phone drum controls
- [x] Auto · A first fills available pads in A/B/C/D order, with source replacement confirmation and destination-bank selection; explicit destinations retained.
- [x] Phone SOUND has named instrument buttons and shares the desktop Pitch/Filter/Amp/Sample/Shape/Choke controls. PADS exposes Instrument controls; STEPS selection carries into SOUND. Desktop unchanged.
- [x] Browser at 360×670, 740×360 and 1280×1800: real import/16-chop/source-confirmation passes; phone A1–A16 populated and B empty. Kick/snare/hat edits preserve other drums and hit positions while playing. Bank-order tests cover A/B/C/D and holes. Saved songs untouched; physical devices not checked.

# Dec 19 — Full piano-roll keyboard
- [x] Full 128-note MIDI keyboard scrolls vertically on phone and desktop with a sideways-safe right scrollbar; key/grid alignment and existing notes retained.
- [x] Browser at 360×670, 740×360 and 1280×1800: real vertical thumb drag, C2/C6 note entry on the same track, range endpoints, alignment, continuing playback and phone horizontal following pass. 19 focused tests pass; physical devices not tested.

# Dec 19 — Phone dropouts, song end and timeline follow
- [x] Stop non-looping playback at the heard song boundary (normal and late scheduler passes), park at the end and use the existing recording finalizer. Both layouts share the same scheduler; exports already render a finite non-looping range.
- [x] Phone timeline always follows while playing; zoom/resize resubscribe and phone Follow controls agree. Stopped manual scroll and desktop Follow choice remain. Shared piano rolls already follow; no change to independent DJ/tape/looper playback.
- [x] Phone-only 0.35 fixed headroom, 35 Hz sub-bass cut and oversampled ceiling; 0.6 s song scheduling reserve, without changing live faders/knobs, saved music or exports. Browser at 360×670 / 740×360: no silent capture blocks, peaks <0.60, zero missed steps, suspension recovery, non-looping end and Loop-on wrap pass. Desktop end/wrap pass at 1280×1800. 46 focused tests pass.
- [ ] Physical Android speaker dropouts/distortion remain unconfirmed; owner hears them on the phone speaker. Waiting for a physical-phone retest or a short recording showing the cut-out; simulated playback cannot confirm speaker distortion.

# Dec 19 — Phone sound going in and out
- [x] Measured cause: the phone-only compressor swung the level by ~18 dB on each kick. Replaced by fixed headroom plus a static ceiling curve (no time-varying gain); browser measurement confirms a steady level below full scale. Physical phone not tested.
- [x] Same rule elsewhere: Live Looper's always-on reacting limiter replaced by the same fixed ceiling (level matched). User-set compressors, mastering and Sound Check rooms left as chosen.

# Dec 19 — Android kick/bass distortion
- [x] Test mix exceeded full scale (1.68 peak); add phone-only listening headroom/compression, without changing mixer settings or exports.
- [x] Attempt recovery from visible phone audio interruptions without stopping/restarting the song.
- [x] Android-emulated browser: output peak below 0.88 with zero samples over full scale; simulated audio suspension resumes the same context, song stays playing, zero missed steps. Desktop has no protection chain. Nine focused tests pass. Recorded capture remains unchanged.
- [ ] Physical cut-out diagnosis continues in the current phone-playback task above; a recording or physical-phone retest is needed. Do not call simulated browser checks a physical-speaker fix.

# Dec 19 — Phone piano roll follows playback
- [x] Shared phone piano roll follows the live playhead during playback/recording, preserving desktop behaviour and stopped navigation.
- [x] Actual playback, later bars, zoom and real loop wraps pass at 360×670 and 740×360 in Sync 4/Acid Bass/Poly Synth rolls; stopped scrolling and unchanged notes checked. Desktop does not auto-scroll at 1280×1800. 18 focused tests pass. Physical phones and recording not exercised.

# Dec 19 — Phone piano roll scrolling
- [x] Every compact piano roll has a visible sideways-safe horizontal scrollbar above the grid; computer navigation unchanged.
- [x] Browser: real touch thumb dragging, arrows, zoom, unchanged notes and drawing after scrolling pass at 360×670 and 740×360; standalone and synth rolls checked (Sync 4, Acid Bass, Poly Synth). Computer navigation remains visible at 1280×1800. Physical phones not tested.

# Dec 19 — Phone track order and linked colours
- [x] Larger touch-safe Up/Down buttons and a dedicated visible scrollbar keep lower tracks reachable.
- [x] Phone mixer, channel window and timeline share the exact selected colour, including red (owner choice).
- [x] Browser: repeated Up/Down while playing, matching mixer order, red/purple picker colours and 11-track scrolling pass at 360×670 and 740×360. 24 focused tests pass. Real phone hardware not tested; desktop presentation unchanged.

# Dec 19 — New matching bridge music
- [x] Style, source-note track/key, bassline and melody pattern choices per bridge.
- [x] Rule tests cover matching, absolute takes, meter, distinct choices and bounded placement.
- [x] Phone/computer: audible preview signal, live choices, bounded notes, replacement, preserved source notes, one active bridge preview and manual key verified. 33 focused tests pass; physical devices/listening by ear not checked.

# Dec 18 — Arrangement templates
- [x] Named arrangements reuse parts, track choices, bridge pitch and fades through account-backed My presets.
- [x] Three rule tests pass; save, apply, Undo and reload verified on phone/computer with disposable test songs. Live account syncing not exercised.
# Dec 18 — Phone sampler and timeline
- [x] Keep Easy pads source buttons and All controls together; opened full controls in both phone orientations.
- [x] Show and check the right-edge track scrollbar on phone; tapping it reaches lower tracks in both orientations.
# Dec 18 — Startup scan
- [x] Real 0–100% checks, automatic exit and Skip verified on phone/computer. Three progress/failure/cancellation tests pass. No native plugin scan or audio permission request added.

# Dec 18 — On-beat Melody Match vocals and vocoder
- [x] Fit typed Say/Sing to melody attacks, use all phrase pieces and preserve timing when pitch changes; browser audio checks confirm note attacks, rests and exact duration.
- [x] Twelve-band vocoder with pitch, character and mix; existing preview channel updates keep the song running.
- [x] 31 focused tests pass; phone/computer knobs and continuing playback verified with disposable test songs. Say/Sing renders measured with a stand-in voice, not real paid AI speech or a physical phone.

# Dec 18 — Arrangement visibility and following
- [x] Phone Close has a separate sticky header slot; both octave choices clicked and verified at 360×669 and 1280×1800.
- [x] Default horizontal following, return to start and explicit Follow off checked during real playback on phone and desktop; Settings and shortcut share the rule.
- [x] Change bassline selects an existing bass track or no bass per bridge; both layouts checked. 31 focused tests pass; saved songs untouched.

# Dec 18 — Phone timeline tools and track order
- [x] Sideways-phone finger swipe and visible left/right tool-row arrows verified at 360×669; landscape arrows checked at 740×360.
- [x] Always-visible Track order opens per-channel Up/Down controls; both directions and mixer matching checked in an unsaved template. 18 focused tests pass; desktop unchanged.

# Dec 18 — Linked track order
- [x] Main timeline menu exposes whole-track up/down. Desktop and 360×669 phone checks confirm mixer order follows; 14 track-move tests pass; saved songs untouched.
- [x] Removed phone-only forced header line break and wrapping; desktop header layout preserved.

# Dec 16 — Google Ads paid-subscription measurement
- [x] Regional privacy choice, separate analytics/advertising controls and consent-gated base tag; nine browser checks cover accept/reject/withdrawal, privacy and missing pages, browser privacy signals, outside-region opt-out and 579×942 layout. Seven rule tests pass; startup hydration warning removed. Simulated tag response only, not provider receipt.
- [x] Linked Google Ads account Synclab App (tag AW-18639394901, owner chose it over AW-989577184); created "SYNCLAB paid subscription" conversion; live Paddle payments (trial→active or active at once) report once per subscription for consented Google-ad arrivals. Six rule tests + browser checks (click kept only with permission; new tag loads) pass. A real ad click and live payment reaching Google Ads is untested.

# Dec 16 — Ten-second messages
- [x] Set regular pop-ups and private founder alerts to ten seconds; keep loading messages tied to task completion.
- [x] Real menu messages remain visible at 9.5 seconds and disappear after 10 seconds at 1280×1800 and 360×740 in disposable test songs; automatic build passes. Live founder events not triggered.

# Dec 16 — Visible mastering import controls
- [x] Keep Remove song beside Import a song, disabled only when no song is imported; use larger contrasting import lettering. Checked removal during opening, processing and ready states at 1280×1800 and 579×942; five import tests and focused lint pass, build OK.

# Dec 16 — Separate pasted studio-tool parts
- [x] The shared paste fix covers all five tools. Eight representative note/drum/audio outputs checked through real Copy → Paste at end menus at 1280×1800 and 579×942; each repeated paste stays separate and nonoverlapping. 44 focused tests pass; no paid generation or saved songs touched.

# Dec 16 — Separate pasted melody blocks
- [x] Every pasted melody has independent block edges; Paste at end respects the full generator part, including its trailing silence. Repeated pastes and uncut melodies checked through timeline menus at 1280×1800 and 579×942; 41 focused tests pass. Saved songs untouched.

# Dec 16 — Timeline copy and vertical moves
- [x] Keep pasted/moved audio visible and expose audio clip up/down menu moves.
- [x] Disposable test songs at 1280×1800 and 579×942: repeated end pastes, audio and synth up/down menus, and computer audio drag passed; 46 focused tests pass, saved music untouched.

# Dec 16 — Metal studio tool faceplates
- [x] Add metal faces to all twelve requested tools without changing sound or video logic.
- [x] All twelve real panels checked in an unsaved signed-in studio at 1280×1800 and 579×942; metal layers visible, no page errors. No AI requests, recordings or existing songs changed.

# Dec 16 — Realistic reels and clear cassettes
- [x] Redraw all reel faces with large deep flanges and a tape path touching the changing tape packs.
- [x] Redraw every cassette shell and maker-style label with visible packs and moulded clear plastic.
- [x] Checked all five machine finishes, silver reels, Maxell/TDK/Sony/clear cassette art, tape playback/winding/pause and cassette insertion at 1280×1800 and 579×942. 29 recorder tests passed; physical devices not tested.

# Dec 16 — Melody Match: separate drum sounds, typed words, live tweaking
- [x] Separate drum sounds under the drum display: tick boxes leave a sound out of the beat, Add to song puts one sound on its own channel.
- [x] Voice on your melody: typed words, Say it / Sing it on my melody (robotic), with voice and accent. Repeated vocal sample: OCTAVE, BRIGHT, VIBRATO, BREATH.
- [x] Every knob/choice plays its part at once and changes it in place; parts keep playing together. Computer-size browser check in test mode (7 steps) and measured word/knob renders with a stand-in voice; 20 tests pass.
- [ ] Not checked: real AI words end to end (off in test mode, needs Premium sign-in), phone layout, listening by ear.

# Dec 14 — Song Arranger: bridge and fades
- [x] Bridge: add after any part (2/4/8 bars), feel suggested from the tracks and neighbouring parts, editable feel, key change (±7), length and per-track boxes; bridges from Build song are editable too.
- [x] Fade in / fade out for the whole song (bars), heard in playback with Loop off and in every export; shared in Live together.
- [ ] Not covered: key change moves written synth notes only (not drums, samples, audio or printed synth takes); fades are skipped while Loop is on.

# Dec 14 — Song Arranger
- [x] One arranger window (SONG strip Arrange button, phone Arrange chip and MENU, desktop File menu): build a whole song from a loop (Full song / Club track / Short beat) and switch each track on or off per part.
- [x] Part menu: go to, repeat, move earlier/later, longer, shorter, rename, take out of the song; clips, recorded notes and automation move with the part. Timeline shades a track where it is switched off.
- [x] Playback, export, MIDI files, Live Drummer and Live Keys read the same part switches. 13 rule tests; desktop 1280×1800 and phone 740×360 / 360×740 checked in test mode (build, toggle, part menu, Undo). Not listened to by ear; no real phone.
- [ ] Not covered: a long note or echo that starts before a switched-off part still rings into it; drum pattern chains are not rearranged when parts move.

# Dec 14 — Direct instrument access and phone studio exit
- [x] Label the timeline instrument button and expose it on compact phone track rows.
- [x] Add Exit studio to the phone’s always-visible top bar and SONG menu, using the existing save-before-close protection.
- [x] Verified direct drum and synth opening on desktop (1280×1800) and phone (740×360, 360×740), Exit studio Cancel and Don’t save on unsaved phone songs, and phone-layout-check with zero overlaps or clipped controls; saved music untouched.

# Dec 13 — Personal Dropbox connection
- [x] Add secure, user-scoped Dropbox approval, reconnect and disconnect; credentials encrypted and approval requests single-use.
- [x] Add folder browsing and audio import to My Library on phone and desktop; originals remain in Dropbox.
- [x] Seven tests cover isolation, single-use/expired approval, callback hosts, encrypted credentials and audio filters; desktop and 740×360 connection controls checked, unauthenticated download/invalid callback rejected. Build OK. Actual Dropbox browsing/import/reconnect/disconnect not exercised without provider consent.
- [ ] Owner must register Dropbox callback and permissions; real Dropbox consent/import waits on that setup.
- [ ] Google Drive remains pending its Google OAuth application client.

# Dec 13 — Clear instrument and effect exits
- [x] Add a labeled Exit on the phone navigation rail for every open device and a labeled desktop editor exit.
- [x] Give effect and phone mixer windows readable Close buttons; keep effect headers outside scrolling controls.
- [x] Test-mode unsaved song: 14 device screens exited on desktop and 740×360 / 500×871 phone layouts; effect Close returns to the mixer and stays fixed while scrolling. Targeted lint and preview build pass, no page errors. Physical phones not tested.

# Dec 13 — Opened effect recents and gray phone mixer menus
- [x] Remember effects opened in shared channel/insert editors and timeline device windows in the same recently used list as added effects.
- [x] Use medium gray sheets/keys with white text on phone mixer channel/effect menus, preserving explicit Appearance overrides and desktop colours.
- [x] Test-mode unsaved song: opening an existing effect reordered the phone and desktop insert list, desktop channel picker and timeline Add picker; timeline full-window opening also reordered/persisted recents. Gray/white keys and preset lists passed in landscape and sideways phone layouts, with Appearance overrides retained. Five focused tests, targeted lint and preview build pass; physical phones not tested.

# Dec 12 — Readable phone mixer channel menus
- [x] Replace black insert-row keys and preset windows with light, high-contrast menu keys on phone channel/effects sheets; keep hardware editors and explicit Appearance colours unchanged.
- [x] Read the track, master, bus, aux-return and VCA-member insert paths plus the separate phone FX windows; all share the corrected rack. Channel preset selectors already use matching semantic text/surface colours. No audio, saved records, permissions or account functions changed.
- [x] Temporary signed-in account, unsaved Hip-Hop project: add Ambience, read its name/preset/arrows/star/save/remove controls, toggle bypass and read back its state. Landscape and sideways-phone screenshots verified.

# Dec 12 — Timeline Effects & Scope recent effects
- [x] Add Recently used as the first category in the device strip's Add effect menu, sharing channel/insert recents and current-chain fallback. Adding from either category updates the same device-local list.
- [x] Signed-in temporary account, unsaved song: empty category, first-category order, Ambience addition, re-opened recent entry and adding from recents passed; no duplicate recent rows or page errors. Four recent-effects tests and targeted lint pass; preview build OK. Saved songs untouched.

# Dec 12 — Keep the timeline logo still and expose recent effects
- [x] Anchor the desktop logo vertically to the viewport rather than the changing timeline height; keep its 360 px size when the mixer or Effects & Scope opens.
- [x] Always show Recently used first in channel, timeline and insert effect menus; include effects already in that chain after stored recents, without duplicates. Empty chains show an explicit empty category.
- [x] Signed-in desktop check: logo stayed exactly 360×360 at x=738/y=402 through full timeline, docked mixer, Effects & Scope, collapse and reopen. Empty and populated channel plus insert category ordering passed. Phone insert/channel checks passed at 740×360 and 360×740, including reopen persistence; no page errors. Four recent-effects tests pass, targeted lint has 0 errors (one existing Fast Refresh warning), automatic build OK. Physical phones not tested; saved songs untouched.

# Dec 11 — Analytics number badges and studio-quality exports
- [x] Founder Analytics button (home, desktop top bar, phone rail) shows one number: messages to read + new sign-ins + new accounts/purchases; dashboard tabs show each count. Opening Sign-ins or Accounts clears that count on every device (seen times stored in the account). Checked as founder: 13 on the button (7 + 6), tab badges, clearing after viewing; no page errors.
- [x] Export: Studio master (on by default for full mix / one track, style selectable, device-remembered), render at the studio rate + windowed-sinc conversion, true-peak-safe level (hot mixes turned down, never clipped), TPDF dither on 16-bit WAV/AIFF/FLAC/MP3, MP3 default 320 kbps.
- [x] Mastering engine faults found by measurement and fixed (also improves the Mastering tool): crossover filters used linear Q where the browser expects dB (+4 dB bump at 200 Hz and +3 dB at 3 kHz on every master, now flat within 0.6 dB); drive curve added 15–30% distortion (now about 0.3% at Streaming); chain now works at a fixed -18 LUFS level so quiet and hot mixes get the same treatment; limiter glides instead of stepping and detects peaks between samples; default limiter 5 ms / 150 ms; loudness correction pass applied gain twice.
- [x] Measured: test song through the real export window → -14.0 LUFS, true peak -1.4 dB, 0 clipped samples, 16-bit 44.1 kHz WAV + 320 kbps MP3. 1363 tests pass.
- [ ] Not done: not listened to by ear; phone export window not checked; Loud/Club styles land 1–1.5 LU under target on very dynamic mixes (the clean limiter won't crush them); stems stay unmastered by design; M4A/Ogg/Opus still use the browser's encoder.

# Dec 11 — Audible effect and instrument controls
- [x] Ambience: room was ~28 dB under the dry sound. Louder line drive eased on long decays, equal-power Mix, Diffusion thins lines, wider tail; every knob now moves the measured sound by 1 dB or more and all 15 presets differ by 1.6 dB or more.
- [x] Studio effects read stale build-time values in live callbacks; fixed with a newest-value map. Repaired while playing: Auto Filter mode/shape/stereo, Analog Delay feedback/ping-pong, Channel Strip gate, Chorus voices/depth/delay/spread, De-Esser threshold/listen, Expander threshold/release, Flanger depth/delay/stereo/shape, Multiband splits, Mustang model/gain/volume/cabinet, Splitter split, Voice FX character/pitch/amount/tone/drive, Tone Generator wave, Open Air space/size/damping.
- [x] Raised controls too quiet to hear: Open Air reflections and damping, Harmonic Body ring level and damping, Retro Transformer noise.
- [x] Measured all 75 effects (each knob at both ends, built and changed while playing, plus every preset), every Sync 4 Synth control, 41 drum pads on two kits, the sampler and Melody Generator controls through the app's real sound engine. Synths, drums, sampler and Melody Generator needed no repair. 1277 tests pass.
- [ ] Not changed: knobs that only act when their section is in use (EQ frequency at 0 dB gain, gate/limiter timing below threshold, tempo with Sync on, steps beyond the pattern length) and presets of level-dependent effects (compressors, limiters, gates) that measure close on one test sound. Pitch-wobble knobs (wow, flutter, vibrato) could not be judged by this measurement. Not listened to by ear or checked on a phone.

# Dec 11 — Fixed timeline logo and recent effects
- [x] Desktop timeline watermark stays 360×360 in full timeline, Effects & Scope and docked mixer; its height no longer follows the remaining panel height.
- [x] Device-local Recently used (six newest, no duplicates) sits above regular categories in EffectPicker, timeline EffectMenuItems and InsertRack, covering desktop/phone channel and insert menus through the existing add actions.
- [x] Desktop verified logo dimensions, channel ordering, stored ids and insert recent selection. Phone insert checks passed at 740×360 and 360×740, including reorder and reload persistence; phone channel Add effect submenu also passed. No page errors. 16 focused tests pass, changed TypeScript lint/format clean, automatic build OK. Physical phones not tested; saved songs untouched.

# Dec 11 — Mixer menu preset favorites
- [x] Added channel preset/kit selector with independent stars and Favorites group to desktop channel menu and phone channel/effects controls. InsertRack now shows the shared effect preset selector directly on every inserted device, covering desktop/phone track, bus, aux, send and master menus. Existing effect editor keeps its selector.
- [x] Rule: mixer preset menus expose the same favorites as instrument/effect menus, without changing a sound when starring. Read desktop ChannelMenu/DeviceSlots, shared InsertRack/EffectPresetMenu, bus FxMenu, phone FX windows and PhoneChannelControls; missing direct menus fixed, existing effect editor already compliant. Favorites stay device-only; preset load uses existing actions and keeps notes/patterns.
- [x] Signed-in unsaved Hip-Hop template: 50 kit row stars; starring kept list open and added Favorites. Direct insert Studio Compressor menu: 15 stars, independent star and Favorites group passed. Three storage tests pass, lint clean, automatic build OK. Phone paths read/updated but not browser-tested; existing saved songs untouched.

# Dec 11 — Quick Analytics access
- [x] Founder-only Analytics button on project home, desktop top bar and phone left navigation; same visibility as Settings, existing new-tab action preserves unsaved songs.
- [x] Checked as founder at 1334×986 and 579×942: all four home/studio buttons opened the real dashboard with no page errors; no saved songs changed. Read Settings, alerts, dashboard access and content metadata; existing access and notification links remain unchanged. Lint clean, automatic build OK.

# Dec 11 — Inbox replies and deletion
- [x] Added founder replies, customer My messages in the shared Help Center (Contact Support and Report a Problem), and confirmed permanent deletion with ticket-specific private attachment cleanup.
- [x] Signed-in temporary account: submitted a message/file, verified regular-account reply denial and zero-row delete, then temporarily granted founder access. Reply persisted and read back in both inboxes; Cancel preserved it, confirmed Delete removed the ticket, replies and file. Removed the temporary role. No existing messages or music changed; no page errors. 13 tests pass, lint has 0 errors/2 existing warnings, automatic build OK. Phone/physical devices not tested.
- [x] Rule: founders can reply and explicitly delete inbox messages; senders can privately read replies. Read founder inbox/query, both shared customer forms, alerts/catch-up, attachment policies/helpers, account deletion, database reply policies/cascade and both content-route metadata. Inbox previously only opened email and had no deletion; customer forms had no read-back and promised email. Fixed these paths. Alerts already point at this inbox; account deletion already removes tickets (new replies cascade); no other message flow or background job needs changes. Existing statuses/closed messages remain unchanged.

# Roadmap — Source-code audit & DAW repair

## Dec 11 — Stars beside preset names
- [x] Shared preset menus have independent row stars; Melody Generator PATCH recipes, saved patches, chord presets and all bass-sound tiles have stars, retaining its PATCH-box star.
- [x] Signed-in temporary song: 54 recipe stars, synchronized device toggle, 31 bass-sound stars, chord star/load, 15 effect stars and reload persistence passed; starring did not select or close menus. 11 storage regressions pass and automatic build OK. Initial phone check incomplete; completed below. No saved songs modified.

## Dec 11 — Complete phone star verification
- [x] Signed-in temporary song at 740×360, 360×740, 669×312 and 312×669: recipe row starring kept the menu open and selection unchanged, device star synchronized, chord star/load and bass-sound star passed; no page errors. The tool loaded after allowing its first-load redraw and dismissing onboarding. No saved songs modified; physical phones not tested.
- [x] Removed competing translate/opening animation from phone-placed Select listboxes; landscape list now begins at y=8 and upright list stays within the screen. Desktop menu/star regression and 14 placement/favorite tests pass; automatic build OK.
- [x] Ran the broader phone sweep: landscape navigation, sheets, Sounds/Tools tiles and drum tabs passed; the script stopped on an unrelated missing Synth ROLL tab after ARP, so the broader sweep is not claimed complete. Requested preset-star flows passed separately at all four sizes.

## Dec 8 — LFO access on every synth
- [x] Expose working LFO controls on classic synths, Touch Synth, Granular Synth and Modular Tech without removing controls. Keep the owner-confirmed track dropdown.
- [x] Signed-in unsaved song: classic LFO edits/audition, Granular settings retained after reopening, Touch switch and Modular add checked with no page errors. Four-size phone sweep includes the direct LFO screen; no overlaps/clipping. 17 regressions pass, targeted lint has 0 errors (3 existing warnings), automatic build OK. Offline Web Audio measured changes for all four Granular destinations; not listened to or tested on physical phones.

## Dec 8 — Compact desktop workspace
- [x] Compact desktop lanes, device dock and mixer headers; preserve all bars above the timeline, wide meters and phone layouts. Smaller windows retain internal scrolling for every control.
- [x] Signed-in unsaved template checked at 1366×768; desktop lanes 104px, mixer gain headers fit, no runtime errors. Resize checked at 970×942; phone rows stay 48px at 360×740. Three preference tests and preview build pass.

## Dec 8 — Phone track arrow submenus
- [x] Keep sideways-phone submenus open when placement emits a synthetic mouse-leave; all ten arrow panels passed touch checks at three phone sizes, retained a Waveform selection, and desktop behavior passed.
- [x] Full four-size phone layout sweep finished with no overlapping or cut-off controls.

## Dec 7 — Prepare for the Desktop Audio Bridge
- [x] docs/PLUGIN_BRIDGE_PROTOCOL.md: every message, token handshake, version negotiation, ring-buffer layout, saved-project record, and the open SharedArrayBuffer question.
- [x] Version negotiation (protocol 1) in the studio client and bundled scanner; incompatible bridges are never scanned or opened.
- [x] Bridge status line (Not installed / Starting / Incompatible version / Scanning / Ready) on the plugin browser and Settings plug-ins; download link is a labelled placeholder until an installer exists.
- [x] Effect rack shows "Bridge required" for saved desktop plugins; audio passes through and saved state is kept.
- [x] Mock-bridge tests for every status state, version checks, failed-scan errors and saved-state round trip.
- [ ] Real VST3/AU loading, editor windows and audio: needs the native host from an outside developer, tested on Mac and Windows.
- [ ] Status line not viewed in the running app or desktop build this round.

## Dec 7 — MIDI learn formatting and drum-test timeout
- [x] Run ESLint --fix and Prettier on LiveView; X/Y MIDI learn rows already match the configured formatting, so no file change is needed.
- [x] Give only the all-kit sound-render test a 20000 ms timeout; preserve assertions and drum code.
- [x] Full suite: 1223 tests in 195 files pass; requested files pass Prettier and automatic build reports OK.
- [ ] Repository-wide lint: first attempt exceeded 600 seconds; longer retry also failed to finish after another 10+ minutes and was cancelled, so 0 errors cannot be confirmed.
- [ ] Separate typecheck: manual typechecks/builds are disallowed by this environment; automatic build status is available, but no separate typecheck result is exposed.

## Dec 7 — Dependency and lint cleanup
- [x] Pin seroval-plugins 1.6.8 for npm and document bun install/dev commands.
- [x] Fix requested Prettier issues and clarify the intentional webhook case group without changing logic.
- [x] Leave payment, subscription and audio engine behavior unchanged.

## Dec 6 — Tempo changes without stopping
- [x] Pad sequencer uses one persistent clock with current BPM/callbacks, so tempo and channel edits cannot restart or double queued hits; Melody Run updates engine tempo without retiring voices.
- [x] 37 focused regressions pass. Signed-in unsaved song: generator Run, timeline Play and Overdub recording continued through BPM edits; phone 360×601 tempo sheet preserved Run; loaded pad sequence changed 126→190 BPM with continuous hit times and explicit Stop ended scheduling. No saved projects changed. Physical devices and listening untested; existing loop/punch recording boundaries unchanged.

## Dec 6 — Recorded drums, melody voice changes and phone logo
- [x] Whole kit/pad/sample replacements share the retained-note sound handover; direct drum-kit and pad-sound actions in timeline menus.
- [x] Melody synth and bass-sound choices preserve the added destination track, leaving its notes untouched until Apply voice to track.
- [x] Restore phone SYNCLAB rail logo and timeline watermark without altering desktop layout.
- [x] Signed-in unsaved-song check: SYNCPADS taps retained their hit positions after TR-909 → TR-808; Melody Generator Stage Piano → Chamber Strings retained exact notes, track ID and track count. Phone logo loaded and watermark visible; four phone layout checks passed. 58 focused tests pass. Recorded waveform handover covered by scheduler regression; browser capture did not land a printed waveform. Physical phones and listening untested.
- [x] Owner confirmed keeping current wrapping phone track headers; no header-layout changes.

## Dec 6 — Change voices after recording or adding a melody
- [x] Direct Change voice / preset action in synth timeline track menus; sound updates through updateTrack restore retained-note playback instead of the old print.
- [x] Melody Generator remembers newly added channels and offers Apply voice to track without rewriting notes or adding another channel.
- [x] Signed-in temporary-song check: keyboard-recorded synth take changed to Supersaw Anthem and scheduled only notes (no old printed clip); added melody changed to Poly Synth Clav Chord on its same channel; timeline Change voice / preset opened the original synth. 42 focused tests pass. Physical phones and listening untested.

## Dec 6 — MPC-style Pad Sampler, Sampler removed
- [x] Pad Sampler rebuilt as one MPC-style hardware unit: screen with Trim/Tune/Filter pages, 3 knobs, fader, LED meter, 4×4 pads numbered from the bottom-left, mode / pad-play / record / transport buttons and SHIFT functions. Browser check on a computer-size window: starter kit loaded, meter lit on a hit, knob page, mute / unmute all, loop, pad stepping, erase + undo, pattern play / stop, tap tempo (111 BPM), 16 Levels, bank switch and all four pages opened; 0 overlapping buttons. Phone size (844×390 and upright): unit opens from Sounds, pads 110 px square, no overlaps. Sound not listened to; microphone recording, MIDI pads and a real phone not tried.
- [x] Sampler and Sample Chopper removed from the tools list, menus, Add Track, search and phone tiles; their screens are deleted. Imported or dropped audio files now land as clips on audio tracks.
- [x] Owner confirmed Keep them playing: legacy Sampler channels and older imported audio remain audible; the removed editor stays gone.
- [ ] Not built from a real MPC: song mode, resampling, per-pad effects, time-correct menu, velocity from mouse/touch.
- [x] Help Center, memory and AGENTS updated; 1,202 tests pass.

## Dec 5 — Distinct presets and audible knobs
- [x] Synth presets: all 633 rendered and compared; 185 that measured alike got their own character (preset-character-table.ts). Closest pair before 0.03, after 1.5 on the same scale where doubling the filter cutoff is 1.8 (init templates excluded). Measured, not listened to.
- [x] Two Modular Tech drones were silent on notes shorter than their slow attack; fixed.
- [x] Effect presets: 64 effects rendered on one test phrase; about 150 presets retuned (effect-preset-tuning.ts). Meters, Tuner, Chord Compass and Vocal Tune left as written.
- [x] Knobs: Sync 4 editor and Drum Machine pad controls driven in the browser and re-rendered. Drum Hold, Release, Punch, Start/End, Width and filter knobs were silent on built-in sounds and now change the sound; off oscillators/LFOs/filter 2 switch on when their knobs move.
- [ ] Not driven knob by knob: Modular Tech, Touch Synth, Sampler, Pad Sampler, Video Sampler and the Acid Bass sequencer. Bit Crusher presets stay subtle above 8 bits; gate, expander and de-esser presets differ mainly on material that crosses their thresholds.

## Dec 5 — Vocoder, Detroit melodies, own chords, more drum kits, analytics time
- [x] Vocoder: Noise gate knob (default −48 dB) and hum filter; 8 clean robot presets on the panel, 4 in the preset menu. Browser check through the real engine: quiet input gave 0.0147 with the gate off and 0.0000 with it on; voice-level input passed at 0.90. Not checked with a real microphone.
- [x] Melody Generator: 21 original Detroit Electro / Detroit Techno / Ghetto Tech phrases that load as editable notes. Listed and loaded in the browser; not listened to.
- [x] Melody Generator: Build my own chord (keys, name, save, delete, My chords on this device) and 29 chord shapes by style. Built and saved one in the browser.
- [x] Drum Machine: 24 new kits (6 rock, 8 world, 10 more). India and Arena Rock loaded in the browser with the right pad names; sounds render and are level-matched by test, not judged by ear.
- [x] Founder analytics time: idle time, duplicate tabs, automated browsers, lost reports, empty page loads and the server-day "today" no longer distort the figures. Covered by tests; needs publishing and real visits to confirm on the dashboard.
- [ ] Saved chords are on this device only; syncing them to the account is not built.

## Dec 5 — Smooth playback while turning controls
- [x] Knobs and sliders follow the hand instantly and pace their studio updates; the scheduler queues further ahead during measured stalls. Signed-in unsaved browser check while playing: drum, synth and mixer drags kept every kick exactly 0.476 s apart with no late hits, values stuck after release, untouched controls did not move in 6 s watches, and scrolling past a knob left it alone. 1,125+ tests pass.
- [x] Same protection applied to Live Drummer and Live Keys previews and the Melody Generator Run (look-ahead grows with stalls); keyboard octave and Pro EQ band width ignore the wheel while scrolling; mixer EQ, generator and Live Drummer pad drags end on a missed release. Read and tested by the suite only, not driven in the browser.
- [ ] Controls moving by themselves: not reproduced here. Hardened three likely causes (scroll wheel over knobs, a missed mouse release, a knob snapping back while the screen catches up). Effect knobs share the same knob but were not driven in the browser; a connected hardware controller sending movements is unchecked.
- [ ] Each control move still redraws much of the studio (about 0.1–0.3 s per move in this slow development preview); cutting that needs the wider state split noted on Dec 5.

## Dec 5 — Performance and stability review
- [x] Read the pasted review and verify its findings against current code.
- [x] 1. Audio-graph retention: complete old channel/peak-tap disconnection, bus/effect registry cleanup, node-owned Vocoder/scope disposal and persistent pitch-source retirement. Eight signed-in unsaved play/stop cycles retained four current channels and released every instrumented old node; actual output peak 0.392 each cycle.
- [x] 2. Unchanged/silent mixer readings preserve state identity instead of publishing a new object every 50 ms; peak-hold and visual polls share one clock. Active signals still update the existing mixer; a full DOM-only meter conversion is a future optimization, not claimed here.
- [x] 3. Reference Analyzer/Hum to Beat close temporary contexts in finally. Browser export rejects recorder errors/startup failures/stalls and releases nodes, stream tracks and context. Signed-in browser: invalid reference file made/closed 1 context; real Opus/WebM export returned 6,080 bytes and closed its context.
- [x] 4. Shared 20 fps visual clock stops on hidden tabs and resumes subscribers; migrated mixer/track/effect/modular/granular/scope/master/room/DJ/live-player displays. Audio scheduling and recording timers remain independent. EQ/scope arrays are reused via analyser-owned WeakMaps.
- [x] 5. Twenty optional tools lazy-load behind isolated loading/error boundaries; live bridges stay eager. Browser confirmed four on-demand development modules (about 24–208 KB each). Production bundle size cannot be measured here: no production build artifact is exposed by the automatic build harness; no production-size or startup-speed claim.
- [x] 6. Selective state subscriptions added with stable latest-action dispatch; migrated focused MIDI, transport, mixer, bypass and EQ controls. Existing useStudio API retained for incremental adoption; a wholesale 161-consumer migration is not claimed.
- [x] Smaller risks: obsolete folder-picker suppression removed; unstable empty-array memo inputs and clip listener churn repaired; note-release callbacks and transport dependencies stabilized; unbounded waveform/envelope peak spreads use loops/reductions. Payment case grouping is intentional and unchanged.
- [x] Verification: 1,117 tests across 179 files passed; modified files have no lint errors; automatic preview build OK. Signed-in unsaved playback, tool opening, invalid reference and real browser export passed without runtime errors. Saved projects and billing untouched. Physical-device latency, long-session memory/CPU profiling and production bundle measurements remain unverified.

## Dec 4 — Immediate Melody Generator preset previews
- [x] Run swaps sustained/queued voices at the current loop position; all generator recipe, chord, synth and preset selection paths share that update. Waveform sound/notes are deferred together so offline drawing cannot precede the live change. 25 focused tests pass; signed-in unsaved chords switched three synth presets in 97–117 ms including browser click overhead, Run stayed active, no channels were added, Stop cancelled scheduling, and no runtime errors occurred. Physical-device latency and listening remain unverified.

## Dec 4 — Melody Generator chord-shape presets
- [x] Added 20 individual triad, seventh, sixth/ninth, suspended, fifth, open, shell and spread voicings. Signed-in unsaved browser check: Open major and Minor 7 shell changed while Run stayed active, Arp used the selected shape, Add created editable chord notes, key/progression stayed unchanged, and no runtime errors occurred. 19 focused tests passed; listening remains unverified.

## Dec 4 — Four-bar drum label matches its timeline block
- [x] Repaired loop-shortened legacy blocks on reopen/editor open; a newly chosen four-bar pattern gets its own block even with no prior block or a shorter active loop. Cut/recorded/chained/custom parts keep their boundaries. Signed-in unsaved browser check: loop end 42 steps, block 0–64, right edge exactly at bar 5, later step edit preserved it; no runtime errors. 17 focused length tests passed.

## Dec 4 — Show chord tones in the generator display
- [x] Bright cyan chord/arp output now overlays the dimmed editable source line. Signed-in unsaved browser check verified three-note major stacks, four-note minor-7 stacks, inversion movement, Clear/Back to generated, Arp and Single notes with no runtime errors; 12 focused tests passed.

## Dec 4 — Melody chords and arp
- [x] Added Single notes/Chords/Arp, eight chord types, inversions, arp rate/direction/rhythm/octaves/gate. 19 focused tests pass. Signed-in unsaved chords sounded as simultaneous scheduled tones; changing to arp kept Run active, created no channel until Add, and printed 48 editable notes with synth arp off. No runtime errors; listening and physical phones untested.

## Dec 4 — Preview synth presets before adding a melody
- [x] Shared SYNTH PRESETS browser/arrows keep the generator mounted and looping; chosen patches remain local until Add/Send. 12 focused tests pass. Signed-in unsaved Run changed piano → lead → next preset with ongoing scheduled notes, zero channels before Add, and the chosen sound on the added channel; no runtime errors. Physical phones/listening untested.

## Dec 4 — Melody Generator
- [x] Melody Generator: six distinct melodic recipes, octave 0–6, original bass patterns, synth-owned presets and new melody channels. 30 focused tests pass; signed-in unsaved piano melody Run, live recipe switch, timeline output and synth editing verified without runtime errors. Listening and physical phones remain untested.

## Dec 4 — Bass Generator uses synth presets
- [x] Play existing synth channels with their current preset; keep bass presets separate and open preset editing in the synth. 12 focused tests pass. Signed-in unsaved Poly Synth bass → Stage Piano preset → Bass Generator Run/song Preview/Send notes verified with actual scheduled piano voices, screenshots and no runtime errors; no saved projects changed.

## Dec 4 — Bass Generator continuous looping
- [x] Run keeps scheduling across song loop wraps; Stop silences its channel. Preview with song temporarily enables looping and restores the previous toggle on Stop/Keep/close. 13 focused tests pass; signed-in unsaved Run produced notes for 17 seconds across repeated phrases, Stop cancelled scheduling, and song Preview remained active after repeated loop boundaries with no runtime errors.

## Dec 3 — Drum roll scroll bar, instant Bass Generator, Sync 4 Synth name, loop scrolling
- [x] Computer drum roll: sideways scroll bar pinned above the bars (4-bar roll scrolled to its end in the test browser).
- [x] Bass Generator: Run and Preview follow knob, slider, patch and synth changes at once (notes kept starting through each change; no restart).
- [x] Main synth labelled Sync 4 Synth; new channels named SYNC 4 SYNTH.
- [x] Timeline: wheel/trackpad over the bar numbers scrolls the song; holding a loop marker at the edge keeps scrolling (loop end dragged from bar 5 to bar 8+ off screen).

## Nov 29 — Phone mixer effects button, any-synth Bass Generator, sideways menus, full screen, METRO
- [x] "⋯" effects button above the name on every phone mixer strip (channels, bus, VCA, aux, master); layout check clean at four sizes.
- [x] Bass Generator PLAYED BY: Spec 4, Acid Bass, Poly Synth, Modular Tech, Granular; Granular bass added to the timeline in the test phone.
- [x] Phone drop-down lists open sideways with the app (SidewaysSelectPicker); a choice changed its list in the test phone.
- [x] METRO clicks during playback (-11 dB with every track muted, silent when off).
- [x] Full screen on first touch + Home Screen manifest. Not exercised: needs a real phone.
- [ ] Still upright on a sideways phone: browser confirm/prompt boxes, colour and file pickers (drawn by the phone).

## Nov 27 — Reference phone DAW workflow
- [x] Replace stacked phone bars with a compact song header, expandable commands and bottom playback dock.
- [x] Simplify phone track headers and consolidate drum views/patterns into one row; open the drum inspector on demand while preserving the shared grid and audio actions.
- [x] Checked four phone sizes and a signed-in unsaved beat: add drums, toggle a step, play/stop, inspector and mute read back correctly with no runtime errors. 36 related tests passed; saved songs unchanged. Physical phones and native-app builds remain untested.

## Nov 27 — Phone beat-making workflow
- [x] Reorganize phone navigation and headers for isolated finger-sized targets.
- [x] Enlarge drum editing controls and keep pads, patterns and playback in separate areas.
- [x] Verify four phone sizes, Edit/Files/Mixer and desktop drums; signed-in unsaved beat entry, pattern recall, pad taps and real master output passed. 44 related tests passed. No saved songs changed; physical phones remain untested.

- [x] All 36 factory effects grouped into nine categories in left/Browser/rack, mixer channel/master and timeline Add effect menus. Shared catalog includes newer devices in older projects without changing saved sessions. 43 tests pass; signed-in unsaved timeline/mixer additions read back as two KICK rack modules; catalog counts verified. Saved music untouched; preview only.

- [x] Shared BYPASS controls added to synths, modular/Touch synth, drums, all samplers and rack/mixer/compact effects. Instrument channels/sends silence independently of mixer mute; video mutes preview audio; effects pass dry audio. 50 related tests pass; signed-in unsaved desktop sampler silences/restores and phone button toggles. Track state uses existing manual project persistence; no saved music touched. Preview only; physical devices unverified.

- [x] Audio Converter added to desktop Files/Audio/Tools and phone Tools: open/drop audio, waveform, output/rate/bitrate/mono WAV, convert/download/share and cancellation. Eight focused tests pass; signed-in unsaved WAV→MP3→WAV downloads verified with actual codecs, phone conversion succeeds. M4A decoding/encoding depends on device support (test Chromium cannot decode AAC and shows a warning); WAV/MP3/AIFF/FLAC available. Saved tracks untouched; preview only.

- [x] Timeline menu creates mono/stereo WAV files from selected audio clips or loaded sampler sources without replacing originals. Nine focused tests pass; signed-in unsaved-session downloads verified as one/two channels, phone menu available, build clean. MIDI/drum patterns must first be recorded to audio; conversion excludes mixer inserts/master processing. Preview only.

- [x] Reduce playback edit work: channel-scoped caches skip unchanged mixer/rack inputs; sequence-only drum edits preserve live envelopes. Thirteen focused tests pass. Signed-in unsaved-session chop edits produce zero mixer writes/rack rebuilds; effect add/remove rebuilds only the affected rack while transport and sample output continue. Preview only; physical-device lag remains unmeasured.

- [x] Restore shared sample/clip/drum routing and inserts after Stop without rebuilding existing channels. Eleven tests pass; signed-in unsaved-session whole-sample/stretch preview, chop press/release and preview after transport Stop produce real master output. Saved music untouched; preview only.
- [ ] Confirm the reported silence on the user's physical output: not reproduced with the test WAV; requires checking the affected sample and device output on the live website. Screenshot shows input activity but no MIDI material or master output.

- [x] Sampler chop pads stop on release even for one-shot samples; pending keyed decoding is cancelled on release. Pad Sampler already stops touch pads on release. Signed-in unsaved sampler press/release measured sound then zero output; five focused tests pass, build clean. Saved music untouched; preview only.

- [x] Sampler whole-sample preview plays on one click without note capture; stretch preview uses gesture-unlocked Web Audio and decodes saved sources before rendering. Signed-in unsaved-session real audio verified for both previews and Stop (output returns to zero); six focused tests pass, build clean. Saved music untouched; preview only, physical devices unverified.

- [x] Added shared previous/next preset arrows to synth, drum kits/saved sounds, effects, Touch lane sounds and modular racks; existing Touch loop arrows retained. Menus and manual-save behavior unchanged. Signed-in unsaved-session desktop synth/effect/drum and sideways-phone synth/drum round trips verified; 42 focused tests pass. Preview only; no saved projects overwritten or deleted.

- [x] Track selection opens editing actions in the synth piano roll; stationary note clicks/right-clicks open Copy/Cut/Paste/Delete without interfering with drags. Loop highlighting follows enabled state and repeated band clicks no longer disable it. Signed-in menus, note copy/paste, boundary adjustment and repeated loop clicks verified; 10 related tests pass. Preview only.

- [x] Piano-roll horizontal navigation stays above the grid with arrow controls and a scroll slider; a white placement playhead has a draggable bar ruler. Signed-in note placement/copy/paste and scrolling verified; 3 piano-edit tests pass. Preview only.

- [x] Confirmed and repaired synth chorus/reverb crossfeed with separate destination scales, retaining fader, automation, mute/VCA and cleanup. Real browser audio and signed-in saved-project Audition verify reverb-only produces zero chorus and chorus-only produces zero reverb; routing/live-control/audio-unlock tests pass. Preview only.

- [x] Sampler/Pad Sampler share inspection-only waveform zoom (1–32×), scrolling, decoded source-detail drawing and a matching seconds ruler. Signed-in desktop and sideways-phone loaded-sample zoom/scroll/manual chops place cuts at 7s in an 8s sample; Fit restores full view. 10 related tests pass; source audio and existing stretch tools remain unchanged. Preview only; physical devices unverified.

- [x] Ordinary timeline/part/keyboard Delete preserves channels and sibling bars through shared bounded repeat expansion; recording retains editable lanes, instrument changes restore live sound, loop button shows selected state without seeking playback. Mixer meters share true -48…+6 dB scale/clip latch, track faders boost to 1.2, loop band is brighter, transport labels identify Learn and Recording options. Signed-in desktop/phone part deletion, fader changes and real output increase verified; instrument/preset additions during recording verified on both. 30 related tests pass; preview only, physical devices unverified.

- [x] Phone channel/recent-project naming uses readable screen-aligned Save/Cancel dialogs, constrained to the visible keyboard area; signed-in typing and channel rename verified at full/reduced phone sizes. Recording shows persistent current bar/beat, next-measure countdown and Stop; zoomed timeline follows the recording cursor (scroll 781px), live position and Stop verified. 18 related tests pass; preview only, physical native keyboards unverified.

- [x] Timeline selection exposes Edit/Copy/Cut/Paste/Delete, with independent tap-location/playhead paste and single-tap synth piano-roll opening. Signed-in saved-project audio copy/paste/delete and synth selection verified on desktop and sideways phone; Edit opens the real clip editor. Phone menu stays within the screen; 36 related tests pass. Preview only; physical devices unverified.

- [x] Piano-roll single-tap Draw/Select/Erase modes, larger notes, zoom, visible paste cursor, explicit selection-only deletion, note clipboard and focused keyboard commands; desktop and sideways-phone placement/copy/paste/delete verified, 13 related tests pass. Native scroll-aware coordinates retain precise phone placement. Preview only.

- [x] Repaired Stop/finalization including pending microphone starts, same-channel material paste and clipboard controls, and pitch-preserving right-edge extension with song growth. Signed-in saved-project recording/Stop/paste/stretch verified on desktop and sideways phone; 24 related tests pass. Phone notifications no longer intercept timeline taps. Preview only; physical devices unverified.

- [x] Repaired phone first-gesture/interrupted audio unlock with valid silent PCM and restored drum routing/inserts after cold start or Stop; 11 tests pass, signed-in phone-sized saved-project taps/patterns/after-Stop taps produce nonzero master output. Physical iPhone audio remains unverified; preview only.

- [x] Added accessible real cable add/remove controls in Studio View and fixed desktop-style time/date/seconds clock throughout phone workspace; four routing tests and signed-in desktop/sideways-phone add/remove flows passed. Fixed monitor/recorder feeds remain labeled; preview only.

- [x] Added independent drum patterns 1–8, preserving Banks A–H and pad sounds; larger high-contrast bottom mixer icons. 22 tests pass; signed-in saved-project pattern switching, empty B and restored 20-pad A verified; preview only.

- [x] Added six Detroit artist wall pictures to front/rear Studio View; all images load in a signed-in saved project, portrait credits open, and equipment/cables remain unobscured. Scan 7 label photo has no stated reuse license; permission required before public release.

- [x] Whole hardware editors have float, header-drag, corner-resize, fit and dock controls; desktop and sideways-touch phone movement/resize verified, preset recall preserved; 9 tests passed.

- [x] Compacted shared effect hardware, packed control decks, reduced rack/mixer widths and EQ/vocoder heights; desktop rack and phone preset recall checked, 29 tests passed.

- [x] Expanded all 23 effect devices with six additional presets each (10 named presets plus Default); 29 tests passed and signed-in saved-project compressor/delay menu recall verified.

- [x] Added live scopes on VCO, Sub, VCF, Fold, Drive, Delay and Output; desktop/phone windows checked, actual module peaks and voice-end cleanup verified; 29 tests passed.

- [x] Added per-effect response/scope frames, proportions and delay side-by-side/reverb readout arrangements plus live vocoder window; phone/desktop five devices and mixer preset/knob edits checked, 28 tests passed.

- [x] SYNCPADS clears legacy Banks B–H once, preserving Bank A and later user additions; 9 bank tests passed, signed-in phone verified all seven empty banks and unchanged 20-pad A, desktop empty-bank view checked.

- [x] Effect-specific preset menus/windows added across Plugins, compact devices and mixer editors; 26 preset tests and 2 live-control tests passed; phone/desktop reverb and mixer compressor recall verified, manual edits show Custom.

- [x] Effects now share segmented input/display/core/output decks with distinct space, pink-buffer, silver-sequence, dynamics, motion and tone finishes; mixer delay/compressor and rack reverb checked on phone/desktop with parameter edits; effect-control tests passed.

- [x] Reel recorder restyled to uploaded silver/wood deck: large silver reels, black hubs, head cover, paired VU meters and raised keys; 9 tape tests passed and desktop/phone controls checked.

- [x] Expanded all 21 Modular Tech devices with sound controls, five CV connections and per-device reset; 29 tests passed, browser audio renders confirmed new controls alter every device, desktop/phone knobs and reset checked.

- [x] Modular Tech: six working devices with distinct narrow/wide hardware decks and two connected racks; 8 tests passed, offline audio renders verified each device changes sound, phone/desktop rack and knob checked.

- [x] Reference-led effects: segmented graphite, silver/red and vintage faceplates; mixed Eurorack modules and scoped rails/jacks; phone/desktop rack checked with 7 modules/4 cables and knob change 0→1; 7 related tests pass.

- [x] Shared distinct hardware effect finishes in rack and mixer editors; phone timeline/mixer menus opened by single touch with 44px targets and light panels; compressor editor checked on phone/desktop, 7 related tests pass.

- [x] Phone Edit and left navigation: whole-page timeline and independent rail scrolling; touch swipes verified in both directions on upright-held phones, landscape Edit checked.

- [x] SYNCPADS: verified unused Banks B–H empty; sound/sample adding and single/multiple-pad deletion preserve other banks and empty-bank recall on desktop/phone.

- [x] SYNCPADS: pad/envelope MIDI Learn and readable envelope labels; simulated MIDI verified learning is silent, note press plays once, release adds no hit, and CC updates both Attack controls.

- [x] Drum Machine: Banks A-H, empty unused banks, selectable sound and multi-file sample pads; bank round-trip tests and browser add/recall verified; cloud drum asset upload/restore included.

- [x] Audit audio signal path (instruments → track → inserts → buses → mixer → master)
- [x] Audit recording & MIDI (mic capture, MIDI notes, drum/sampler pads, overdub, reopen)
- [x] Audit arrangement editor (clips, drag/trim/split, undo, persistence)
- [x] Audit unfinished features — all real implementations, labels honest
- [x] Restore test command (`npm test`) — 130/130 pass
- [x] Stage 1: synth FX bypass mute/volume; capture misses live master FX; decode-after-Stop
- [x] Stage 2: sampler-pad recording routed to mic; desktop drum taps write no hits; Save during recording loses take; rate-aware clip trimming
- [x] Upright-phone pointer fix: canvas-point helper maps rotated touch coords across knobs, timeline, piano roll, mixer, XY pads, drum roll, sampler, EQ — verified playhead tap works
- [ ] Stage 3 (needs runtime verification): Stop can detach live mic monitoring; overdub can re-capture existing printed material; undo debounce gaps; cold-start master gain; metronome clicks after Stop
- [x] Sampler preview: preload saved samples, renew expired cloud links, warn instead of playing silently; re-saving keeps permanent storage paths

## Oct 26 requests
- [x] Reel recorder: respect mutes in reel/QuickTime capture; reels visibly wind while playing/recording
- [x] Stability pass (doubling, waveform rewrites, drum filter, envelope jumps fixed; reverb decay still rebuilds): editing instruments during play/record must not glitch
- [x] Left menu: show computer files without extra buttons (browser limit: must pick folder once)
- [x] Copy/paste a drum track
- [x] New tracks auto-arm
- [x] Timeline: single tap opens track menu, double tap opens drum/piano roll
- [x] Notes: save button on all notes
- [x] Vocoder / Modular Tech stuck sustained noise
- [x] Piano roll: don't place notes by moving the playhead
- [x] Left menu: Studio One-style file browser (breadcrumb, folder tree, search, file sizes) under My Computer; rail resizable by dragging its edge
- [x] Timeline: Paste at end appends drums/clips after existing material (track menu + Clipboard & arrange submenu)
- [x] Instrument faces (Studio One/Reason reference): Spec 4 synth dark charcoal face with blue accent and A·D·S·R envelope displays; Sampler dark wave window + light silver control decks as "Sample One"; Bass Generator light teal panel with key display and step grid. Presentation only — no sound or control changes; 305 tests pass, build OK, visually verified.

## Oct 30 change list
- [x] Reel-to-Reel / QuickTime recorders run independently of the master transport
- [x] Record mute/solo changes during a take (Mixer + Reel) and replay them; re-recording replaces them
- [x] Bass Generator distortion: find cause and fix
- [x] Drum machine waveform block: copy at full length; stretching stretches audio
- [x] Timeline loop button toggles loop on/off
- [x] "Choose your music folder (once)" → "Choose your music"
- [x] Music files listed in left menu after choosing folder
- [x] Mixer channel bottom icon background matches strip color

## Oct 30 — Professional DAW master brief
- [x] Phase 1 audit report + phased development plan (/mnt/documents/SYNCLAB-audit-and-plan.md); awaiting user's choice of first step
- [ ] Clear track content must stay on the edit page — could not reproduce (desktop, narrow, touch all stay); waiting on user for device/track/path
- [x] Step 1: desktop security hardening (navigation lock, safe external links, origin-checked mic/MIDI, IPC sender checks, sandbox, CSP subset, startup crash guard) — verified in a test desktop window
- [x] Step 2: timing and recording fixes (every heard step processed, punch at the marker incl. instrument/drum/sampler, audio-clock count-in, fader/pan/send automation writing + latch read-back, capture disconnect fix, finished synth voices released)
- [x] Step 3: offline export render (shared scheduler, faster than real time, real-time fallback)
- [x] Step 4: crash recovery — skipped at user's request (manual save only stays)
- [x] Step 5a: speed-up — playhead moved out of shared state; only counters, playhead lines and step lights update each step
- [x] Step 5b: Timeline (4,031 → 270 lines + 6 modules) and Mixer (2,167 → 312 + 7 modules) split; duplicate automation-curve maths merged
- [ ] Step 5c (later, higher risk): split audio engine class and studio store provider
- [x] Step 6: loop take recording — microphone passes kept as takes (instrument/drum still stop at loop end)
- [x] Step 8: native plugin hosting design written (/mnt/documents/SYNCLAB-plugin-hosting-design.md); building it needs a C++ developer and real Mac/Windows machines
- [x] Step 7: offline desktop app — stored studio copy (packaged + refreshed online), verified signed-in with networking fully cut; cloud saving/sign-in/payments/AI need internet; plan + start-screen offline fixes reach desktop after publishing
- [x] Plugin preparation: saved-state fields for desktop plugins, pass-through where no host runs, shared-memory audio link + AudioWorklet insert + fake host, all tested (needs cross-origin isolation in the desktop window before real use)

## Nov 1 — Master upgrade brief (phases 1–8, one at a time)
- [x] Phase 1: audit + fixes (synth LFO/arp sync & swing, import success/failure, desktop menu commands, honest update message, Save As/close-save with failed takes, device-library commit, drum lane double-click, capture/preview cleanup); clear track verified staying on Edit (desktop + phone)
- [x] Drum pad samples always saved as the project's own cloud copy; unreadable old samples no longer block opening
- [x] Phase 1 leftover: Generate Stem/Separate Stems no longer Coming Soon
- [x] Phase 2: looper undo + song-bar sync + true rings, reel rotation from tape position, input loss/change handling, MIDI clock send/follow, honest sample-rate display (autosave/crash recovery excluded: manual-save-only rule)
- [ ] Phase 2 not done (needs decisions/hardware): interface inputs beyond 1/2, loopback latency calibration, selectable sample rate/buffer (browser-limited), MIDI-note loops in looper
- [x] Phase 3: file drops at drop position, Ctrl+D clip duplicate, Ctrl/pinch zoom, undo-right-after-edit fix, per-clip colours, pan/width knobs (wheel + double-click reset), mixer peak hold
- [x] MIDI/drum part editing: move one part, trim both edges (drums: left trim, right stretch, Alt+right trim)
- [ ] Phase 3 not done: per-channel input selection, pre/post send switch, automation lane controls in mixer strips
- [x] Phase 4: drum HOLD wired, note repeat (hold-to-roll, 6 rates), sampler/pad knobs + Normalize, reverse plays the trimmed part, preset search, 8 Sequence presets, honest mod-matrix warnings, drum envelope knobs
- [x] Drum pattern chaining (patterns 1–8 in order with bars each, CHAIN on/off, playing step lit, timeline label)
- [ ] Phase 4 not done: multi-sample layers, separate loop points, per-pad sends, per-track swing
- [x] Phase 5: desktop split view (timeline above any editor, draggable divider, remembered), remembered zoom + rail state, 40px touch targets for phone timeline toolbar/zoom/song lane
- [ ] Phase 5 not done: editable keyboard shortcuts, saved-library search + drag to timeline, true portrait layout (phones currently show the sideways studio by design)
- [ ] Phases 6–8: wait for Phase 5 report

- [x] Sign-in page lists AI Co-Producer, Generate Stem and Separate Stems as Available now (Nov 21)
- [x] Phase 6: AI Co-Producer / Generate Stem / Separate Stems switched on; 25 AI uses per person per day (server-enforced, shown in each tool); stem separation 15-min deadline + real cancel; Hum to Beat transpose/snap-to-key/instrument/tempo; Bass Generator regenerate variations
- [ ] Phase 6 not done: true AI voice conversion (no suitable service connected), dedicated Vocal Forge lyrics-to-tempo tool
- [x] Phase 7: whole-song range, stems + one-track export, MIDI export, cancel, choose save folder, export history, delete confirmations, project-owned copies of sampler/clip/pad audio
- [ ] Phase 7 not done: autosave/recovery (manual-save rule), Video Sampler video isn't saved in cloud projects, device-list entries are only shortcuts (not separate saved copies)
- [x] Phase 8: full QA pass (399 tests, 0 type errors, 3-min session memory steady, 60 fps, 22 tools error-free, phone recording, 0 dependency advisories); completion report delivered

## Phone fit-to-screen (sideways)
- [x] Edit screen fits without scrolling; Add track menu pinned in the Edit header
- [x] Drum machine → Drum roll tab fits; all rows in one internally scrolling grid (paging removed per Christopher)
- [x] Studio View front and back both fill the screen edge to edge (back desk/floor rows uncapped on phone fit)
- [ ] Drum Play pads / Sound / Kit tabs
- [ ] Synth, Touch Synth, Sampler, Sample pads, Sound library, Live View, Live Looper
- [ ] Mixer, Studio View, Reel-to-Reel, Video Sampler, Bass Generator, Mastering, Plugins, Settings, Audio Converter

## Nov 6 — Phone fixes (Christopher, sideways phone)
- [x] Pad Sampler pads bigger, still square
- [x] Keyboard shows note names on every key (C D E… and sharps) like a real keyboard
- [x] Mixer: kick fader can be raised from the bottom; channel top no longer overlaps controls
- [x] Knobs and menus easier for big fingers on phone
- [x] Edit screen and drum machine top rows no longer overlap controls
- [x] Bass Generator generates a new pattern each time
- [x] Edit screen: visible vertical scroll bar (Android hides styled scrollbars)
- [x] Edit screen: ruler stays aligned when using the horizontal scroll bar
- [x] Synth screen: pick any synth type, not only Acid Bass
- [x] SYNCPADS bigger so delete/mute buttons aren't hit by accident

## Nov 6 (2) — Phone follow-up (Christopher)
- [x] Bass Generator phone preview plays only the bassline (song stays silent, no extra track)
- [x] Edit screen: touch-sized horizontal scroll bar with zoom − / +, ruler follows
- [x] Edit screen: transport/record row and tool rows no longer cut off (wrap/compact instead of clipping)
- [x] Drum roll: every drum row reachable with its own side scroll bar
- [x] Edit screen: track name area resizable (drag the teal edge; 120–420px on phone, remembered on the device)

## Nov 7 — Bass Generator, mixer loudness, FX Rack, Touch Synth drums (Christopher)
- [x] Bass Generator: "Generate for me" removed; Generate bassline + Write my own notes remain
- [x] Mixer faders: dB taper with up to +6 dB boost (was +1.6 dB) on desktop/phone tracks, buses, master and MIDI CC; printed dB scale beside faders
- [x] "Plugins" renamed "FX Rack" in menus, rail, phone and search
- [x] Touch Synth drums: four columns (kick · closed/open hat · snare · clap) with colour display and lit pads

## Nov 8 — Guitar rig (Christopher)
- [x] Lead Guitar Amp (Clean/Crunch/Lead channels, mid boost, tone stack, master, 3 cabinets, mic) and Bass Guitar Amp (compressor, drive above 250 Hz, 4-band EQ, contour, 3 cabinets, DI/amp blend)
- [x] Ten pedals: overdrive, fuzz, wah (pedal/auto/envelope), octave, analog delay, spring reverb, compressor, clean boost, vibe, rotary speaker — stompbox look with working footswitch
- [x] New "Amps & Pedals" category in every effect list; 15 presets each

## Nov 8 (2) — Christopher
- [x] External MIDI instruments (hardware synths/drum machines through MIDI out, held notes, Stop silences, mute respected, audio return)
- [x] Remove the owner's personal name from customer-facing pages; contact email info@synclabsapp.com
- [x] Update login page features
- [x] Granular synth

## Nov 8 (3) — Live Drummer, DJ Decks (Christopher)
- [x] Live Drummer: 39 styles (Electronic, Hip-Hop & R&B, Band, World & Latin), simple↔complex / soft↔loud pad, fills, feel, swing, hat/ride, kit, piece mutes
- [x] Jam live (Play, Fill, Break, Crash, New variation) on its own or locked to the song's bars; print a groove or the recorded performance to an editable drum track
- [x] DJ Decks: two decks, BPM detection, Sync, pitch/nudge, cue + 4 hot cues, loops, 3-band EQ, filter, crossfader; load files, local files or the current song
- [x] Record the DJ mix and save as WAV or MP3
- [x] Phone sideways layouts fit without scrolling (drummer split into Play / Styles / Print pages)
- [x] Login features updated

## Nov 8 (4) — Turntables, DJ meters, drum sets (Christopher)
- [x] Two turntables on the DJ decks; record turns with the deck, tone arm follows the track; label shows the file's cover picture or a picture you choose
- [x] Left/right meters for deck A, deck B and master on the DJ mixer (peak hold, clip lights)
- [x] Live Drummer drum set that changes with the genre (acoustic, electronic, beat pads, Latin percussion; own colour per style); pieces light up as they play and play when tapped
- [x] Preview the drummer alone (song pauses) or play with the song
- [ ] Listen on a real phone (not checked: real speakers / real phone)

## Nov 8 (5) — Rock drummer, Amp Room (Christopher)
- [x] Live Drummer: Rock is its own genre group (12 styles: Rock, Classic, Hard, Punk, Pop Punk, Metal, Double-Kick Metal, Grunge, Indie, Half-Time, Ballad, Surf) on a rock kit with an amp wall; Band gains Second Line
- [x] Amp Room: separate area for guitar/bass amps and effect pedals (pedalboard, amp stack, signal flow, add/stomp/edit, new guitar/bass track, arm + hear me)
- [ ] Listen to the rock styles and play a real guitar through the Amp Room (not checked: no listening test, no real instrument)

## Nov 8 (6) — DJ playlists (Christopher)
- [x] DJ Decks playlist: add music (button or drag from computer / left menu), reorder, remove, load any track on deck A or B (buttons or drag onto a deck)
- [x] Save named playlists on this device (with a copy of their music), reopen, rename, delete (with confirmation); unsaved-changes warning
- [x] Phone: List button opens the playlist over the whole DJ screen
- [ ] Try on a real phone and after a real reload (test mode keeps playlists in memory only)

## Nov 8 (7) — DJ headphones, turntables, mixer look (Christopher)
- [x] Headphone CUE on each channel (pre-fader): MONO SPLIT on one output (left = cue, right = master) or a second output device (Chrome/Edge on a computer); MIXING and LEVEL knobs
- [x] Silver direct-drive turntables: strobe-dotted platter, tone arm with counterweight, working START·STOP and 33/45 buttons, green pitch-zero light
- [x] Black two-channel club mixer face: TRIM, HI/MID/LOW, COLOR filter, orange CUE, centre meter bridge, headphone section, scaled faders, slotted crossfader
- [ ] Try with real headphones and a real second output (not checked: headless browser has no output devices)

## Nov 8 (8) — DJ back to the start (Christopher)
- [x] ⏮ button on each deck: back to the beginning (keeps playing if playing)
- [x] Drag the top waveform: right winds back, left moves ahead; quick swipes travel further (up to 12×)
- [x] Grab and turn the record: backwards winds back, forwards moves ahead; sound holds while held and plays on when released; tapping the label still picks a picture

## Nov 8 (9) — DJ tone arm and scratching (Christopher)
- [x] Pick up the tone arm and set it down anywhere on the record to play from there (silent while lifted)
- [x] Turning the record by hand now sounds: forwards and backwards at the hand's speed; held still = silent

- [x] Live Keys: session keyboard player (52 styles in Jazz, Rock, Blues & Gospel, Hip-Hop & R&B, Electronic, Pop & Country, World & Latin) with key/chords/sound/range, runs, breaks, hits, lit keyboard and print to timeline; Jazz group (10 styles, bop kit) added to the Live Drummer. Tests pass; not listened to or tried on a real phone.

- [x] Small sideways phones: Live Drummer, Live Keys and DJ Decks controls no longer overlap (two rows of performance buttons, full-width Live Keys keyboard, DJ deck buttons below the turntable and pitch). Test phone at 360×601 and 412×915: zero overlapping controls; Alone preview makes sound on drummer and keys; a loaded track plays on deck A. "This song" now warns when the song is silent instead of loading silence. Real-phone check pending.

- [ ] Phone DJ Decks silent on the owner's Android phone: Play now reports what blocks the sound (phone holding sound back / a control turned down) and logs project.dj_play_check — waiting on the owner to retry on the published app.

- [x] Phone Live Drummer, Live Keys and DJ Decks: wide teal side scroll bar scrolls the page without touching knobs/faders (sits under the DJ playlist/headphone sheets). Tested at 360×669 with drags; real-phone check pending.

- [x] Drum machine Flam, Roll and Mutate work on the chosen drum
- [x] DJ Decks hardware controller: Pioneer DDJ-400/FLX4 layout, Learn for others, button lights
- [x] Help Center: every feature in categories with can / can't lists

## Nov 11 — Preset categories and docked mixer (Christopher)
- [x] Synth preset window opens a categorized browser: sound types, styles, My Presets, search; stays open while auditioning (all five synths, phone sheet)
- [x] Desktop mixer docks under the timeline like Studio Pro: drag bar to resize, F3 shows/hides, Full view option
- [ ] Try on the owner's computer and phone after publishing

## Nov 11 — Expand every scope (Christopher)
- [x] Every device scope opens a big Spectrum Analyzer window like the Studio One reference (source menu, Follow Selection, Analyzer, peak hold, scope view; phone full screen)
- [ ] Try on the owner's computer and phone after publishing

## Nov 11 — Presets, moving blocks, deleting blocks (Christopher)
- [x] Synth presets no longer sound alike: built-in voice warmth made light (it squashed every preset into one tone); voice/choir and big unison presets get level make-up
- [x] Move a note block or beat part to another track: drag it up/down onto the lane, or To track above/below in the block menu / Move part to… in the track menu
- [x] Deleting a tapped block removes that block: hidden recorded takes are no longer deleted instead, cut blocks outside the loop delete whole, and the block's Delete is clickable while the track menu is open
- [ ] Owner listens to the presets and tries moving/deleting blocks on the published app


## Nov 11 — Every effect sounds different (Christopher)
- [x] Measured every effect and preset on the same beat and chords; Tape Echo/Stereo Delay, Pulse Grid, Harmonic Body, Analog Filter, Mod Engine and Stereo Imager made distinct
- [ ] Bit Crusher's character presets barely change the sound — strengthen next
- [ ] Owner listens on the published app

## Nov 11 — Distinct arps/sequences and real pianos (Christopher)
- [x] Every arp/sequence preset gets its own rate, rhythm and riff (shared live/song/export arp)
- [x] Song playback arpeggiates held chords; chord mode for stab sequences
- [x] Modelled piano engine (grand, bright, felt, upright, honky-tonk, tine EP, reed EP, toy) + Piano presets; Live Keys pianos use it

## Request 2026-11-13 (settings, DJ, synths, browser, open source, customizing, drummer, Studio View)
- [x] Settings: hide audio interface details unless an interface is connected
- [x] DJ Decks: record drops onto the platter, replay of recorded moves, list finds the loaded song
- [x] Modular Tech + Granular: many more presets; truly granular sounds
- [x] Modular Tech: more advanced, technical modules
- [x] Logic-style browser: type to find sounds/presets/effects fast
- [x] AI assistants can control the app: in-page studio tools + sign-in-protected connector (synclabsapp.com/mcp)
- [ ] Open-source licence (waiting on Christopher: MIT, GPL or source-visible no-resell)
- [x] Reaper-style customizing: shareable look packs (theme, panel skins, mixer finish)
- [x] Swappable designs, first device: reel-to-reel (5 machines, shared in look packs)
- [ ] Next swappable designs (mixer, synths) — Christopher to choose / send reference pictures
- [x] Live Drummer: real-looking drum kit that visibly plays
- [x] Studio View: connected gear shelf + back-view USB/Bluetooth/cable links

## Cleanup & safety pass (Nov 20)
- [x] 1. Build stability: server functions use validator(); seroval pin skipped (neither 1.6.11 nor 1.6.12 has a ./shared export; build passes on 1.6.12)
- [x] 2. Lint: 0 errors. Prettier on source; var/const/case/unused-expression fixes; modular.ts anys typed; 4 payment anys left as warnings
- [x] 3. Image rights: Scan 7 removed (empty frame), license note added
- [x] 4. Privacy: README/legal pages/Help Center read SUPPORT_EMAIL / FOUNDER_EMAILS; no migration needed
- [x] 5. Maintainability: moved drum voices + DSP helpers out of audio-engine.ts, take-region helpers out of store.tsx (re-exported)
- [x] 6. Verify: 905/905 tests, typecheck, build OK

- [x] Multi pitch (SPREAD one-sound-per-pad and CHORD modes, scale, chord type, original-pitch pad) on Sampler, Pad Sampler and Video Sampler. 14 tests; signed-in browser checks measured the played pitches on all three. Pad/Video setting is session-only; phone layout unverified.
- [x] MPC tools on all three samplers: Note Repeat (rates + swing), pad/chop edit (tune, fine, level, pan, ADSR, filter + envelope, pitch envelope, velocity, mono/poly, mute groups, one-shot/note-on, mute), Pad Sampler pattern swing and tempo follow, Video Sampler through its own mixer channel with pitch-kept stretch. Velocity layers not built.

- [x] Reel shelf (10 reel types, load/remove animations, named reels) and Save reel / cassette / CD to the account (lossless files, downloaded when loaded, delete asks first). Signed-in save → reload → load verified for reel, cassette and CD; CD keeps its own copy after its source reel is deleted; test items removed. Not published.

## Founder dashboard & sign-up emails (Nov 22)
- [x] Sign-in history (name, email, location, device, plan) saved; founder-only read. Verified signed in: entries recorded once per visit; location shows only on the live site (preview has no location data).
- [x] Live pop-up for the founder when someone signs in or sends a support message. Verified with a test customer.
- [x] Founder Analytics page (/admin): overview stats + 30-day chart, sign-ins, accounts, messages inbox (read/done/reply), CSV downloads.
- [x] 30-day, 12-email benefit campaign written; opt-in box on sign-in + Settings switch; privacy policy and Help Center updated.
- [x] Loops connected: opted-in unpaid accounts synced with plan/isPaid and campaign_start; payments re-sync plan. Verified a test contact reached Loops, then deleted it.
- [ ] Build the Loop in Loops (trigger campaign_start, 12 emails, filter isPaid is false) and verify the Loops sending domain — needs the founder in the Loops website.

- [x] Founder-only notification settings (Settings → notifications): sign-in, app opening, time-spent-when-leaving and message pop-ups, optional desktop notifications; time in app on the dashboard. Verified with a test customer: sign-in pop-up and "left after 1 min" pop-up; 70 s recorded.
- [x] Live collaboration ("Live together"): invite people to a song by email, everyone in the song sees changes as they happen, shows who is in the song. Saving stays manual. Verified with two signed-in browsers (channels added on each side appeared on the other).

- [x] Live Drummer screen explains/fixes a guitar-like sound from Live Keys pedals when Preview plays both. Verified on a copy of "Track 11182026".
- [x] Own colours for knob ring, knob body, sliders/faders and front panel — all devices + per device (Appearance & themes, and Knobs & panel button on device colour bars). Verified on drum machine and mixer in the preview.
- [x] Sampler, Pad Sampler and Video Sampler: letting go of a key/pad stops the sound (Gate default for new sounds; saved songs keep their mode). Verified Sampler screen key + typing key in the preview.

- [x] No-scroll synth redesign (desktop only; phone unchanged): Spec 4, Acid Bass, Touch, Poly, Modular Tech, Granular — measured at 970×942 and 1440×900, knobs/X-Y/cables verified

- [x] Two 14-day starts: Free Access (no card: save/export/master, no AI) and Premium trial (card, everything); trial countdown + cancel in account; AI tools Premium-only enforced on the server.
- [ ] 3-day trial-ending reminder email — blocked: needs a verified email sending domain.

## Phone timeline corrections (Nov 28). Phone only; desktop untouched.
- [x] All 15 points of the correction list: identical 124×48 track headers (name, M/S/ARM, menu; rest in Track controls), 18% header share, 5 full rows at 740×360, one row of 30px chips with faded edge, + Track and More sheets, 24px ruler with a number on every bar, single white playhead with bar flag matching BAR · BEAT, Follow / Fit song / Jump to playhead, no zoom slider, scroll pill, watermark or hatching, labelled transport buttons, large readout with filling beat segments and REC badge, padded rail tabs, phone track palette (red only for recording).
- [x] Checked at 740×360 and 360×740 in test mode: header sizes, chip text, playhead position vs readout, jump/fit, sheets, mute, recording look; layout self-check passes on all 76 screens. Real phones, pinch zoom and real-song recording untested.
- [ ] Still open from the master brief: long-press shortcuts, empty-state cards; phone mixer strips still use each track's own colour.

## Phone redesign — master brief (Nov 28). Phone only; desktop untouched. Graphite grey default; clock in Menu drawer only.
- [x] 1. Top transport bar + fixed labeled nav rail + non-overlapping zones (Transport panel removed, one screen/sheet at a time)
- [x] 2. Searchable Menu drawer + Sounds/Tools grids (search, Recent, two full rows, no clipped tiles)
- [x] 3a. Timeline: compact 44px rows (5 visible), one chip tool row, Fit song / zoom / pinch / Follow / Jump to playhead
- [ ] 3b. Timeline: growing red recording block with "REC · bars 3 -> 5", playhead bar-number flag, loop handles polish
- [x] 4. Mixer: 74px strips (9+ visible), level meters instead of scopes, pinned master, filter chips, name opens detail sheet, double-tap reset, dB bubble
- [x] 5. Drum Machine (STEPS/PADS/SOUND/KIT) and Synth (PLAY/SOUND/FX/ARP/ROLL) phone screens with their own Back bar (Nov 28 screenshots). Still open: mini step roll beside the pads, bank chips on the bar.
- [x] 6. Phone colours in Appearance (background, accent swatches + hue/brightness/hex, record colour, preview, Save theme, Reset)
- [ ] 6b. Editable track colours on the phone (track colours are saved in the song, so a phone-only override needs its own design)
- [x] 7a. Layout self-check script (scripts/phone-layout-check.py, passes on every screen at both sizes), new tour, screen stays awake, optional vibration
- [ ] 7b. Keep / Redo / Undo take chip, empty-state cards, long-press tab shortcuts

## Phone screenshot fixes (Nov 28, second round). Phone only; desktop untouched.
- [x] Mixer: M/S/record, meter and fader each in their own column (they overlapped); mixer menu chip renamed SETUP; slimmer scroll bar.
- [x] Drum Machine: one bar (Back, STEPS/PADS/SOUND/KIT, patterns), no window header or wooden rails; 5 drum rows visible; 10 pads in two rows; Tap REC on the bar.
- [x] Synth: one bar (Back, PLAY/SOUND/FX/ARP/ROLL, preset arrows, More); PLAY fits 8 knobs, X-Y pad, HOLD and keyboard without scrolling.
- [x] Tool windows can no longer be dragged loose on a phone (it hid the transport bar and tabs).
- [x] Checked in test mode at 669×360, 740×360 and 360×740: overlap check passes on all 100 screens; a key and a pad make sound; knobs, presets, tabs and Back work. Real phone not tested.

## Save & name (Dec 6)
- [x] Melody Generator: Run pattern / Add pattern to timeline also at the top; Save patch (My patches); 27 new melodies in nine styles.
- [x] Every effect: save, name, reload and delete your own presets (My presets).
- [x] Saved patches and effect presets follow the account (owner chose "My account").
- [x] Samples: Save to library from the Pad Sampler with category folders; MP3/MP4 imports filed by name.
- [ ] Move Drum Machine sound presets and My chords to the account too (still on the device they were saved on).

## New studio effects + unique gear faces (Dec 9)
- [x] Six new effects: Precision Equalizer, Studio Compressor, True Peak Limiter, Multiband Saturator, Vintage Tape Delay, Vintage Filter (sound checked with test tones, limiter checked live; presets, help).
- [x] Every rack effect has its own faceplate, knob style and size (slim, standard, tall, half-rack, desktop, module); screens/scopes only where they help. Same faces in the strip under the timeline (owner chose real gear there too) and in mixer effect windows.
- [ ] Not looked at on a real phone; amps and pedals keep their Dec 8 look.

## Dec 10 — Ambience effect
- [x] Add a distinct half-rack Ambience unit with room reflections, diffuse decay, live controls and 14 factory recipes.
- [x] Verified stable stereo decay, dry/mono modes, live edits and 14 distinct rendered recipes; signed-in unsaved song: imported test tone plays through Ambience, presets/bypass/Decay edit work, all 11 rack controls render; 11 tests, targeted lint and automatic build pass.

## Dec 13 — My Library folders
- [x] Create own (empty) folders, move files between folders, delete a folder with its files after confirming.
- [x] Export a folder as a ZIP; import a ZIP, loose files or (where the browser allows) a whole folder, on the account or this device.
- [x] Checked on desktop and both phone layouts in test mode, and on the account with a temporary test user. Real phones not tested; folders are one level (no folders inside folders).

## Dec 13 — Sound Check pictures
- [x] Every Sound Check place shows its device in a setting, with waves leaving the speakers in step with the level while it plays.
- [x] Checked all 12 places playing on desktop and the picture's fit on the phone layout. Real phones not tested.

## Dec 13 — Two paid plans (Pro and Premium)
- [x] Pro $9.95/mo or $119.40/yr: everything except AI tools and mastering. Premium $19.95/mo or $239.40/yr: everything. Both have a 14-day card trial.
- [x] Rules in plan-tier + database (AI check), Mastering and Studio master gated to Premium, plan screens, pricing page, help, emails and login screen updated.
- [x] Checked: login screen (desktop + both phone layouts), pricing page, new-account choice with Premium checkout showing $19.95 (test payments), Pro account blocked from Mastering with an upgrade offer.
- [ ] Publish so the Premium prices reach live payments. Founder Analytics still labels both paid plans as "Pro".

## Dec 13 — Phone effects scrolling and Close
- [x] Separate touch scroll bars for mixer channel/effect lists and all shared effect editors; FX Rack and Amps & Pedals use the phone page scroll bar.
- [x] Gray/white Close stays outside the scrolling controls and overrides rack/pedal skins; sideways effect windows stay inside the phone stage.
- [x] Browser-checked channel scrolling, Ambience, Pro-EQ 8, Bus Compressor and Overdrive Pedal on both phone layouts: bar dragging preserves parameters, Close is readable and exits; FX Rack bar visible. Shared scroll math tests pass. Real phones not tested.

## Dec 16 — SyncLab Geo Marketing
- [x] Audit: TanStack Start + Lovable Cloud, admin role in user_roles/has_role, founder dashboard at /admin, Paddle subscriptions, free_access_trials. Storage added (campaigns, activity, beacons, report), all admin-only.
- [x] Phase 1: founder-only dashboard at /geo-marketing, campaigns and zones (place search or coordinates, 1/3/5/10 mi), QR codes (PNG/SVG), promo pages per audience with real screenshots (/go/<code>, /for/<audience>), tracking, analytics with date filters and comparison, report and zone export.
- [x] Checked signed in as the founder: create, activate, QR downloads, two counted visits and a button tap, export, edit, pause (no counting), beacon register/remove, delete; signed-out visitors are sent to sign in; promo page at desktop and phone width. 8 rule tests pass.
- [x] Store buttons hidden until the apps exist (owner: not yet).
- [ ] Not checked with a real new account: crediting a sign-up, trial or paid plan to a campaign (rule is unit-tested only).
- [ ] Phase 2 needs a Google Ads or Meta ad account (zones export and ?s=ad links are ready). Phase 3 needs a native iOS/Android app and beacon hardware (contract in src/lib/geo/proximity.ts and docs/geo-marketing-native.md). Publish so synclabsapp.com/go links work.

## App in many languages (owner wants as many languages as possible)
- [x] Step 1: language choice + Spanish, French, German, Portuguese on welcome/sign-in, pricing, promo pages, privacy choices and the main studio menu (tests + browser checks green, Dec 16 2026)
- [ ] Step 2: more languages (owner asked for as many as possible) — add one dictionary file per language in src/lib/i18n/strings
- [x] Japanese and Simplified Chinese: every existing translation key, browser-language selection and picker entries. Five rule tests pass; desktop Japanese and phone Chinese automatic selection, manual switching and refresh persistence checked with no overflow or page errors; both studio menu languages checked in disposable test mode
- [ ] Step 3: owner chose "Everything in the studio" — translate screen by screen: start screen, top bar/transport, timeline + track menus, mixer, settings, help, instruments, effects, tools, pop-up messages, page titles

## Dec 19 — Robot Voice Generator
- [x] Built-in talking machine: 384 sayings in 12 groups, 59 voices in 7 kinds, typed words and numbers, 8 knobs, wave/chord/melody/timing menus, random voices, favorites, saved words and voices, Add to song, Send to Pad Sampler (bank A first), Download WAV. 23 rule tests pass; browser-checked on computer and both phone positions (spoken through the master, song kept playing, zero missed steps). Real phones not tested.
- [ ] Could grow later: more sayings and voices, other languages (English only now).

## Dec 19 — Arrangement template playback length
- [x] Reproduced: applying an eight-bar template left the old four-bar loop active.
- [x] Restore whole-song playback and full-length loop markers while preserving sounds and recordings.
- [x] Verified on phone and desktop: playback passes the old four-bar boundary and stops at the saved eight-bar end. All 13 template, transport and Undo tests pass.
- [x] Rule: a loaded structure plays through its saved length, then stops. Reviewed the shared phone/desktop template picker, capture/restore, scheduler, manual project save/open, Undo/Redo, Live together bar sharing, whole-song export, CD rendering and mastering. All use the restored length; peer Loop controls and explicit export ranges stay local/user-chosen. Account template storage keeps the same data; no saved records changed.

- [ ] Android phone: sound in and out, distortion (Dec 19–20). The owner's recording showed silences and the song running about 12% slow: the phone could not finish the sound in time. Done: lighter phone reverb and leaner synth notes (sound-processing load roughly halved in a simulated phone), mixer meters no longer redraw the app (mixer screen load down about four-fifths). Waits on the owner confirming on his real phone after publishing; if it still drops out, next is fewer parts per drum/synth note on phones.
- [x] Controller faders/knobs: sound and on-screen control follow at once; the full redraw waits for the hand to rest (Dec 20)
- [x] Computers: a mix past full scale is rounded off for listening instead of hard-clipped (Dec 20). Note: a default drum track still peaks above 0 dB on the master meter; lowering default levels would change saved songs, so it was left.
- [x] Robot Voice: louder, less hiss (Dec 19)

## Dec 20 — Guitar neck, template removal, smaller effect devices
- [x] Separate Bass Guitar entry removed from Add track and the tools list on phone and computer; bass guitars stay inside Guitar (owner confirmed).
- [x] Playable guitar neck (six strings; four on basses) on the computer panel and the phone PLAY screen, next to the keyboard; Space Age Guitar and Space Age Bass with neon colours. Played in a test browser on computer and both phone positions: frets and strumming sound through the master. Real phones not tested.
- [x] Arrangement templates: Remove template with a confirmation, and a line showing each template's parts and full length (owner confirmed layout and full length only, no music). Checked on computer and phone.
- [x] Effect devices with few knobs are smaller boxes; graphs, scopes and readout windows are smaller in the rack, effect windows and the strip under the timeline. Checked in the FX Rack and the strip on a computer; phone effect windows and amps were not looked at.

## Dec 21 — Phone round
- [x] Phone piano roll: NOTE TOOLS sheet solid, above grid and keys, own scroll bar; chord list, tools sheet and tool row scroll by finger (checked with touch drags at 360×669).
- [x] Messages disappear after 3 seconds (phone and computer measured).
- [x] Phone drum roll: no row/step numbers; note control bar under the grid (foldable). With the bar open about 3 rows show at once; folding it gives the rows back.
- [x] "Restore your project?" question before reopening (checked signed in, read-only).
- [x] Acid Bass higher contrast (phone and computer screenshots).
- [x] Phone top bar MENU pinned and fully visible.
- [ ] Full screen by default: asks again on every touch until the browser grants it. Could not be exercised in the test browser; waits on the owner's Android phone after publishing.

## Dec 22 — Desktop track menus and USB MIDI notes
- [x] Clear desktop track-name menus and all nested choices; retain Appearance colours.
- [x] Sound starts before keyboard screen feedback; rapid same-port MIDI notes are not discarded.
- [x] Verified desktop menus and nested clipboard menu; simulated USB notes started in 0.1–1.8 ms in an active audio session and playback continued with zero missed steps. First cold note took about 31 ms for audio setup.
- [ ] Real USB controller latency needs owner verification; no hardware controller is connected here.

## Dec 22 — Advanced modules, granular sounds, clearer recordings
- [x] Twelve advanced Modular Tech devices with their own colours and 18 new racks; every knob measured to change the sound.
- [x] Twelve new Granular Synth sounds and 28 new voices (modelled, not recordings).
- [x] Lossless recording for song takes, channel prints, Pad Sampler pads and the Live Looper; voice-call processing off for pad microphones. Measured with a test microphone in a test browser.
- [ ] Recording clarity on the owner's phone and microphone needs the owner's ears; no real phone here.

- Done (Dec 31 2026): Auto Scratch DJ on the DJ Decks — any sample, 14 scratch types plus Let it play/Rest, editable boxes, added to the song as separate blocks. Not yet heard on a real phone.
- Done (Dec 31 2026): Live DJ on the DJ Decks — mixes the list across both decks (load, tempo match, bar-line blends with bass swap, finished song removed), scratch-in / beat juggle for hip hop tempos, Mix now, blend length, order and repeat. Checked with test beats in a test browser; not yet heard with real songs or on a real phone.
