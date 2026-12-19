/**
 * Built-in Help Center articles, grouped by category. Each article says how to use a feature,
 * what it can do and — honestly — what it can't do (browser, phone or provider limits).
 * Shipped with the app so help works offline.
 */

export const HELP_CATEGORIES = [
  "Getting started",
  "Recording",
  "Timeline & editing",
  "Synths & keys",
  "Drums & beats",
  "Samplers & video",
  "Mixing & effects",
  "Performance & DJ",
  "AI & smart tools",
  "MIDI & hardware",
  "Files & export",
  "Phone & tablet",
  "Desktop app & plugins",
  "Account & billing",
] as const;
export type HelpCategory = (typeof HELP_CATEGORIES)[number];

export type Article = {
  id: string;
  category: HelpCategory;
  title: string;
  tags: string;
  /** how to use it */
  body: string[];
  /** what it can do */
  can: string[];
  /** what it can't do (honest limits) */
  cant: string[];
};

export const KNOWLEDGE_BASE: Article[] = [
  {
    id: "open-instrument-exit-studio",
    category: "Getting started",
    title: "Open an instrument and exit the studio",
    tags: "phone timeline track open instrument drum synth sampler exit close save home",
    body: [
      "Tap Open instrument directly on a timeline track to open its drum machine, synth or sampler without using the track menu. The track name and menu keep their existing actions.",
      "On a phone, Exit studio stays in the top bar. It returns to Home & projects. You can also find Exit studio under SONG in Menu.",
      "If the project has unsaved edits, choose Save project, Don’t save or Cancel. A failed or cancelled save keeps the project open.",
      "Exit inside a device returns to the timeline. Exit studio leaves the studio; to close SYNCLAB itself, close its browser tab or use your phone’s recent-apps screen.",
    ],
    can: [
      "Open a track’s instrument in one tap.",
      "Leave the studio without losing edits accidentally.",
    ],
    cant: ["Exit studio does not close the browser or phone app."],
  },
  {
    id: "studio-effects-pack",
    category: "Mixing & effects",
    title: "Precision Equalizer, Studio Compressor, True Peak Limiter and the vintage units",
    tags: "equalizer eq compressor limiter true peak dbtp mastering multiband saturator saturation distortion tape delay echo vintage filter ladder gear rack faceplate knobs size",
    body: [
      "Add them from Add effect on a channel, a bus or the master. Precision Equalizer and Vintage Filter are under EQ & Filter, Studio Compressor and True Peak Limiter under Dynamics, Multiband Saturator under Distortion & Saturation, and Vintage Tape Delay under Delay & Reverb.",
      "Leave an instrument or tool with Exit: on a phone it stays at the top of the left navigation, and on a computer it is in the editor title bar. Effect windows and phone mixer channel windows have a labeled Close button. Closing a window keeps the instrument, effect and your edits in the song; effect window Close stays above the scrolling controls.",
      "On a phone, drag the vertical bar beside the effect controls to scroll without touching knobs. Mixer effect lists, effect windows, FX Rack and Amps & Pedals have a separate scroll bar when their content is taller than the screen. Close stays above the controls on a gray button with readable white text.",
      "Precision Equalizer has a low cut (12 or 24 dB), a low shelf, three bells with their own frequency and width, a high shelf and a high cut. Its screen shows the exact curve you are making.",
      "Studio Compressor has four characters: Clean, Opto (smooth, lets go slowly after a loud passage), FET (fast, adds a little grit) and Vari-Mu (squeezes harder the louder it gets). Detector Low Cut stops bass from pumping it, Look Ahead lets it catch the very start of a hit, Mix blends the untouched sound back in, and the needle shows how much it is turning down.",
      "True Peak Limiter stops anything going over the Ceiling, including the peaks between samples that ordinary limiters miss. Turn Input Gain up to make the song louder; the lights show how much it is holding back and the readout shows the true peak going out. For streaming, a ceiling of -1 dBTP is the usual choice.",
      "Multiband Saturator splits the sound into low, mid and high and drives each on its own, in four styles: Tape, Tube, Transistor and Fold. With every Drive at zero the sound passes through unchanged.",
      "Vintage Tape Delay has three playback heads at one, two and three times the Repeat Rate; Heads chooses which are on. Intensity is how many times the echo comes round (past 1 it feeds on itself), Tape Age makes it darker and wobblier, and Time Mode locks the repeats to the song's tempo.",
      "Vintage Filter is a warm resonant filter with Drive. Envelope makes the filter open (or close) with the loudness of the sound, and the LFO sweeps it on its own.",
      "Every effect now looks like its own piece of gear, in different sizes: slim one-row units, tall rack units, half-rack boxes, desktop boxes with wooden sides and narrow modules. Only the ones that need a screen or scope have one; all the controls are still there as knobs.",
    ],
    can: [
      "Shape tone with seven bands and see the exact curve.",
      "Compress in four characters with parallel mix and a detector filter.",
      "Limit to a true-peak ceiling, live and in exports.",
      "Saturate lows, mids and highs separately.",
      "Use 14 factory presets on each and save your own.",
    ],
    cant: [
      "Look Ahead on the compressor and limiter delays that channel by the same few milliseconds (up to 10 ms); other channels are not shifted to match.",
      "The tape delay and filter are modelled, not recordings of real machines, and the filter's resonance rings but does not whistle on its own.",
      "In a browser without audio worklets the compressor and limiter pass sound through untouched.",
    ],
  },
  {
    id: "replicator-tape-cassette-filterstep",
    category: "Mixing & effects",
    title: "Replicator, Tape Cassette and Filterstep",
    tags: "replicator beat repeat stutter glitch roll freeze tape cassette wow flutter hiss lo-fi lofi saturation dropouts filterstep step filter sequencer rhythm gate effect",
    body: [
      "Add any of them from Add effect on a channel, a bus or the master. Replicator and Filterstep are under Rhythm & Gate; Tape Cassette is under Distortion & Saturation.",
      "Replicator repeats a short slice of the sound. Interval is how often it happens, Start and Length (in sixteenths of the interval) choose where the repeats sit, and Repeat Size is how long each repeat is. Decay fades the repeats, Color makes each one darker or thinner. Output Mode: Mix keeps the original underneath, Insert swaps the original for the repeats, Gate plays only the repeats. Set Hold to Freeze to keep repeating until you switch it back.",
      "Tape Cassette makes a sound feel like it was recorded to cassette: choose the tape type, then add Saturation, Wow (slow pitch drift), Flutter (fast shimmer), Hiss and Dropouts. High Cut, Low Cut and Width narrow the sound like a small tape head.",
      "Filterstep moves a filter in steps. Drag in the picture to set the height of each step, choose how many steps and how long each one lasts, then set the filter type, Cutoff, Resonance and Range. Glide smooths the jumps, Swing delays every second step, and Right Offset shifts the right speaker's pattern for a wide sound.",
      "With Sync on Song, Replicator and Filterstep follow the song's tempo and line up with its beats while it plays, and in exports. Switch Sync to Own to use the Own Tempo knob instead.",
    ],
    can: [
      "Repeat, stutter and freeze sound in time with the song.",
      "Add cassette saturation, pitch drift, hiss and dropouts, with three tape types.",
      "Step a filter through up to 16 levels you draw yourself.",
      "Use 14 factory presets on each and save your own.",
    ],
    cant: [
      "Replicator repeats the slice it has just heard; it does not change the pitch of the repeats.",
      "Tape Cassette is modelled, not a recording of a real deck, and its hiss is heard whenever the effect is on, including in exports.",
      "Before the song has been played once, Song sync runs at the last tempo that was played (120 BPM in a new session).",
    ],
  },
  {
    id: "change-recorded-sound",
    category: "Recording",
    title: "Change a sound after recording",
    tags: "voice preset kit syncpads drum roll melody generator recorded take sound",
    body: [
      "Open the timeline track's ⋮ menu. For synths choose Change voice / preset; for drums choose Change drum sound / kit. Choose a new preset or kit in that track's instrument.",
      "Notes drawn in the drum roll and hits recorded from SYNCPADS keep their positions. Changing a kit or pad sound plays those hits through the new sound instead of the older recorded waveform.",
      "In Melody Generator, PLAYED BY selects your added melody track. Choose a synth and a synth preset, then press Apply voice to track. This changes only the sound; Add / Send also changes the pattern.",
      "The original recorded waveform stays available as an alternative. Sound changes use retained notes or drum hits, so you do not have to record the part again.",
    ],
    can: ["Change synth voices, drum kits and pad sounds without moving retained notes or hits."],
    cant: [
      "Turn an audio-only recording or imported song into editable instrument notes by changing a preset.",
    ],
  },
  // ───────────── Getting started ─────────────
  {
    id: "live-together",
    category: "Getting started",
    title: "Work on a song together, live",
    tags: "collaborate collaboration share invite live together friend band partner co-write shared song",
    body: [
      "Save the song first (File → Save). Then press SHARE in the top bar (on a phone: the people button at the top of the Menu drawer).",
      "Type the other person's email and press Invite. SYNCLAB doesn't email them for you: press the envelope next to their name to send the link from your own email app, or press Copy song link and send it any way you like.",
      "They sign in to SYNCLAB with that same email. The song appears under Recent files marked “Shared with you”, or opens straight away from the link.",
      "While you both have it open, the SHARE button shows LIVE and each person's initials. New channels, notes, drum hits, recordings, mixer moves, effects, tempo and song length show up on the other screens within a moment.",
      "Saving is still manual: File → Save saves the shared song for everyone in it. Changes nobody saves are gone when everyone closes the song.",
    ],
    can: [
      "Invite as many people as you like, and remove anyone from the song (owner) or leave it (invited people).",
      "See who has the song open right now in the Share window.",
      "Each person plays, listens and records on their own device; new recordings are uploaded so everyone can hear them.",
      "Arming a channel for recording stays on your own device, so you don't arm someone else's microphone.",
    ],
    cant: [
      "Play together in time over the internet — each person presses Play on their own device.",
      "Merge two edits to the same channel made at the same moment: the last change wins.",
      "Undo someone else's change — Undo only steps back through your own edits.",
      "Save without a plan: invited people need the free trial or a plan to press Save, like any song. Only the owner can delete the song.",
      "Send invitation emails automatically.",
    ],
  },
  {
    id: "workspace",
    category: "Getting started",
    title: "The start screen and workspace",
    tags: "start welcome workspace templates recent cloud open new project",
    body: [
      "The start screen lists your cloud projects, projects opened on this device, starter templates and your own saved templates.",
      "Pick a template or a blank project to open the studio. On a computer the File–Help menus stay at the top. On a phone, tap MENU at the top right: it opens a drawer where you can search every command (save, export, add track, MIDI, settings, help) and shows the time.",
      "On a phone the top bar always shows Record, Play, Stop, Return to start and Loop, the bar and beat you are on, the tempo (tap it for tempo, loop and count-in), the metronome and Undo/Redo. The tabs on the left never change order: TIMELINE, MIX, SOUNDS, TOOLS, FILES. Every button in the top bar has its name under it (REC, PLAY, STOP, RTZ for return to start, LOOP, METRO), and while you record the bar turns red with a flashing REC badge. Every timeline track is the same small row: the name, then M, S and ARM, with a ⋮ menu button beside them. Rename, colour and icon, notes, effects, automation, volume and Record on this track are in that menu under Track controls. The one row of chips above the tracks holds + Track, Replace, Overdub, Snap, Count-in, Loop part, Copy, Cut, Paste, Fit song, Follow and More (every other editing tool) — swipe it sideways or use the left/right arrows. Track order stays visible beside that row: tap it, then Up or Down beside a track name to reorder the whole track and its mixer channel together. Pinch the tracks with two fingers to zoom, and tap Fit song to see the whole song again. The white line is the playhead; its little flag shows the bar it is in, and a Jump to playhead chip appears when you have scrolled away from it. On the phone a red track is shown in one of the phone track colours instead, because red means recording; change those colours in Appearance. On SOUNDS and TOOLS, drag the tiles or the bar beside them to reach the lower rows. Messages appear as a small card under the top bar so they never cover the bottom row. In the mixer every channel has a level meter beside its fader that moves while the song plays. Every mixer strip (channels, buses, VCAs, aux returns and the master) has a ⋯ button above its name that opens its effects; a VCA has no sound of its own, so it shows the effects of the channels it controls. METRO turns the click on straight away, also while the song is only playing. Drop-down lists open as a window turned the same way as the app. The app goes full screen on your first tap on Android phones; on an iPhone, use Share → Add to Home Screen and open it from there, because Safari has no full-screen mode for web pages.",
      "The phone mixer shows tall channels with M, S and record on the left and a level meter beside each fader on the right, each in its own space and the master fixed on the right. Tap a channel name for gain, EQ, effects, sends and routing; double-tap a fader to reset it. SETUP chooses which channels, buses and sizes the mixer shows. Menu → Appearance has Phone colours (background, accent and record button) that change only this phone.",
      "The left menu (SYNCLAB TOOLS) opens every instrument and tool. Search Studio, above the timeline, finds any tool by name.",
    ],
    can: [
      "Open, rename and delete cloud projects from the start screen.",
      "Start from starter templates or your own saved templates.",
      "Use Split View to see an editor and the timeline together (on a computer).",
      "Use more than one monitor (on a computer): Window menu → Open on another monitor lists the mixer, piano roll / drum roll, drum machine, synth, Pad Sampler, keyboard, effects rack, Mastering, DJ Decks, Tape & CD Recorder, Video Sampler, Live View, Live Looper, Live Drummer, Live Keys, Melody Generator and Amps & Pedals. Pick one and it opens in its own window: drag that window to the other monitor and use S / M / L / FULL to size it. Several can be open at once, they all stay live with the song, and Dock (or closing the window) puts the part back. The same parts also have a Pop out button in their header.",
    ],
    cant: [
      "Projects are not saved by themselves — see “Saving projects”.",
      "Pop-out windows need your browser to allow pop-ups for SYNCLAB.",
      "The timeline itself stays in the main window, and windows return to the main screen when you reload — the browser does not let SYNCLAB remember which monitor each one was on.",
    ],
  },
  {
    id: "projects",
    category: "Getting started",
    title: "Saving projects and undo",
    tags: "save manual save recovery cloud recent rename undo redo close",
    body: [
      "Save with File → Save or Ctrl/Cmd+S. Saved projects appear in your cloud projects and in Recent.",
      "If you close a project with unsaved changes, SYNCLAB asks whether to save first. If a recording is still finishing, it waits for it before saving.",
      "Undo (Ctrl/Cmd+Z) steps back one edit at a time.",
      "File → Save Template… opens a small window where you type the template's name (it starts with the project name). Press Save or Enter; it then appears under your saved templates on the start screen.",
    ],
    can: [
      "Save to your account and open the same project on phone and computer.",
      "Undo and redo edits.",
      "Delete cloud projects; their files are cleaned up too.",
    ],
    cant: [
      "There is no autosave — anything not saved is lost when you close.",
      "The free version can't save projects. Saving needs Free Access or a plan (Pro or Premium).",
    ],
  },
  {
    id: "shortcuts",
    category: "Getting started",
    title: "Keyboard shortcuts and computer keys",
    tags: "shortcuts keyboard space play stop qwerty computer keys typing",
    body: [
      "Space plays and stops. Help → Keyboard shortcuts lists and changes the rest.",
      "Your computer's letter keys play the armed or selected instrument like a piano, and they record when you record.",
    ],
    can: ["Play and record notes from your computer keyboard.", "Change shortcuts in Settings."],
    cant: [
      "Shortcuts pause while you type in a text box, so typing a name never triggers them.",
      "Computer keys are not velocity-sensitive — every note plays at the same level.",
    ],
  },

  // ───────────── Recording ─────────────
  {
    id: "recording",
    category: "Recording",
    title: "Recording audio and vocals",
    tags: "recording microphone vocals input monitor arm punch take count-in overdub replace",
    body: [
      "Add an audio track and press ARM. SYNCLAB opens your microphone so you can see the input level before you record. New tracks you add are armed for you.",
      "Press REC in the transport. With Count-in on, the bars you chose click first and the song starts exactly on the next beat 1. Your microphone is already listening during the count-in, so you can come in right on the first beat.",
      "Without a count-in, SYNCLAB waits until the microphone is listening (usually a split second) before the song starts, so the first beat is never cut off.",
      "With the loop on and Replace selected, recording and playback both stop at the loop end, so what you just recorded never starts playing back on its own. Press Play to hear it. With Overdub, microphone recording keeps every pass as its own take so you can pick the best one; punch in/out limits recording to the loop.",
      "Recording a synth captures the notes you play. With Overdub on, recording keeps going round the loop and everything you played keeps playing, so you can layer pass after pass. When you stop, the waveform block is drawn from your notes.",
      "Snap (on by default, next to Overdub) puts each recorded note on the nearest grid line, using the Quantize grid, so the take and its waveform start right on the beat. Turn Snap off to keep your exact timing.",
      "Deleting a recorded synth or drum block also deletes the notes or hits underneath it. Undo brings them back.",
      "Cutting a recorded block (CUT or ⌘X / Ctrl+X) also takes the notes or hits underneath it. Cut never removes the instrument itself — only Delete track does.",
      "Cutting or deleting a block removes the whole block, even the part outside the loop and a note still ringing past its end, so no small piece is left behind.",
    ],
    can: [
      "Record microphone and interface inputs, with takes and loop recording.",
      "Choose Replace (new recording replaces what's there) or Overdub (stacks on top; on a synth it keeps looping so you can layer passes).",
      "Correct for your device's recording delay in Settings → Audio.",
    ],
    cant: [
      "A browser can't change your interface's buffer size or sample rate.",
      "If the meter goes red the sound is clipping — turn the gain down on your interface; SYNCLAB can't undo clipping after it's recorded.",
      "In Replace mode, recording and playback stop at the loop end. Drum machine takes stop there in Overdub too. Synths played from outside hardware record notes only, with no waveform.",
    ],
  },
  {
    id: "mic",
    category: "Recording",
    title: "My microphone or audio interface is not detected",
    tags: "mic microphone volt interface permission device audio input blocked",
    body: [
      "Open Settings → Audio and pick your input device. Interfaces appear once they are plugged in and the browser has permission. Audio interface details only show while an interface is actually connected.",
      "If the browser blocked the microphone, allow it in the address bar and reload.",
      "Some computers let only one app use an interface at a time. Close other audio apps and try again.",
    ],
    can: [
      "Pick any input and output the browser can see.",
      "Switch inputs during a session; if the device is unplugged, the take stops and keeps what was recorded.",
    ],
    cant: [
      "Device names stay hidden until you allow microphone access.",
      "On iPhone and iPad, Apple decides the routing — see “Audio interfaces on iPad and iPhone”.",
    ],
  },
  {
    id: "interface-ipad",
    category: "Recording",
    title: "Audio interfaces on iPad and iPhone",
    tags: "ipad iphone ios ipados interface volt scarlett usb-c control centre input output routing powered hub webkit safari sample rate",
    body: [
      "iPadOS 17 and later recognise most USB-C audio interfaces without drivers. Open Settings → Audio, press Detect devices and allow the microphone.",
      "Output: open Control Centre, tap the audio card at the top right and choose your interface.",
      "Power: many interfaces need a powered USB hub on iPad; an iPhone won't power a large interface.",
    ],
    can: [
      "Record through a class-compliant USB-C interface on a recent iPad.",
      "Play through the interface's outputs once chosen in Control Centre.",
    ],
    cant: [
      "A web page can't choose the speaker on iPad — Control Centre does that.",
      "Safari has a known Apple bug where it may keep using the built-in mic even when the interface is listed. If the meter only moves when you talk into the iPad, that bug is the cause; record on a computer instead and open the project on iPad.",
      "The sample rate can't be changed from the browser; set the interface to 44.1 kHz in its own app if it crackles.",
    ],
  },
  {
    id: "reel",
    category: "Recording",
    title: "Tape & CD Recorder (reel, cassette, CD)",
    tags: "reel tape recorder shelf save account load remove thread spindle 7 inch 10.5 inch quicktime load import mp3 wav file phone tablet ipad auto level quiet loud volume boost cassette deck mixtape side flip eject cd burner burn cd-r live cd cue wav record capture export",
    body: [
      "Open Tape & CD Recorder from PERFORM (phone: Tools). The tabs at the top switch between three machines: Reel-to-reel, Cassette deck and CD burner. They all record your input or the studio, with live meters.",
      "Reel-to-reel: pick a reel from the Reel shelf under the machine — reels in the style of Maxell, Sony, TDK, Ampex, Scotch and BASF tape plus 10 SYNCLAB reels (the buttons above the shelf show one maker at a time), 5″, 7″ and 10½″, in silver, black, gold, Detroit red, clear blue, white, smoke, orange and green, each with its own recording time (15 to 96 minutes). Press Load on machine (or double-click it) to see the reels drop onto the spindles and the tape thread through the heads; Remove reel lifts them off again. Give the reel a name, then press REC: it records a fresh tape on that reel and stops by itself at the end of the reel.",
      "Save your reels, cassettes and CDs: press Save reel, Save cassette or Save CD. It keeps the name and all the recordings (both cassette sides, every CD track) in your account, so they're on the shelf next time on any phone or computer you sign in on. Saved ones are marked SAVED; if you change one afterwards it shows UNSAVED and the button says Save changes. Long tapes take a while to upload — the button counts up while it saves. Loading a saved one downloads its sound first. The bin button deletes a saved reel, cassette or CD from your account after asking you.",
      "Cassette deck: pick a cassette from the shelf — cassettes in the style of Maxell, Sony, TDK, BASF, Memorex and Fuji plus 12 SYNCLAB ones, in Normal, Chrome and Metal, each with its real side length; the buttons above the shelf show one maker at a time. Name it and press Put in deck. You'll see it drop into the open door, the door close and the reels turn. OPEN swings the door out with the cassette still in it and CLOSE pushes it shut (pressing the door does the same); the deck only plays and records with the door closed. FLIP turns it over to side B, EJECT takes it out. Branded cassettes, reels and CDs are drawings in the style of the originals, not official artwork. REC records onto the side from the counter, like a real deck: what was under it is replaced and the rest stays. Recording stops by itself at the end of the side.",
      "CD burner: load a blank CD from the spindle (74 or 80 minutes, six colours plus Maxell, Sony, TDK, Verbatim and Memorex style discs) and name it. OPEN slides the disc tray out from the front of the recorder and CLOSE slides it back in; the recorder plays and records with the tray closed. REMOVE CD takes the disc out and puts it back on the spindle, leaving the player empty. Press REC for a live CD — every take becomes the next track until you press STOP. You can also add your song, copy any recorded reel or cassette side (saved ones too), or add an audio file. Rename, reorder, play or remove tracks, and the display shows how much room is left.",
      "Auto level (on by default) makes quiet recordings loud. Microphones and audio interfaces often record well under full volume; when you press STOP, Auto level raises the take to a strong, steady level and holds its loudest moments just under full volume so it never clips. The button shows how much it raised the last take. Loud takes, like your finished song, are left exactly as recorded, and nothing is ever turned down. If one side of the take is silent (a mic plugged into input 1 only), it plays from both speakers. Turn it off to keep the take exactly as it came in, then use Rec level / Record gain.",
      "Load a song from your phone, tablet or computer: under the machine tabs, Load an audio file as… has four buttons — Reel tape, Cassette, CD and QuickTime player. Pick one, choose an MP3, WAV, AIFF, M4A, FLAC or OGG file, and it lands on a new reel or cassette long enough for it (a long song carries on to side B), as the next CD track, or in the QuickTime-style player, named after the file and ready to play. Nothing needs to be in the machine first. On a computer you can also drop the file onto that box.",
      "From DJ Decks, Add to tape / CD sends a recorded mix straight onto the reel, a new cassette or the CD.",
      "Burn CD makes a ZIP with CD-quality tracks (44.1 kHz, 16-bit WAV, padded to whole CD sectors), a CUE sheet with the track names and 2-second gaps, and a HOW TO BURN guide. Open the CUE sheet in your computer's burning app (Music on Mac, Windows Media Player, ImgBurn, Burn and others) with a blank CD-R in the drive to make a real audio CD that plays in any CD player.",
    ],
    can: [
      "Record, play back and export each tape, cassette side or CD track as an audio file, or add it to your project.",
      "Save named reels, cassettes and CDs to your account and load them again on any device, and dub from tape to CD.",
      "Make a burn-ready audio CD package with track names for any computer with a CD drive.",
    ],
    cant: [
      "A web page can't control your computer's CD drive, so the last step — the physical burn — happens in your computer's burning app. Phones and tablets have no CD drive.",
      "Cassettes and CDs on the shelf are kept only while SYNCLAB is open. Use Save file, Add to project or Burn CD to keep them.",
      "The machines have their own transport — they don't start, stop or follow the song's Play button.",
    ],
  },

  // ───────────── Timeline & editing ─────────────
  {
    id: "timeline",
    category: "Timeline & editing",
    title: "Timeline, tracks and loop markers",
    tags: "timeline loop markers tracks tap double tap menu zoom follow snap playhead",
    body: [
      "Tap a track once to open its menu. Double-tap a drum track to open the drum roll, or a synth track to open the piano roll.",
      "Drag the loop markers at the top, or drag the band between them to move the whole loop. Drag the white playhead from the ruler or a track lane.",
      "The timeline follows the playhead horizontally by default on phone and computer. Turn Follow off to browse without automatic scrolling; turn it back on to keep the playing position visible.",
      "The bar above the timeline holds Edit, Clip, Quantize, Grid, Import, the bar-length menu and Follow. The line under it holds the recording and editing buttons together: Replace, Overdub, Snap, Count-in, metronome, the loop readout, Split, Cut, Paste, Delete, Loop selected part and Edit notes. On a narrow screen that line scrolls sideways.",
      "Clicking a track name or lane opens its menu right next to your mouse; the ⋮ button opens it beside the button. On a phone the menu opens in the middle of the screen.",
      "Only what you select gets a bright white outline. Clicking anywhere outside the timeline closes open menus and clears the selection (the current channel stays picked for Edit).",
    ],
    can: [
      "Add, rename, colour, duplicate, mute, solo and delete tracks.",
      "Resize the track-name area and zoom the timeline.",
      "Follow the playhead while playing.",
    ],
    cant: [
      "Only an explicit Delete track removes a channel — deleting a part never removes its track.",
    ],
  },
  {
    id: "clips",
    category: "Timeline & editing",
    title: "Cutting, moving and pasting clips",
    tags: "clip cut razor split paste copy duplicate move fade quantize mono stereo trim extend",
    body: [
      "Use the cut tool to split a clip exactly where the guide line shows. Drag clips to move them to another time or track.",
      "Move an audio clip, note block or beat part to another track: drag it up or down onto that track's lane (a dashed outline shows where it lands), or tap the block and choose Move part to… in the track menu.",
      "To delete one block, click it and press the Delete key (or DELETE in the bar above the timeline, or Delete selected part in the track menu). Only that block goes; the rest of the track stays. The whole block goes, even a part outside the loop markers — use Split first if you only want to remove part of it.",
      "To unselect: click the selected block again, click empty space in a lane or below the tracks, or press Escape while the song is stopped (the first Escape closes an open track menu, the second clears the selection).",
      "Copy, then Paste places the material at the playhead on the selected track and keeps that track's settings. Choose Paste at end in the track menu to append the copy after the last part; repeat it to keep extending the track. Duplicate track makes a full copy of the channel.",
      "To copy several tracks at once, press on empty space in the tracks (or the empty area under the last track) and drag a box over the blocks you want, like in Studio Pro — hold Shift or Ctrl/⌘ to add to what's already picked. When you let go, a small menu appears next to your mouse with Copy, Cut, Paste at playhead, Paste at end of track and Unselect; click or right-click any selected track to bring it back — the tracks stay selected. Or press in the channel-name column and drag down over the channels you want — every one you pass over is highlighted. You can also tick the small box beside each track name, Ctrl/⌘-click a channel, or Shift-click to highlight the run from the current channel. Then press COPY in the bar above the timeline or ⌘C / Ctrl+C. Move the playhead and press PASTE or ⌘V / Ctrl+V: every track lands back on its own channel, lined up together. A box copies only the blocks it covers (box two 1-bar blocks and you get those 2 bars), and separate 1-, 2- or 4-bar blocks paste as the same separate blocks — they are never merged into one long block. Paste at end of track puts the copy straight after the last block on each track, keeping the blocks lined up and the gaps between them.",
      "Copy and paste work while the song is playing too. A paste during playback lands on the nearest bar line so it stays in time; when the song is stopped it lands exactly at the playhead.",
      "In the audio clip editor you can quantize a recording to the beat, add fades, and make a mono or stereo copy.",
    ],
    can: [
      "Cut audio, MIDI and drum parts; move, copy, paste and delete parts.",
      "Move a synth/MIDI/sampler note block to another note track, or a beat part to another drum track, keeping its position or dropping it at a new bar.",
      "Stretch an audio clip longer from its right edge without changing pitch.",
      "Fade in/out, reverse and normalize clips.",
      "Paste at end of track to build a song quickly from loops you've already made.",
    ],
    cant: [
      "Edits never change your original file — they only change how it plays.",
      "Note blocks only move onto synth, MIDI or sampler tracks that show notes, and beat parts only onto drum tracks. Drum hits land on the same kind of drum; hits with no matching drum on the other kit are left out (you'll see how many).",
      "On a phone, dragging a block up or down may scroll the timeline instead — use Move part to… in the track menu.",
      "Very large stretches will sound processed.",
    ],
  },
  {
    id: "guitars",
    category: "Synths & keys",
    title: "Guitars and bass guitars",
    tags: "guitar bass guitar acoustic electric nylon steel 12-string jazz funk crunch distortion fingered picked slap fretless upright chords strum melody",
    body: [
      "Add one from Add track (Guitar or Bass guitar), or from Guitar and Bass Guitar in the tools list.",
      "Guitars: Nylon Classical, Steel Acoustic, 12-String Acoustic, Clean Electric, Jazz Hollow Body, Funk Muted, Crunch Electric and Lead Distortion. Bass guitars: Fingered, Picked, Slap, Fretless, Muted and Upright.",
      "Play them from the on-screen keys, your computer keys or a MIDI keyboard, and write melodies and chords in the piano roll. The piano roll's Chord menu places a whole chord with one tap.",
      "STRUM spreads the notes of a chord string by string; set it to Off to hit them together. TONE, SUSTAIN, PICK POSITION, BODY and DRIVE shape the sound, RELEASE sets how fast a string stops when you let go, and OCTAVE moves the keyboard up or down.",
      "Bass guitars sound one octave below the key you press, like a real bass. Change OCTAVE if you want them higher or lower.",
      "For more grit, add an amp or pedal to the channel from Amps & Pedals.",
    ],
    can: [
      "Eight guitars and six bass guitars, each with its own sound.",
      "Melodies and chords from keys, MIDI or the piano roll, with strumming.",
      "Amps, pedals and every other effect on the channel.",
    ],
    cant: [
      "These are modelled strings calculated by SYNCLAB, not recordings of real guitars, so they will not sound identical to a miked instrument.",
      "Slides, bends and hammer-ons between notes are not modelled.",
    ],
  },
  {
    id: "pianoroll",
    category: "Timeline & editing",
    title: "Piano roll and notes",
    tags: "piano roll notes chords major minor seventh quantize grid snap draw select erase velocity humanize",
    body: [
      "Draw, Select and Erase modes sit above the grid. Drag notes to move them, drag the edge to resize, and use the lane below for velocity.",
      "Choose a Chord type beside Draw, Select and Erase, then tap the grid at the chord's root note. Major, Minor, sevenths, suspended, diminished, augmented, sixths, ninths and power fifths place their notes together; each note stays individually editable. Single note returns to ordinary drawing. New chord notes use the current LEN and loop bounds, leave existing notes intact and do not duplicate notes at the same pitch and start. To hear every tone together, use a polyphonic synth sound rather than a mono bass sound.",
      "Quantize snaps notes to the grid; Humanize nudges them slightly off it again.",
      "Every editor shares one timebase, so a note at bar 3 beat 1 shows at bar 3 beat 1 everywhere.",
      "Move a group of notes: in Select mode drag a box over them (hold Shift or Ctrl/⌘ to add more), then drag any selected note and they all move together. The arrow keys nudge them one grid step left or right, or one note up or down.",
      "When you let go of the box, a menu opens next to your mouse with Copy, Cut, Paste at cursor, Duplicate after, earlier/later and octave up/down moves, Select all, Unselect and Delete. Right-click empty grid to open it any time.",
      "On phone and computer, the piano roll scrolls through the full keyboard: use the vertical scroll bar at the right to reach high treble or low bass notes, then draw both parts in the same grid. On a computer you can also scroll with the mouse wheel over the keys. Scrolling never transposes or moves your notes. The roll opens centred on your existing notes.",
      "Every phone piano roll follows the playhead automatically during playback and recording, and returns to the beginning when the part loops. When stopped, use the horizontal scroll bar above the grid: drag its coloured handle or tap its left and right arrows to reach earlier and later bars, without moving notes. The up and down arrows scroll to higher or lower notes, and the magnifier buttons zoom. Three bars fill the screen to start with; zoom out to see the whole part. NOTE TOOLS opens the grid size, note length, part length, quantize and the other note tools over the grid; CLOSE puts them away. VELOCITY swaps the note rows for the velocity, pitch bend and mod wheel lanes; NOTES brings the rows back.",
    ],
    can: [
      "Copy, cut, paste and duplicate groups of notes inside the piano roll.",
      "Place notes from the piano roll's own ruler without moving the song playhead.",
    ],
    cant: [
      "Notes are edited inside the loop markers when a loop is set — move the loop to reach other bars.",
    ],
  },
  {
    id: "automation",
    category: "Timeline & editing",
    title: "Automation",
    tags: "automation auto lanes write touch latch read volume pan send",
    body: [
      "Press AUTO on a track to show automation lanes for volume, pan, sends and device knobs.",
      "Draw points, or choose Write, Touch or Latch and move a fader while playing to record the move.",
    ],
    can: [
      "Automate faders, pan, sends, mutes and effect settings.",
      "Record mute/solo presses during a take and hear them played back.",
    ],
    cant: ["Live View performance effects are not recorded as automation and are not in exports."],
  },
  {
    id: "notes",
    category: "Timeline & editing",
    title: "Project notes",
    tags: "notes notepad lyrics save",
    body: [
      "Press NOTES at the top of any panel to write lyrics or reminders, then press Save on the note.",
    ],
    can: ["Keep written notes with your project."],
    cant: ["Notes are saved with the project, so they need a project save too."],
  },

  // ───────────── Synths & keys ─────────────
  {
    id: "synths",
    category: "Synths & keys",
    title: "The five synths",
    tags: "synth spec 4 acid bass poly modular granular presets preset browser categories sound type style favorites arpeggiator arp rhythm note pattern sequence chord piano grand rhodes wurlitzer electric piano xy tabs",
    body: [
      "Sync 4, Acid Bass (TD-3), Poly Synth, Modular Tech Synth and Granular Synth each have their own look and sound. Controls are grouped into tabs.",
      "Click the preset window to open the preset browser. The left side lists sound types (Bass, Lead, Pad, Strings, Choir…) with how many sounds each has, then Styles (genres like Detroit Techno or Rave) and My Presets. Click a type to see its sounds on the right, and click a sound to load and hear it. The browser stays open so you can try the next one; press Done or click outside to close it.",
      "Type in Find to search every preset by name or type. The ◀ ▶ arrows step through presets in the browser's order.",
      "Star your favorites: press the ★ beside the preset arrows, or the star on any row in the browser, and the sound appears under ★ Favorites. The same star sits beside the preset arrows on every effect, the Drum Machine kit and sound preset, Touch Synth and the Melody Generator's PATCH box, and each menu lists its starred presets first. On the timeline, open a synth or drum track's name menu and choose Favorite presets (or Favorite kits) to load one straight onto that track. Stars are kept on this device.",
      "Every preset sits in one sound type. Sync 4 and Poly Synth use Arpeggio, Bass, Brass, FX, Keyboard, Lead, Organ, Pad, Percussive, Sequence, Strings, Synth, Template and Woodwind, plus Bell, Pluck, Stab and Vocal. Acid Bass splits into Acid Bass, Clean Bass (no distortion), Vintage Bass and Vintage Lead, with Electro and Techno styles. Granular Synth sorts its 73 grain sounds into Bell, Choir, Drone, FX, Keyboard, Pad, Pluck, Rhythmic and Texture. Modular Tech patches are sorted by sound too.",
      "Classic synth styles: under Styles you'll find Moog Style, Korg Style, ARP Odyssey Style and Arturia Style on Sync 4, Poly Synth, Acid Bass and Modular Tech, plus Oberheim Style, Prophet Style and Juno Style on Sync 4 and Poly Synth. Each sound follows how that instrument is built (three oscillators into a driven low-pass, a high-pass into a screaming low-pass, sync and ring mod, heavy drive and band-pass). They are modelled with this app's own oscillators and filters, not recordings of those instruments, so they are in the same family but not identical. Granular Synth has none, because it plays grains of bell, choir and string sources rather than oscillators.",
      "Every preset sounds different: all built-in synth presets were measured against each other, and the ones that came out alike were given their own character (a different tone, layer, movement or space). Knobs always do something: turning a knob of a switched-off oscillator, LFO or Filter 2 switches that part on, PW on a square wave moves it to the pulse wave, and echo feedback brings the echo in. Mod envelope and macro knobs are only heard once they are routed in the Mod Matrix, and arpeggiator knobs once the arpeggiator is on. Songs you already saved keep the sounds they were saved with.",
      "Sync 4 Synth, Acid Bass and Poly Synth have named sections in their tabs: Mixer (oscillator, noise and piano levels), Wavefolder (FOLD and MIX, for bright metallic tones), Filters, Envelopes (Amplifier Envelope, Filter Envelope and Mod Envelope, each with ATTACK, DECAY, SUSTAIN and RELEASE sliders), Lowpass Gate (the tone closes as each note fades), Mod LFO, and Master / Control (Master volume and tune, Voice Variation, and Control for poly/mono, glide and velocity). Switching the Wavefolder or Lowpass Gate on or off is heard from the next note. On Modular Tech these are rack devices you add and cable yourself, including a Lowpass Gate device.",
      "LFO access: Sync 4 Synth, Acid Bass and Poly Synth have a Mod LFO section (a direct LFO screen on phone). Each of three LFOs has an on/off switch, waveform, rate, amount, pitch/filter/volume/pan destination and tempo sync. Granular Synth has Mod LFO beside Grain / Cloud / Tone, with three free-running LFOs at a rate in Hz; these affect grains and held notes, and are saved with the patch. Modular Tech has a visible + MOD LFO button: add the module, then cable its output to the destination jack you want to move. An unconnected module cannot change the sound.",
      "Favorite preset keys: tap an empty key or Add current to store the preset you're on, tap a filled key to load it, and use Edit to replace or clear keys.",
      "Pianos: the Piano sound type (and Keyboard on Poly Synth) has grand, bright, felt, upright, honky-tonk, tine electric (Rhodes-style), reed electric (Wurlitzer-style) and toy pianos. They come from the Piano engine on the Oscillators tab, which models struck strings or electric-piano tines and reeds: notes ring and fade like a real piano, and harder playing sounds brighter. You can switch it on in any Sync 4 or Poly Synth sound and mix it with the oscillators.",
      "Arpeggiator tab: besides direction, octaves, gate and swing you pick a RATE (1/4 to 1/64, with dotted and triplet speeds), a RHYTHM (where notes, accents, holds and rests fall) and a NOTE PATTERN (a riff laid over the keys you hold, so one key can play a whole line). Direction 'chord' plays all held keys together on each hit. Every arpeggio and sequence preset has its own speed, rhythm and riff.",
      "On a phone the synth has one bar: Back, PLAY, SOUND, FX, ARP and ROLL, the preset arrows, and a ⋯ button. PLAY shows eight knobs (cutoff, resonance, attack, release, detune, drive, reverb, volume), an X-Y pad for the filter, HOLD and the keyboard with octave buttons. SOUND holds every other section, FX the effects, ARP the arpeggiator and ROLL the notes. ⋯ picks the synth channel and model and has Bypass, Save preset, Initialize, favorites, pitch wheels, colours and MIDI learn. Granular and Modular Tech show their own controls on SOUND.",
    ],
    can: [
      "Play from a MIDI keyboard, the on-screen keys or your computer keys.",
      "Use the arpeggiator and X-Y pads; every move matches the knobs and saved presets.",
      "Hold a chord on an arp preset and it plays the chord one note at a time, in the song, in exports and when you play live.",
      "Play the modelled pianos softly for a mellow tone or hard for a bright, punchy one.",
      "Save your own presets.",
    ],
    cant: [
      "Favorite keys are saved on each device, so your phone and computer keep separate lists.",
      "Changing a sound affects the next notes you play, not a note that is already held.",
      "Brass, strings, woodwind and organ presets are synth imitations, not recorded instruments. The pianos are modelled (built from maths), not recorded samples, so they are close to a real piano but not identical, and the built-in synths have no sustain pedal yet.",
      "Since November 11, songs that already use an arp sound different: held chords are now arpeggiated note by note during playback (before, the whole chord repeated). Arp presets you loaded before then keep their old settings until you load the preset again.",
      "The first time you play a piano note in a new range it can take a moment longer while that range is prepared; the common range is prepared in the background when a piano sound is loaded.",
      "Presets in the same sound type (for example five brass sounds) are variations, so they can sound close to each other. The Template presets are plain starting sounds and are meant to sound basic.",
      "Since November 11 the synths' built-in warmth is much lighter so each preset keeps its own character. Synth parts sound a little quieter and less squashed than before; turn up DRIVE or DIST for grit.",
      "Clean Bass presets only stay clean until you turn up DRIVE or DIST yourself.",
      "Older genre-group presets are sorted into a sound type by their name, so a few may sit in a type you wouldn't pick; their genre is still listed under Style.",
    ],
  },
  {
    id: "touch-synth",
    category: "Synths & keys",
    title: "Touch Synth",
    tags: "touch synth kaossilator ikaossilator loop sets genre pad gate arp hold scale range parts create my sets",
    body: [
      "Touch Synth works like a pocket loop synth: slide on the pad to play — left to right is pitch (always in your key and scale), bottom to top is tone. It has five parts, A Drums, B Bass, C Poly, D Melody and E Stabs/Arp, each with its own sound.",
      "Mod LFO opens rate, amount, waveform and destination controls for the selected melodic part. The Drums part does not use synth LFOs. Changing parts or loading a sound uses that sound’s LFO settings; other parts keep their own sounds.",
      "Sounds are grouped LEAD, ACOUSTIC, BASS, CHORD, ARP / GATE and SE / FX (142 sounds), and the drums part picks from 26 drum kits. GATE ARP turns a held finger into a rhythm or arpeggio locked to the loop; HOLD keeps it playing after you lift your finger. RANGE sets how many octaves the pad covers, and there are 31 scales.",
      "LOOP SETS has 68 ready-made sets in 34 genres; each loads its own sounds, drum kit and key. Create writes a brand-new set in the chosen genre. Save to My Sets keeps your own sets, and Use BPM switches the song to the set's tempo.",
    ],
    can: [
      "Record loop, then play on the pad while it loops to add notes (the tone you played is replayed too).",
      "Mute any part, hold Hold to erase to wipe notes as the loop passes, and choose 1, 2 or 4 bars.",
      "Edit single notes in the grid underneath, then Send to timeline (muted parts are left out).",
      "Keep creating while it plays: entering notes, pressing buttons and turning knobs don't stop the loop. A new set or Create takes over on the next beat.",
    ],
    cant: [
      "My Sets are kept on this device and browser; the set you're working on is saved inside the song.",
      "Loading a set doesn't change the song tempo until you press Use BPM.",
      "On phone it lives under Synth, not Sounds.",
    ],
  },
  {
    id: "save-and-name",
    category: "Getting started",
    title: "Save and name your own sounds",
    tags: "save name my presets my patches own preset effect preset save patch synth preset drum preset kit sample folder category library keep tweak edit",
    body: [
      "Effects: every effect has a save button (disk icon) next to its PRESET window. Set the knobs how you like, press it, type a name and press Save. Your preset appears at the top of that effect's preset menu under My presets, for every channel, bus and the master. Open the save box while one of yours is loaded to delete it. Saved to your account, so it is on every phone and computer you sign in on.",
      "Synths: use Save preset in the synth (on a phone it is under the ⋯ button). Your presets appear in that synth's preset list and are saved with the song.",
      "Drum Machine: Save preset keeps every pad's sound settings under a name on this device; patterns aren't included.",
      "Melody Generator: Save patch keeps your pattern, chord/arp settings and sound under PATCH › My patches, in your account. Saved while signed out or offline, it stays on that device and joins your account the next time you are signed in.",
      'Pad Sampler and samples: select a pad that has a sound and press Save to library. Name it and pick a category folder — Drums, Bass, Vocals, Keys & Synths, Guitars, Loops, FX, Recordings, Music or Video — or type your own folder. A folder is suggested from the name ("kick" goes to Drums, "vox" to Vocals). Choose My account to have it on every device you sign in on, or This device only.',
      "MP3 and MP4 files you import are filed into those category folders in your account library automatically, by name; whole songs go to Music. Find everything under Files → My Library → Samples, grouped by folder.",
      "Your own folders: in My Library, type a name under Folders and press Create to make a folder, even an empty one. Use the folder button on a file to move it to another folder. The arrow on a folder exports it to your phone or computer as one ZIP; the trash deletes the folder and the files in it after you confirm. Import ZIP or files brings a ZIP back in as a folder with the same name, and Import folder picks a whole folder where the browser allows it (zip the folder first on phones that can't).",
    ],
    can: [
      "Name and keep your own effect presets, melody patches, synth presets and drum sound presets.",
      "File samples into category folders, or folders you name yourself.",
    ],
    cant: ["Drum sound presets and My chords stay on the device they were saved on."],
  },
  {
    id: "bass-generator",
    category: "Synths & keys",
    title: "Melody Generator",
    tags: "melody generator melodies detroit techno electro ghetto tech own chords build my chord custom piano leads plucks bass generator bassline player on-beat off-beat diamond variator minorness note range shuffle shift patterns patch send to chord presets shapes voicings triads sevenths ninths open shell spread",
    body: [
      "For funky Detroit electro basslines, choose Bass patterns, open the pattern list and pick one from Detroit Electro Funk (Motor Funk, Robot Boogie, Direct Drive and more). Each loads with a tech bass sound: Electro Tech Bass, Techno City Bass, Robot Funk Bass, Machine Sub Pluck or Cyber Glide Bass. The notes are yours to edit.",
      "The Melody Generator mixes two built-in phrase banks: ON-BEAT lines (green, notes on the 8th-note grid) and OFF-BEAT lines (blue, the 16ths in between). Drag the dot in the diamond, or the two PATTERN sliders, from sparse root notes up to busy melodic lines. Each lane has bank A or B, VELOCITY (all the way down turns it off), LENGTH, and a VARIATOR that swaps in other phrases during the cycle by AMOUNT.",
      "Choose Melodies for six melodic recipes (keys, lead, plucks, slow and sequences), or Bass patterns for the original bass recipes. Melody recipes start in octave 4; OCTAVE goes up to 6. Choose your sound in the synth, not in the recipe menu. Across the top: PATCH (pattern recipes), ROOT, OCTAVE, STEPS (16–64), RATE, SHUFFLE and SHIFT. NOTE RANGE stretches or shrinks the jumps away from the root, and MINORNESS 1–4 turns 7ths, then 3rds, 6ths and 2nds minor. There are 8 PATTERN slots, and Copy to pattern makes a variation in the next one.",
      "The line only fills as many bars as your song already has — the FILLS N BARS readout shows how many. The pattern length (STEPS) is separate and simply repeats inside that.",
      "Detroit melodies: the PATCH menu has three groups written in the Detroit idioms — Detroit Electro, Detroit Techno and Ghetto Tech (fast, 150–160 BPM). They are original two-bar phrases, not copies of records, and they load as editable notes, so drag any note in the display to make the line yours. Turning a generator control (on-beat/off-beat phrase, variators, range) replaces the written phrase with a generated one.",
      "Your own chords: with Chords or Arp on, pick 'Build my own chord…' in CHORD PRESET. Tap the keys to switch notes on or off (up to 8 notes over two octaves; the root always stays). Type a name and press Save chord: it appears under My chords in the same menu, on this device. Saving the same name again replaces it; Delete removes it. The menu also has chord shapes grouped by style: Techno & electro, House & garage, Gospel & R&B, Jazz & blues, Rock & metal, Hip-hop & trap, Reggae & Latin.",
      "Choose Single notes, Chords or Arp. CHORD PRESET offers 20 individual chord shapes grouped into Triads, Sevenths, Sixths & ninths, and Sus & fifths. Besides major, minor, seventh and ninth shapes, try Open major/minor, shell sevenths and Spread minor 9 for wider voicings. Choosing a shape selects Chords without changing your key, progression or pattern; switch to Arp to play that same shape one tone at a time. Custom chord returns to the ordinary CHORD TYPE menu. Both modes offer root/first/second inversions. Arp has rate, direction, rhythm, octaves and gate. Changes are heard while Run continues; nothing is kept until Add/Send. In SOURCE + CHORD NOTES or SOURCE + ARP NOTES, bright cyan shows the actual output while the dimmed green/blue source line stays editable. The waveform and piano-roll output contain the same full chords or arp.",
      "The NOTE DISPLAY shows the exact line. Tap or drag to draw notes, tap a note to remove it, drag the velocity bars, and use TIE → to slide into the next note. Back to generated returns to the generator's line.",
      "Run pattern and Add pattern to timeline are at the top of the generator as well as at the bottom, so you never have to scroll to hear or keep a pattern.",
      "Save your own patch: press Save patch (MY PATCH, next to PATCH), type a name and press Save. It keeps the pattern and your note edits, root, octave, steps, rate, shuffle, chord/arp settings, progression and the chosen sound. Saved patches appear at the top of the PATCH menu under My patches and are saved to your account, so they follow you to every device you sign in on. Saving the same name again replaces it; open Save patch while one is loaded to delete it.",
      "More styles: besides the Detroit groups, PATCH has original two-bar melodies for House, Hip-Hop & Trap, R&B & Soul, Funk, Synthwave, Trance, Latin & Afro, Lo-Fi & Jazz and Rock & Pop. They load as editable notes.",
      "Preset favorites: every PATCH recipe and saved patch has a clickable star beside its name in the menu, and the device's PATCH box keeps a star for the loaded patch. Stars also sit beside every BASS PRESETS sound and CHORD PRESET menu entry, and the synth browser stars each sound. Click a star without loading that preset or closing the menu; filled stars mark favorites. PATCH and CHORD PRESET list favorites at the top. Favorites stay on this device; saving a patch to your account is separate. Unsaved edits must be saved as a patch before they can be favorited.",
    ],
    can: [
      "Follow the chords in your song, or play over a progression you pick.",
      "Run the pattern on its own or preview it with your song; both keep looping until you press Stop. Preview with song temporarily enables your song's loop and restores the previous loop setting when you finish. The step light shows where it is. Changes swap in on time.",
      "Add the line to the timeline or send its notes to an existing synth track. You can then edit it in the piano roll.",
      "Knobs, sliders, patches and the synth choice are heard straight away while Run or Preview is playing — nothing stops and restarts.",
      "Change BPM while the song, a recording, Run pattern or a pad sequence is playing: the clock keeps running at the new tempo without restarting the pattern. Stop still ends playback; recording loop/punch boundaries keep their existing behavior.",
      "Press Run pattern, then open the SYNTH PRESETS window or use its arrows. The synth's own categorized browser stays open while you try sounds, and the generator keeps looping. Preset changes replace even a sustained preview chord at the current loop position rather than waiting for its next note. The waveform picture updates separately. Your sound choice is preview-only: no channel or notes are added until Add pattern to timeline or Send notes to track. Choose PLAYED BY to start with an existing channel's sound; that channel is unchanged until you send the notes. Bass presets stay separate.",
      "Randomize everything, or only one lane with its dice button.",
    ],
    cant: [
      "Moving any generator control (diamond, sliders, knobs, variator, steps, shift, range, minorness) replaces your hand edits. Root, rate and shuffle keep them.",
      "The 8 pattern slots last while the studio is open; they aren't saved in the project. Add a pattern to the timeline to keep it.",
      "Chord presets are fixed written voicings, not automatic chord-quality detection from audio. It does not generate drums.",
      "Existing synth channels keep their full preset and sound controls unchanged, including drive or resonance. Only new Sync 4 bass tracks use the cleaned-up bass voice.",
      "To stop it, press Stop run (or Stop in the transport when it's playing with your song). Closing the panel stops it too.",
    ],
  },
  {
    id: "live-keys",
    category: "Synths & keys",
    title: "Live Keys (virtual keyboard player)",
    tags: "live keys keyboardist piano jazz styles print chords",
    body: [
      "Choose one of 52 styles in seven groups (including Jazz), set the key and CHORDS, and press play. Preview it alone or with your song, then print it to the timeline.",
    ],
    can: [
      "Play along with your song, change style while it plays, and print an editable part.",
      "Print while the song plays or records: the printed part takes over on the next beat with no gap. If the part you print doesn't cover where the song is, the player keeps playing until you stop it.",
      "Press Play with song while previewing alone and the player locks onto the song's beat.",
      "Keep playing while you switch panels.",
    ],
    cant: [
      "Preview pauses your song (and is blocked while recording). If your song also has a Live Drummer, the drummer previews with the keys, in time; Stop on either one stops both.",
      "It plays the chords you set; it doesn't listen to your audio to work out the chords.",
      "Parts printed before an update keep their older sound — print again to hear the new one.",
    ],
  },
  {
    id: "vocoder",
    category: "Synths & keys",
    title: "Vocoder, voice synth and Convert Voice",
    tags: "vocoder robot carrier modulator formant voice convert pitch deeper chipmunk male female",
    body: [
      "Vocoder: choose a carrier (usually a synth) and a modulator (your voice); the synth takes the shape of your voice.",
      "For a clean robot voice pick one of the Clean presets (Clean Robot, Detroit Robot, Cyber Announcer…): one steady tone with no detune. The Noise gate knob keeps the robot silent until you speak, so room noise and hiss between words are not turned into sound — raise it if you still hear noise, lower it if quiet words get cut off.",
      "Convert Voice: record or import a vocal, pick a preset such as Deeper, Chipmunk, Robot or Male → Female, preview it and add it to a track.",
    ],
    can: [
      "Change pitch and character of a voice on your device.",
      "Use your own recordings or clips already in the project.",
    ],
    cant: [
      "Convert Voice changes pitch and tone; it can't make you sound like a specific real singer.",
    ],
  },

  // ───────────── Drums & beats ─────────────
  {
    id: "drum-machine",
    category: "Drums & beats",
    title: "Drum Machine",
    tags: "drum machine drum roll pads banks patterns chain kit note repeat swing rock metal punk world tabla taiko djembe samba darbuka gamelan bodhran gong countries",
    body: [
      "Drum roll: tap a step to cycle ghost → normal → accent, drag to paint, right-click to clear. Tap a drum's name for its tools.",
      "Banks A–H and patterns 1–8 hold different beats; Chain plays patterns in the order you add them.",
      "Play pads: tap pads to play and record. Note Repeat rolls a held pad at the chosen rate.",
      "On a phone the Drum Machine has one bar: Back, then STEPS, PADS, SOUND and KIT. STEPS shows five drums at a time with the pattern numbers beside the tabs; PADS shows ten large pads in two rows with Tap REC on the bar (the PLAY button at the top starts the beat). Scroll down on PADS for the selected pad's Solo, Mute, MIDI Learn and Delete, banks and Note Repeat.",
      "Phone STEPS, top-left corner: the two arrows move one screen of steps earlier or later, and the button beside them changes the step size: ½ BAR (largest boxes), 1 BAR, or ALL to see the whole beat at once. A beat shorter than your song repeats across it; when you reach its end the right arrow turns into a plus that writes those repeats out, so a 1-bar beat in a 4-bar song becomes 4 bars you can change one by one. It sounds the same until you change a bar, and Undo puts it back.",
      "Sound and Kit: shape each drum and load kits.",
      "Phone SOUND: choose Kick, Snare, Hi-hat or any other instrument from the labelled buttons at the top. The same Pitch, Filter, Amp, Sample, Shape and Choke controls as desktop edit only that instrument. Scroll to reach every control. From PADS, Instrument controls opens SOUND for the selected pad; from STEPS, select the drum then open SOUND.",
      "Kits: the Kit menu is grouped into Classic Machines, Live Kits, Genre Kits, Rock Kits and World Drums. Rock Kits: Classic Rock, Arena Rock (gated 80s snare), Metal, Punk Garage, Grunge and Indie Dry. World Drums: India (tabla, dholak, dhol), Japan (taiko), West Africa (djembe, dunduns), Brazil (samba), Middle East (darbuka, riq), China (opera gongs and drums), Indonesia (gamelan) and Ireland (bodhrán); their pads are named after the instrument each one plays. Newer kits also include Detroit Electro, Miami Bass, Synthwave, Drum & Bass, Amapiano (log drum), Reggaeton, Gospel Chops, Funk Tight, Disco and Reggae One Drop. Loading a kit keeps your pattern. All kit sounds are modelled in the app, not recordings of the real instruments.",
      "Pad sound knobs on built-in drum sounds: Hold and a long Release make the drum ring longer, a short Release cuts its tail, Punch lifts the first hit of the sound, and Start and End trim it. Turning Cutoff, Res or the filter Env while the pad filter is Off switches the low-pass filter on, and Width brings in the noise layer it spreads.",
      "The drum roll's bars match the block on the timeline. Steps keep the same size however many bars you add; scroll sideways to reach later bars (the drum names stay in place).",
      "Clear all removes every hit in the pattern, even outside the loop markers; a drum's own clear wipes that whole row. Undo brings them back.",
    ],
    can: [
      "Edit one hit or all hits of a drum at once (velocity, pitch, decay, chance, flam, roll, glitch).",
      "Copy banks/patterns, chain patterns and change swing.",
      "Play pads from a MIDI drum controller.",
    ],
    cant: [
      "Snap for new steps is for this session only and never moves hits that are already there.",
      "The built-in drum sounds are louder than before, so older songs may play their drums louder — pull the drum faders down if needed. Your own samples are unchanged.",
    ],
  },
  {
    id: "flam-roll-mutate",
    category: "Drums & beats",
    title: "Flam, Roll and Mutate",
    tags: "flam roll mutate drum fill double stroke retrig variation",
    body: [
      "Pick a drum in the drum roll, then use FLAM, ROLL or MUTATE in its tools row (or at the bottom of the Sound page).",
      "Flam adds a quick double hit to every hit of that drum; press again to turn it off. Roll plays each hit ×2, ×3, ×4 then off. Mutate adds, moves or removes a few hits.",
    ],
    can: [
      "Hear the change straight away; what you hear is what exports.",
      "Undo a Mutate; the MUTATE knob sets how much changes.",
    ],
    cant: [
      "They work on hits that exist — put some hits on the drum first.",
      "Mutate always keeps the hits on the beat and stays inside the loop markers.",
    ],
  },
  {
    id: "live-drummer",
    category: "Drums & beats",
    title: "Live Drummer",
    tags: "live drummer genres rock jazz latin hip-hop electronic band kit print",
    body: [
      "Pick a genre — World & Latin, Band, Hip-hop & R&B, Electronic, Rock or Jazz — and a style. The drum set changes with the genre and each piece lights up as it plays.",
      "Preview it alone or with your song, then print it to the timeline as an editable drum part.",
    ],
    can: [
      "Audition single drum pieces by tapping them.",
      "Print while the song plays or records: the printed part takes over on the next beat with no gap. If the part you print doesn't cover where the song is, the drummer keeps playing until you stop it.",
      "Press Play with song while previewing alone and the drummer locks onto the song's beat.",
      "Keep playing while you switch panels.",
    ],
    cant: [
      "Preview pauses your song (and is blocked while recording). If your song also has Live Keys, the keys preview with the drummer, in time; Stop on either one stops both.",
      "It follows your song's tempo; it doesn't listen to your audio to follow a live player.",
    ],
  },
  {
    id: "hum-to-beat",
    category: "Drums & beats",
    title: "Hum to Beat",
    tags: "hum beatbox melody voice to notes",
    body: [
      "Beatbox and SYNCLAB turns deep “boom” sounds into kicks, “pff/ka” into snares and “ts” into hi-hats. Or hum a melody to get notes.",
      "Check the waveform and notes, preview, then add them to the timeline.",
    ],
    can: ["Turn your voice into drum hits or synth notes."],
    cant: ["Hum one note at a time with short gaps — chords and fast runs are not recognised."],
  },

  // ───────────── Samplers & video ─────────────
  {
    id: "sample-sources",
    category: "Samplers & video",
    title: "Recording into the samplers (mic, computer audio, SYNCLAB)",
    tags: "system audio computer audio record sampler koala screen share loopback synclab mix",
    body: [
      "On a phone the Pad Sampler opens on Easy pads: all 16 pads of a bank on one screen. Pick Microphone or SYNCLAB sound at the top, hold an empty pad while the sound plays and let go to keep it. Tap a filled pad to play it. A tap that is too short is not recorded.",
      "Each recorded pad is named after where its sound came from: MIC (microphone), SYNCLAB (what SYNCLAB was playing), COMPUTER (other apps on a computer) or PLAYER (turntable or CD player).",
      "Under the pads: Record over, Chop & edit, Delete and Load file (a song, sound or screen recording saved on the phone). To sample YouTube or another app on a phone, screen-record it with the phone's own screen recorder, then press Load file and pick that video: its sound lands on the pad. Holding a pad with Microphone can't hear another app, because the phone pauses that app while SYNCLAB records; a silent take is not kept and SYNCLAB tells you. All controls opens the whole hardware unit; Easy pads brings the simple view back.",
      "In the Pad Sampler (SAMPLE button), pick the source: Microphone, Computer audio, or SYNCLAB mix (what SYNCLAB is playing). Then record.",
      "Computer audio asks you to share a tab or screen — tick “Share audio”.",
    ],
    can: [
      "Record your mic, the sound of your computer (Chrome or Edge on a computer), or SYNCLAB's own mix on any device.",
      "Import MP4/MOV screen recordings and use their sound.",
    ],
    cant: [
      "Phones can't record other apps' sound from a browser. Screen-record on the phone, then import the video.",
      "Safari and Firefox on a computer can't share system audio.",
    ],
  },
  {
    id: "six-fx",
    category: "Mixing & effects",
    title: "Six FX: six effects in one unit",
    tags: "six fx multi effect hex chain slots amount echo reverb filter pump gate chop bit crush tape octave widen pad sampler",
    body: [
      "Six FX is one effect unit with six slots in a row. Each slot has a menu to pick an effect and one Amount knob; the sound runs through slot 1, then 2, and so on. Add it like any effect: Add effect on a channel (the Pad Sampler's channel included), or FX Rack.",
      "Thirty effects: filters (Low Pass, High Pass, Telephone, Auto Wah), modulation (Chorus, Flanger, Phaser, Tremolo, Auto Pan, Vibrato), distortion (Overdrive, Fuzz, Bit Crush, Tape, Lo-Fi Radio), reverbs (Room, Plate, Hall), echoes (Echo 1/4, Echo 1/8 Dotted, Ping Pong, Slapback, Dub Echo), pitch (Octave Down, Octave Up, Fifth Up, Thicken), rhythm (Pump, Gate Chop) and Widen.",
      "Echoes, Pump, Gate Chop, Tremolo, Auto Wah and Auto Pan follow the song's tempo. Mix blends the whole chain with the untouched sound, and the preset menu has fourteen ready-made chains.",
    ],
    can: ["Chain up to six effects on one channel and turn each up or down with one knob."],
    cant: [
      "Changing which effect a slot holds restarts the unit for a moment, so echo and reverb tails are cut; turning Amount never does.",
      "It does not split a sound into vocals, drums and bass to treat them separately.",
    ],
  },
  {
    id: "chopper",
    category: "Samplers & video",
    title: "Pad Sampler: the hardware unit, sampling and chopping",
    tags: "turntable vinyl record player cd player line in live sampling audio interface chop slice transient pads bars divisions mpc pad sampler shift note repeat 16 levels full level tap tempo bank mute loop reverse sequence trim tune filter sound library",
    body: [
      "The Pad Sampler is one hardware-style unit: a screen, three knobs (K1–K3), 16 pads in four rows numbered from the bottom-left like an MPC, and buttons on both sides. Four banks (A–D) give 64 pads. The typing keys 1234 / QWER / ASDF / ZXCV match the four rows from top to bottom.",
      "Load a sound: hold an empty pad to record into it, drop an audio file on a pad, or press SAMPLE for Starter samples, the Sound library, the record source (microphone, Turntable / CD, computer sound, SYNCLAB's own mix) and Save pads.",
      "Sample a real turntable or CD player live: press SAMPLE and choose Turntable / CD under RECORD FROM. Plug the player into your audio interface's line input (a turntable needs a phono preamp or a DJ mixer first; a CD player plugs straight in), pick that input, and press Connect player. The level bar moves with the music; Listen lets you hear the player through SYNCLAB while you cue it. Then hold an empty pad (or press REC) while the part you want plays and let go to keep it. The sound is taken in stereo with the browser's voice clean-up switched off, so it isn't thinned or pumped. It works on a computer, tablet or phone that has an audio interface connected.",
      "Screen and knobs: tap Trim, Tune or Filter on the screen (or press KNOB PAGE). K1–K3 then set Start / End / Level, Tune / Fine / Pan, or Cutoff / Resonance / Envelope for the selected pad. The fader sets the pad's level and MAIN VOLUME sets the whole unit.",
      "Mode buttons: SAMPLE (record and load), SEQ (16-step pattern), PAD FX (envelope, filter, mute groups and playback), CHOP (chop, trim and time stretch the pad, then send chops to other pads). The same pages are also tabs under the unit.",
      "Finding samples (CHOP): Find samples puts cuts on the hardest hits in the sound, Random gives a different set every press, and Chop on beats cuts once per beat of the sample's own tempo. Tap a chop to hear it, tick the ones you want and add them to pads.",
      "Add selected chops defaults to Auto · A first: it fills available pads in A, then B, C and D, and shows the destination bank. A source pad with chop markers may become the first chop after you confirm Replace sounds; the original audio file is unchanged. Other loaded sounds are skipped in Auto. Choose a specific Starting pad to replace sounds there, with confirmation. Existing B-bank samples are not moved automatically.",
      "Key & tempo (CHOP): Read key & tempo shows the sample's musical key and BPM, read from the audio — an estimate, so trust your ears. Match song tempo stretches the sample to the song's BPM without changing its pitch. Key shift · keep speed moves the sample up or down by semitones without making it faster or slower.",
      "Pad play buttons: MUTE, LOOP and 16 LEVELS (the selected sound across all pads at different pitches) act on the selected pad. With LOOP on, press the pad once and its sound keeps going round; press the pad again (or STOP) to end it. NOTE REPEAT repeats a held pad in time. TAP TEMPO sets the song tempo from your taps. − and + step through the pads; PAD BANK steps through banks.",
      "SHIFT: press SHIFT, then a button, for the function printed under it — COPY, TRIPLET, NOTE ON (Gate / One-shot), UNMUTE ALL, REVERSE, CHORDS, SAVE, METRO, UNDO, REDO and HOLD MODE. SHIFT then pad 1 is Full Level, pad 2 shows the keyboard, pad 3 loads the starter kit and pad 4 normalizes the selected pad.",
      "Record a pattern: press PLAY, press SEQ RECORD and tap pads; STOP ends the pattern and silences every pad. Recording on the main transport puts your pad hits on the Pad Sampler's timeline channel.",
      "Chop by transient, beat, bar or equal parts, or place slices by hand. Pick 4, 8, 16 or 32 slices; each lands on its own pad.",
    ],
    can: [
      "Rearrange, reverse, pitch, stretch and fade each pad.",
      "Use gate and mute groups so pads cut each other off.",
      "Undo and redo pad edits with SHIFT and − / +.",
    ],
    cant: [
      "It is an MPC-style layout, not a copy of any one Akai model: there is no song mode, resampling, per-pad effects rack, time-correct menu or project browser on the unit. Arrange and add effects on the timeline and mixer.",
      "Pads do not sense how hard you click or tap; a MIDI pad controller sends real velocity (Full Level overrides it).",
      "The separate Sampler and Sample Chopper were removed; the Pad Sampler does their job.",
    ],
  },
  {
    id: "video-sampler",
    category: "Samplers & video",
    title: "Video Sampler",
    tags: "video sampler mp4 mov cuts youtube dvd player vcr camcorder capture adapter hdmi record live",
    body: [
      "Load a video file, cut it on the grid and play the cuts from pads or MIDI.",
      "Sample a DVD player live: under Record video from choose DVD player, connect the player to your computer, tablet or phone through a USB video capture adapter (HDMI, or the yellow/red/white plugs), pick its picture and sound inputs, press Record from DVD player, play the disc and press Stop recording. You see and hear the disc while it records, and its sound is taken in stereo with no voice clean-up. It works the same for a VCR or camcorder.",
    ],
    can: [
      "Record live from a DVD player, VCR or camcorder through a USB video capture adapter.",
      "Cut and play video with its sound; save kits with their MIDI notes.",
      "Open saved videos from your media library.",
    ],
    cant: [
      "It can't download from YouTube or other sites — that breaks their rules. Use your own video files.",
      "The video picture isn't exported with your song, only the sound.",
      "Which video files play depends on your browser.",
      "It can't read a disc directly, and copy-protected discs can arrive as a black picture over HDMI. Only sample what you have the right to use.",
    ],
  },
  {
    id: "mpc-pad-tools",
    category: "Samplers & video",
    title: "MPC-style pad tools: note repeat, swing and pad edit",
    tags: "mpc note repeat swing pad edit tune fine pan envelope filter velocity mono poly mute group choke one shot note on chop video",
    body: [
      "NOTE REPEAT (Sampler, Pad Sampler and Video Sampler): turn it on, pick a rate from 1/4 to 1/32T and set SWING (50% is straight, up to 75%). Hold a pad and it keeps hitting in time with the song tempo; let go to stop.",
      "Pad Sampler and Video Sampler: tap a pad or chop, then use its edit panel — TUNE and FINE, LEVEL, PAN, VEL→LVL, the amp envelope (attack, decay, sustain, release, fades), a filter with its own envelope and VEL→FLT, a pitch envelope, One-shot or Note on, Mono or Poly, Mute group, Loop, Reverse and Mute pad.",
      "Pad Sampler patterns have their own SWING knob, and each pad can follow the song tempo (Warp, repitch).",
      "Sampler: every chop has its own TUNE, FINE, LEVEL, PAN, Reverse and Mute on top of the sample. The sample itself also has FINE, PAN, VEL→LVL, filter envelope, VEL→FLT and pitch envelope knobs.",
    ],
    can: [
      "Hold several pads at once with Note Repeat on — each repeats on its own.",
      "Video Sampler chops now play through their own VIDEO SAMPLER mixer channel, so faders, sends and effects work on them.",
      "Copy one video chop's sound to all chops, or reset a chop.",
      "One-shot pads keep ringing after you let go; Note on (Gate) pads stop when you let go.",
      "Sampler, Pad Sampler and Video Sampler: sounds you load from now on start in Gate, so the sound stops as soon as you let go of the key, pad, typing key or MIDI note (it fades out over the sound's release). Pick One-shot on a sound to let it play to the end. Sounds in songs and video kits saved earlier keep the mode they had.",
    ],
    cant: [
      "Note Repeat starts from the moment you press the pad; it doesn't wait for the song's beat grid.",
      "Video picture plays forward even when a chop's sound is reversed, and envelopes shape only the sound.",
      "Video Sampler hits aren't recorded onto the timeline; use Add to timeline for that.",
      "There are no velocity layers (several samples on one pad) yet.",
    ],
  },
  {
    id: "multi-pitch",
    category: "Samplers & video",
    title: "Multi pitch: one sound on every pad, as notes or chords",
    tags: "multi pitch 16 levels chromatic chord pads sampler video tune scale key mpc",
    body: [
      "In the Pad Sampler (16 LEVELS button, or the Pads page) or Video Sampler, press SPREAD or CHORD next to MULTI PITCH. Pick the sound under SOUND: a pad, a chop, or the whole sample.",
      "SPREAD: all 16 pads play that one sound, each a step higher. CHORD: each pad plays a chord built on that sound. ORIGINAL PITCH ON picks the pad that plays it untouched; pads before it go lower.",
      "SCALE keeps the pads in key (Major, Minor, pentatonic or every note). In CHORD mode, “In key” makes scale chords such as C, Dm, Em, F, G, Am; you can also pick major, minor, 7th, sus, power or octave chords.",
      "Press OFF to get your normal pads back — nothing on them is changed.",
    ],
    can: [
      "Play the pads with the mouse, a finger, the computer keys or learned MIDI pads; the on-screen keyboard plays the sound as notes or chords too.",
    ],
    cant: [
      "Higher pads play faster and shorter, lower pads slower and longer, the way a hardware sampler repitches.",
      "In the Pad Sampler and Video Sampler, multi pitch stays on while the app is open but isn't saved with the project.",
      "In the Video Sampler the picture follows the first note of a chord.",
    ],
  },

  // ───────────── Mixing & effects ─────────────
  {
    id: "mixer",
    category: "Mixing & effects",
    title: "Mixer, buses, VCAs and returns",
    tags: "mixer bus send return fader pan mute solo eq routing vca aux gain meters dock studio pro f3 full view effect bus vocal chain template drum bus group",
    body: [
      "Each channel has a GAIN knob (−24 to +24 dB, before the fader — turn it up and the sound gets louder), EQ, sends, pan, mute, solo and a fader. The master has its own GAIN too. Buses group channels, VCAs move several faders at once, and returns hold shared effects.",
      "On a computer the mixer opens docked under the timeline, like Studio Pro. Drag the bar between them to give the mixer or the timeline more room (double-click the bar to reset it). Press F3 to show or hide the mixer. Click a name in the Channels list at the left to open that channel's drum machine, synth or sampler.",
      "Full view (at the right end of the mixer's top bar) gives the mixer the whole screen with every row; Dock under timeline in its header puts it back. Your choice and the docked height are remembered on that computer.",
      "On a computer, the up arrow in the Devices bar lets you choose what shows under the timeline: Effects & scope for the selected instrument, or Mixer.",
      "Every channel, bus, aux return, VCA and the master has its own scope; press its corner button to make it big.",
      "On phone, swipe sideways through channels and use ⋯ for each channel's menu.",
      "Channel, insert and timeline Effects & scope Add effect lists always put Recently used above the regular categories. Your last six added or opened effects appear newest first on that device, followed by effects already in that channel's chain; choosing one uses the same action as the regular list. Phone mixer menus use gray surfaces with white text unless you choose your own menu colours.",
      "EFFECT BUSES: press + Effect bus at the top of the mixer. Pick a template — Vocal Chain, Rap Vocal, Backing Vocals, Drum Bus, Bass Bus, Instrument Glue, Guitar Bus, Synth Space, FX Wash, Lo-Fi Bus or Empty Bus — name it, choose its colour and tick the channels that should play through it. Every ticked channel then goes through that one chain of effects and that one fader before the master.",
      "Change which effects a template uses before you add the bus: + Add effect, the arrows to change the order and ✕ to remove one. Save changes to keep them in that template, or Save as new template… to make your own. Reset to original brings back a factory template.",
      "On any bus strip, the template button loads a different template (it replaces the effects on that bus), saves the bus's current effects and knob settings as a new template, and on your own buses lets you rename or delete the bus. The channels button picks which channels play through the bus. On the docked mixer these two buttons sit just above the bus fader. You can also send a channel to a bus from its output menu or the timeline track menu.",
      "VCA GROUPS: assign channels to VCA A–D with the VCA strip's button. Moving the VCA fader moves every assigned channel's own fader by the same number of dB, so you see them follow. The VCA PAN knob moves their pan, and the VCA HIGH / MID / LOW knobs move their channel EQ (a channel without EQ gets one). On the docked mixer the VCA EQ opens from its EQ button. VCA MUTE silences the whole group.",
    ],
    can: [
      "Route tracks to buses and sends; learn mixer controls to a MIDI controller.",
      "Read true levels on the meters; the red zone means clipping and the clip light stays lit.",
      "Mute and unmute instantly while the song plays.",
    ],
    cant: [
      "A VCA fader can't push a channel past its own fader top (+6 dB) or below silent; the channel stops there, and its balance comes back when you move the VCA the other way.",
      "Bus templates you make are kept on the device you made them on. The buses themselves and their effects are saved with the project when you save.",
      "One sound alone reads the same on its channel and the master; several channels add up, so the master can clip before any single channel does.",
      "The docked mixer shows the main rows (gain, inserts, sends, pan, fader, mute/solo). Channel EQ and output routing are only in Full view; every strip keeps its scope.",
      "On a short screen the docked channels scroll up and down if they don't fit; drag the bar up for taller faders.",
    ],
  },
  {
    id: "studio-effects",
    category: "Mixing & effects",
    title: "Studio effects pack (Auto Filter to Open Air)",
    tags: "auto filter analog delay channel strip chorus de-esser deesser expander flanger multiband dynamics mustang native amp phaser splitter vocal tune autotune voice fx vu meter tuner tone generator open air reverb",
    body: [
      "Add any of these from an effect menu (FX Rack, mixer insert, timeline track menu or Browser): Auto Filter, Analog Delay, Channel Strip, Chorus, De-Esser, Expander, Flanger, Multiband Dynamics, Mustang Native, Phaser, Splitter, Vocal Tune, Voice FX, VU Meter, Tuner, Tone Generator and Open Air.",
      "Each device has its own colour and finish, its own picture of what it is doing, and 15 presets in its preset menu. Mode knobs show names (filter type, amp model, room, key and scale) instead of numbers.",
      "Channel Strip, De-Esser, Expander and Multiband Dynamics show live gain-reduction bars. VU Meter shows two real needle meters; Tuner shows the note and how many cents sharp or flat you are.",
      "Mustang Native also appears in the Amp Room with its eight amp models and four cabinets. Splitter splits by frequency, left/right or mid/side, with a level and pan for each part.",
      "Tone Generator makes a real test signal (sine, triangle, saw, square, white or pink noise) at an exact dBFS level — handy for checking the Tuner, VU Meter or your speakers.",
    ],
    can: [
      "Turn every knob while the song plays without the sound cutting out.",
      "Hear the same effect in song exports as you hear live (Vocal Tune included).",
      "Bypass, reorder, automate and MIDI-learn the knobs like every other effect.",
    ],
    cant: [
      "These are SYNCLAB's own effects, not copies of other companies' plugins; Mustang Native's amp models are our own models of classic amp styles, not recordings of real amps.",
      "Open Air uses built-in rooms calculated by SYNCLAB, not recorded impulse responses, and you can't load your own impulse files yet.",
      "The Tuner reads one note at a time; chords will not show a reliable note.",
    ],
  },
  {
    id: "vocal-tune",
    category: "Mixing & effects",
    title: "Vocal Tune pitch correction",
    tags: "vocal tune autotune auto-tune pitch correction key scale retune speed humanize hard tune",
    body: [
      "Put Vocal Tune on a vocal (or any single-note) track. Set Key and Scale to your song, then sing or play the recording.",
      "Retune Speed sets how fast notes are pulled in: 0 ms gives the hard, robotic effect; 50–150 ms sounds natural. Humanize relaxes the correction on long held notes; Amount sets how far notes are pulled.",
      "The display shows the note you sang, the note it was tuned to, and how much correction is being applied.",
      "Transpose shifts the whole voice up or down in semitones. Reference moves the tuning centre (for example −32 cents for A = 432 Hz).",
    ],
    can: [
      "Correct live input while you monitor, recorded vocals during playback, and song exports.",
      "Choose Chromatic, Major, Minor, Pentatonic, Blues or Harmonic Minor scales in any key.",
    ],
    cant: [
      "It corrects one voice at a time; harmonies or chords on the same track confuse the pitch detection.",
      "There is no note-by-note graphical editing — it corrects automatically to the chosen scale.",
      "Correction adds a few milliseconds of delay, and big shifts (several semitones) sound more processed.",
      "Your browser must support audio worklets (all current Chrome, Edge, Safari and Firefox do); otherwise the voice passes through uncorrected.",
    ],
  },
  {
    id: "effects",
    category: "Mixing & effects",
    title: "Effects and the FX Rack",
    tags: "effects fx rack plugin presets bypass reverb delay compressor eq distortion chorus maximizer imager drag",
    body: [
      "Add effects from the FX Rack, the mixer or a track menu, or drag one onto a track in the timeline. Effects are sorted by category.",
      "Each effect has its own presets (15 each for the hardware-style units) and a BYPASS button.",
      "Effects that work alike each have their own character: Stereo Delay bounces echoes left and right, Tape Echo has up to three tape heads, wow & flutter and tape saturation, Mod Engine swirls between the speakers, Stereo Imager's Stereoize widens even mono sounds, Analog Filter has an analog drive, and Harmonic Body rings for as long as its Decay knob says.",
    ],
    can: [
      "Stack effects on any track, bus or the master, with live scopes and meters. Press a scope's corner button to open it big — see “Expanding a scope”.",
      "Bypass any instrument or effect without losing its settings.",
      "Turn knobs while the song plays or records. The sound changes smoothly, and reverb tails keep ringing when you change Decay.",
    ],
    cant: [
      "Flipping a switch that changes how an effect is built — a mode, type or cabinet selector, phaser stages, or any Vocoder control — rebuilds that effect with a very short crossfade.",
      "A very slow phone or computer can still fall behind if it's busy for longer than about a third of a second.",
      "These are SYNCLAB's own effects. Your own VST/AU plugins can't run in the browser — see “Desktop app and plugins”.",
      "Channel EQ, Pro-EQ 8, Utility Gain and Stereo Width start flat, so they change nothing until you turn a knob or pick a preset. Stereo Width can't widen a mono sound — use Stereo Imager's Stereoize for that.",
    ],
  },
  {
    id: "scope-window",
    category: "Mixing & effects",
    title: "Expanding a scope (Spectrum Analyzer)",
    tags: "scope spectrum analyzer analyser oscilloscope expand big window frequency follow selection peak hold",
    body: [
      "Every scope has a small expand button in its corner — on effects, every mixer channel, bus, aux return, VCA and the master (desktop and phone, docked or full mixer), the transport bar, the Pro EQ and the Modular Tech modules. A VCA's scope shows the combined sound of the channels assigned to it. Press it to open the big Spectrum Analyzer window on the same signal.",
      "The window shows frequencies from 20 Hz to 20 kHz and real levels from 0 dB down to −96 dB. Switch between Spectrum and Scope (the waveform) at the top. Pick any channel, bus, effect or the Master Section from the menu at the bottom, or tick Follow Selection to watch whichever channel you select.",
      "On a computer, drag the title bar to move it and the bottom-right corner to resize it. On a phone it fills the screen. Press × or Esc to close.",
    ],
    can: [
      "See the full frequency picture of any channel, bus, effect or the master while the song plays or records, without changing the sound.",
      "Turn Analyzer off, keep a Peak hold line, and point at the graph to read the frequency and level under your finger or mouse.",
    ],
    cant: [
      "The Scope view zooms quiet signals so you can see their shape; the dB numbers always show the true level.",
      "A bypassed effect has no output of its own to show — pick the channel instead.",
      "Modular Tech module taps only show the waveform, not the spectrum. The sampler's recording waveform is not part of this window.",
      "Only one big window opens at a time.",
    ],
  },
  {
    id: "amps",
    category: "Mixing & effects",
    title: "Amps & Pedals",
    tags: "guitar bass amp pedals stompbox amp room",
    body: [
      "Open Amps & Pedals to put guitar or bass amps and stomp pedals on a track. Step on a pedal's footswitch to bypass it.",
    ],
    can: ["Play guitar or bass through your interface with amp and pedal sounds."],
    cant: [
      "Expect a short delay when playing live through a browser; the desktop app does not remove it yet.",
    ],
  },
  {
    id: "mastering",
    category: "Mixing & effects",
    title: "Mastering",
    tags: "import own song outside file upload master mastering loudness lufs limiter club streaming multiband imager exciter maximizer car walkman theater sound check",
    body: [
      "To master a song, open its project, go to Mastering and press Bounce & master. SYNCLAB plays your whole mix into the mastering chain.",
      "To master a song you made somewhere else, press Import a song in Mastering and pick the finished file from your computer or phone (WAV, MP3, M4A, FLAC, AIFF or the sound of an MP4, up to 12 minutes). It is opened on your device, mastered the same way, and saved under its own name. If you picked the wrong song, Remove song is available even while it opens or processes; it goes back to your SYNCLAB song and never deletes or changes the original file. Mixing channels can't be changed on an imported song — only the finished mix is shaped.",
      "Mastering measures loudness and peaks, then applies EQ, width, glue, drive and limiting. Presets cover streaming, club and vocal-forward targets.",
      "Mastering devices add a 4-band Master EQ, 3-band Multiband dynamics (replaces Glue while on), a Stereo Imager with width per band, an Exciter for top-end harmonics and Maximizer timing with a gain-reduction readout. Switch each device On, then turn its knobs; the master re-renders when you let go.",
      "Sound Check plays the original or mastered song as it would sound on studio monitors, a car stereo, club PA, Walkman, home stereo, movie theater, phone, earbuds, laptop, TV, FM radio or Bluetooth speaker. Each place shows a picture of the device in its setting, and waves leave its speakers in step with the level while it plays. Switch places while it plays, loop it, tap the bar to jump, and turn background noise on or off.",
      "When the master is ready, the Mastered file row saves it as WAV or MP3 (a copy is also kept in your account library). On phones and tablets a Share button appears there so you can send the MP3 straight from the app; on computers, save the file and share it from your device.",
    ],
    can: [
      "Master your song and export the mastered file.",
      "Share the master straight from the panel on phones and tablets.",
      "Check how the master holds up on other systems before you release it.",
    ],
    cant: [
      "Mastering is part of the Premium plan ($19.95/month or $239.40/year) and its 14-day trial. Pro and Free Access don't include it.",
      "Sound Check places are modelled from typical speakers and rooms, not measured from a real car or club, and they are never saved into your file.",
    ],
  },
  {
    id: "studio-view",
    category: "Mixing & effects",
    title: "Studio View",
    tags: "studio view room instruments stands monitors synth stand three tier keyboard stand",
    body: [
      "Studio View shows your project's instruments, mixer and effects racks in a room. Tap one to open it.",
      "Synths sit on a three-tier synth stand. The room always has one stand, empty until you add a synth. Your first synth goes on the lowest tier, the next ones above it, and a 4th synth starts a new stand from the bottom again. Drum machines and samplers keep their own stands.",
    ],
    can: ["Open any editor from the room and see real levels move."],
    cant: ["It shows your project — it isn't a separate set of instruments."],
  },
  {
    id: "wallpaper",
    category: "Mixing & effects",
    title: "Panel wallpaper and skins",
    tags: "wallpaper skin background theme colour",
    body: [
      "Use Wallpaper, Background and Save theme at the top of a panel, or drop a picture onto it. Settings → Appearance applies one picture to many panels.",
    ],
    can: ["Give each panel its own picture or colour and save themes."],
    cant: ["Wallpaper only covers the area around controls, so knobs and keys stay readable."],
  },

  // ───────────── Performance & DJ ─────────────
  {
    id: "dj-decks",
    category: "Performance & DJ",
    title: "DJ Decks",
    tags: "cd player cdj load song from cd dj decks turntables serato mixer crossfader sync cue loop scratch playlist record mix headphones effects fx echo reverb flanger phaser gate crush samples air horn siren club pads",
    body: [
      "Load music on Deck A and Deck B, beat-match with SYNC, mix with gain, EQ, filter, faders and the crossfader, and press Record mix to record your set.",
      "Each deck's GAIN knob sits above its EQ and volume fader. It replaces TRIM and boosts the signal up to +12 dB (four times the signal level), while the volume fader's maximum stays at normal level. Start at 0 dB; double-click the knob to reset it. Watch the meters and reduce gain if they reach red — extra gain can distort loud music. MIDI controller gain knobs use the same range.",
      "Load from a CD: each deck has a CD button. From a real CD player — plug it into your audio interface's line input, choose that input, press Record from CD player, play the song and press Stop & load; the song lands on the deck with its tempo measured. It records in real time (a 4-minute song takes 4 minutes), and Listen lets you hear the player while it records. From one of your CDs — pick any track from a CD made in the Tape & CD Recorder. On a Mac with a disc drive you can also press Load and choose the songs straight off the audio CD.",
      "When you stop recording, Add to tape / CD copies your mix into the Tape & CD Recorder: Reel-to-reel (a new reel long enough for it, threaded on the machine), New cassette (a cassette long enough for it, side A then side B, put in the deck), or CD (the next track on the CD in the tray, or a fresh blank CD). The recorder opens so you can play it, save it or burn the CD.",
      "Scratch or spin the record, move the tone arm, or press ◀◀ to go back to the start. Hot cues and loops sit under each deck.",
      "Playlists: Add music, New, Save, Rename and Delete. On a computer the track list under the waveforms shows name, artist, length and BPM; press A or B to load.",
      "Headphone CUE lets you hear a deck before the crowd does.",
      "Club samples: twelve pads under the decks (Air Horn, Siren, Dub Siren, Rewind, Crowd Cheer, Snare Roll Build, Scratch, Big Boom, risers and more). Tap a pad to drop it over the mix; the small library button on a pad swaps in any other sound from the Sound library. LEVEL sets how loud the pads are and Stop silences them. They play through the master, so they are part of your recorded mix. These sounds are made in the app; the crowd and shout are synthetic, not recordings.",
      "Effects: pick Echo, Reverb, Flanger, Phaser, Gate or Crush, choose DECK A, MASTER or DECK B, set BEATS (how long the echo, sweep or chop lasts, following that deck's tempo), turn AMOUNT and press ON. One effect runs at a time and it is recorded with the mix. On a phone, the sparkle button under the mixer opens effects and samples.",
    ],
    can: [
      "Record the mix as WAV or MP3.",
      "Split cue and master to left/right ears with MONO SPLIT, or send headphones to a second output with 2ND OUT.",
      "Keep playing while you switch panels.",
    ],
    cant: [
      "2ND OUT only works in Chrome or Edge on a computer — not on iPhone or iPad.",
      "It doesn't stream from Spotify, TIDAL or other services; use your own music files.",
      "If a file has no info inside it, the artist shows as — and BPM is worked out from the audio.",
    ],
  },
  {
    id: "dj-hardware",
    category: "Performance & DJ",
    title: "Connecting a DJ controller",
    tags: "dj controller hardware pioneer ddj 400 flx4 midi learn jog lights",
    body: [
      "Plug in by USB (or pair Bluetooth MIDI), open the Controller section in DJ Decks (Controller button on phone) and press Connect controller.",
      "Pioneer DDJ-400 and DDJ-FLX4 work without setup. For other controllers, press Learn next to a job and move that control.",
      "To hear the decks through the controller's sound card, choose it as the Output in Settings → Audio.",
    ],
    can: [
      "Use play, cue, sync, hot cues, loops, EQ, faders, crossfader, jog wheels, browse and load from hardware.",
      "See lights on Pioneer DDJ buttons follow the decks.",
    ],
    cant: [
      "iPhone and iPad browsers can't see MIDI hardware.",
      "Only the Pioneer layout is built in; other controllers need Learn.",
      "SYNCLAB has only tested this with a simulated controller so far — tell us if your hardware acts differently.",
      "Keys learned on a normal keyboard only control the decks while DJ Decks is open.",
    ],
  },
  {
    id: "live-looper",
    category: "Performance & DJ",
    title: "Live Looper",
    tags: "live looper loops overdub start on sound pre-count",
    body: [
      "Name and record loops that start on the song's bar lines. Start on sound waits until your input is loud enough before recording.",
    ],
    can: ["Keep loops playing while you switch panels; send them to the timeline."],
    cant: [
      "Looper playback isn't recorded by the master recorder again, so loops are never doubled.",
    ],
  },
  {
    id: "live-view",
    category: "Performance & DJ",
    title: "Live View performance effects",
    tags: "live view performance effect pads hold",
    body: [
      "Touch and drag a pad to play an effect over the whole song. Let go to return to the dry sound, or tap HOLD to keep it on.",
    ],
    can: ["Play filter, delay and other effects live while performing."],
    cant: ["These live effects are not part of exports or saved automation."],
  },

  // ───────────── AI & smart tools ─────────────
  {
    id: "coproducer",
    category: "AI & smart tools",
    title: "AI Co-Producer",
    tags: "ai co-producer ideas chords basslines drums",
    body: [
      "Ask for ideas, chords, basslines or drum patterns. Ideas play as a preview before you add them.",
    ],
    can: ["Read your tempo, notes, track list, effects and mixer settings to suggest parts."],
    cant: [
      "It can't hear your audio — only your notes and settings.",
      "It needs sign-in and an internet connection, and counts toward your 25 AI uses a day.",
    ],
  },
  {
    id: "melody-match",
    category: "AI & smart tools",
    title: "Melody Match",
    tags: "melody match lyrics words sing say separate drum sounds kick snare hat vocals voice singer robot vocal sample ghetto tech chant repeat drums chords arpeggio arp counter melody answer synth stabs fx sound effects riser downlifter add parts",
    body: [
      "Melody Match adds parts written to fit a melody already in your song. Open it from the tools list, pick the melody to match, press Preview with song to hear a part, then Add to song.",
      "Voice on your melody: a singer (Ah, Oh, Oo, Ee) or a robot sings your melody's notes with no words. Or type your own words under Your words, pick a voice and accent, and press Say it (speech pieces fitted to melody attacks) or Sing it on my melody (pieces follow the notes and rhythm). Quiet boundaries are estimated rather than recognized words; long phrases on short beats can sound rushed.",
      "Voice controls: OCTAVE moves the voice up or down, BRIGHT makes it darker or more open, VIBRATO adds pitch wobble and BREATH adds air. The repeated vocal sample has the same four knobs; its OCTAVE re-pitches the voice like a sampler key (higher is also faster), or moves the robot's note when Robot is on.",
      "Vocoder shapes a synth carrier with your voice using twelve speech-envelope bands. PITCH moves it by semitones, CHARACTER shifts its tone colour, and VOCODER MIX blends voice and vocoder. These controls reuse the voice without more AI calls. Say/Sing fitting preserves the rhythmic duration when pitch changes.",
      "Everything plays as you change it: turning a knob or picking a voice, style, sound or preset plays that part with the song straight away, and what is already playing changes in place. Parts you are trying keep playing together until you press Stop preview on each one.",
      "Separate drum sounds: under the drum display each sound of the beat (kick, snare, clap, hats and so on) has its own row. Untick a sound to leave it out of the beat, or press Add to song on its row to put just that sound on a channel of its own.",
      "Repeated vocal sample: pick a phrase idea or type a few words, choose one of 22 women's and men's voices, add an accent if you like (Jamaican, Nigerian, French, Japanese and more) and Robot if you want, then press Make the voice. The phrase is repeated and stuttered on the beat, ghetto-tech style. Another one gives a different rhythm.",
      "Preset menus: the voice, the drums and each synth part have a PRESET menu with ready-made presets. The arrows step through them, the star adds one to Favorites, and the save button names and keeps your own settings in your account. Moving a knob afterwards shows Custom.",
      "Save words keeps what you typed in My phrases, in your account, so it is there on every phone and computer you sign in on. Tap a saved phrase to use it again, or the X to delete it.",
      "Load your own sample opens the audio files on your phone or computer. The sample is decoded on your device without AI use and can be previewed, chopped and added to the song. RELEASE beside the other vocal-sample knobs controls how gently each repeat fades out, staying inside the next hit. File formats depend on your browser; WAV, MP3 and M4A are common choices.",
      "Drums for your melody: pick a style — Ghetto tech, Electro, House, Breakbeat, Half-time, Techno, Miami bass, Juke / footwork, Boom bap, Trap, Funk, Disco, Drum & bass, UK garage, Reggaeton or Afrobeat. The beat marks your melody's off-beat notes and answers where it rests. Another one gives a different beat.",
      "More synths: Chords, an Answer melody, an Arpeggio, Stabs and FX sounds in your melody's key. Stabs are short syncopated chord hits; FX adds rises, falls, sparks and end-of-loop sweeps using sounds such as Riser FX, Downlifter, Noise Wash and Siren Alarm. Each part has its own sound list and OCTAVE, BRIGHT, ATTACK and RELEASE knobs, and Another one for a different version (chords change between long, wide, off-beat stabs, pushed, sevenths and pulsing).",
    ],
    can: [
      "Work out the key and a chord for every bar from your melody's notes.",
      "Make the singer, robot, drums and synth parts on your device with no AI use.",
    ],
    cant: [
      "The singer and robot are voices made by the app, not recorded people, and they sing vowels. Sung words are the spoken AI voice put onto your melody's notes by the app: they sound robotic, not like a human singer.",
      "The spoken voices are AI voices described by how they sound; none is identified by race or background. An accent is the same AI voice speaking with that accent, not a person from that country.",
      "Spoken words (the repeated sample and Your words) need sign-in, Premium and an internet connection, and each new set of words counts as 1 of your 25 AI uses a day. Knobs, Say/Sing and Another one do not use more.",
      "Voices land as audio at the current tempo and key: if you change the tempo, add them again. They do not follow a bridge octave change.",
    ],
  },
  {
    id: "generate-stem",
    category: "AI & smart tools",
    title: "Generate Stem",
    tags: "generate stem ai music prompt style mood",
    body: [
      "Type a style or mood (for example “warm 90s R&B”), press Generate, then preview and add it to a new track.",
    ],
    can: ["Create a new music part from a description in about a minute."],
    cant: [
      "Needs sign-in and internet; counts toward your 25 AI uses a day.",
      "Cleaning a part down to one instrument happens on your device and some bleed can remain.",
    ],
  },
  {
    id: "stems",
    category: "AI & smart tools",
    title: "Separate Stems",
    tags: "stem separation split vocals drums bass guitar piano kick snare hi-hat hihat toms crash ride cymbals percussion bleed on-device ai demucs",
    body: [
      "Load a song, choose AI or On-device (free), tick the parts you want, then play each part and add the ones you want to the timeline.",
      "AI separation can give you Vocals, Drums, Bass, Guitar, Piano & keys, Other instruments and the Instrumental. Picking Guitar or Piano uses the 6-instrument model; otherwise the fine-tuned 4-part model is used because it leaves the least bleed.",
      "Split the drums into pieces: pick Kick, Snare, Hi-hat, Toms, Crash, Ride and/or Percussion. The drums are taken out of the song first, then each piece is pulled out separately. Tick “My file is only drums” if your file already has nothing else in it.",
      "Bleed cleanup runs on your device after the AI is done. It compares every part and turns down sound that clearly belongs to another one. Light keeps the sound natural; Strong removes the most bleed but can thin out quiet tails and reverb. Off gives you exactly what the AI returned.",
      "A 3-minute song usually takes 3–4 minutes. The Separate button shows how long the AI has been working. You can use other tools while you wait. If the page reloads, open Separate Stems again within the hour and it picks the job up without using another AI use. The finished parts are listed under the Separate button; press Add to timeline (or Add all) to put them in your song as new tracks.",
    ],
    can: [
      "Split a song into vocals, drums, bass, guitar, piano/keys and other instruments.",
      "Split the drums into kick, snare, hi-hat, toms, crash, ride and percussion.",
      "Reduce bleed between parts with Light or Strong cleanup.",
    ],
    cant: [
      "No separator can promise zero bleed from a finished mix. Loud parts can leave a faint trace in others, and sounds playing the same notes at the same moment (for example a crash over a snare, or piano doubling the guitar) are the hardest to pull apart.",
      "Piano & keys is the weakest part of the 6-instrument model, and a heavily processed or distorted mix separates less cleanly.",
      "Every drum piece is its own AI pass, so picking many pieces takes longer. The song split and the drum split each count as one AI use.",
      "On-device separation finds vocals by their centre position, so mono files keep vocals mixed in, and it can't split guitar, piano or drum pieces.",
      "AI separation depends on an outside service, needs files under 40 MB and up to 6 minutes, and may be unavailable at times — On-device always works.",
    ],
  },
  {
    id: "ai-limits",
    category: "AI & smart tools",
    title: "Daily AI limit",
    tags: "ai limit daily uses quota reset",
    body: [
      "Each account gets 25 AI uses per day. They reset at midnight UTC (7 PM Detroit time in winter, 8 PM in summer).",
    ],
    can: ["If an AI request fails on the provider's side, the use is given back."],
    cant: ["The limit can't be raised from inside the app."],
  },

  // ───────────── MIDI & hardware ─────────────
  {
    id: "midi",
    category: "MIDI & hardware",
    title: "MIDI keyboards and controllers",
    tags: "midi controller keyboard cc learn clock sync device bluetooth thru",
    body: [
      "Open Settings → MIDI, or the MIDI IN button above the timeline, and turn on your controller. SYNCLAB reconnects to it after you unplug and replug it.",
      "Use Learn on a knob, fader or button, then move the control on your hardware.",
      "Settings → MIDI shows the last message your controller sent, so you can check it's reaching SYNCLAB.",
      "Korg nanoKONTROL Studio works without setup, in its factory Assignable mode or its DAW modes (Studio One, Cubase, Live, SONAR, Digital Performer): faders = volume, knobs = pan, M / S / R = mute, solo and record-arm, SELECT picks the channel for tracks 1–8. PLAY, STOP, REC, ◀◀ / ▶▶ and CYCLE run the transport. Press STOP once to stop where you are, twice to go back to the start. The jog wheel moves the playhead by beats (not while recording). TRACK ◀ / ▶ switch to tracks 9–16.",
    ],
    can: [
      "Use several MIDI inputs at once, learn knobs/faders/buttons, and map drum pads.",
      "Send or follow MIDI clock so other gear stays in time.",
      "Connect Bluetooth MIDI keyboards in Chrome or Edge.",
    ],
    cant: [
      "MIDI works in Chrome and Edge (computer) and Chrome on Android — not in Safari or Firefox.",
      "The nanoKONTROL Studio's Pro Tools mode isn't supported. Its mapping has been tested with a simulated controller — tell us if your unit acts differently. Your own MIDI Learn assignments win over the built-in ones.",
    ],
  },
  {
    id: "midi-ios",
    category: "MIDI & hardware",
    title: "MIDI on iPhone and iPad",
    tags: "iphone ipad ios midi safari midiweb",
    body: [
      "Install the free MIDIWeb Browser from the App Store, open synclabsapp.com inside it, and connect your keyboard by USB cable.",
    ],
    can: ["Play SYNCLAB from a USB MIDI keyboard through MIDIWeb Browser."],
    cant: [
      "No browser on iPhone or iPad can see MIDI hardware on its own, at any iOS version — an update won't change that.",
      "Bluetooth MIDI isn't offered there; use a cable.",
    ],
  },

  // ───────────── Files & export ─────────────
  {
    id: "song-arranger",
    category: "Timeline & editing",
    title: "Song Arranger: turn a loop into a whole song",
    tags: "arrange arranger structure song parts intro verse chorus bridge outro build full song loop repeat move tracks on off fade in fade out key change breakdown",
    body: [
      "Press Arrange on the SONG strip above the tracks (on the phone: the Arrange chip above the timeline, or MENU, then Song Arranger). On a computer it is also under File.",
      "1. Build a full song from your loop: choose the bar your loop starts at and how long it is, pick Full song, Club track or Short beat, then press Build song. Your loop is laid out as named parts from start to finish and the song is made long enough to hold them.",
      "2. Choose what plays in each part: every track has a box under every part. A lit ON box plays; tap it to switch that track off in that part, tap again to bring it back. On the timeline, a track is shaded with stripes wherever it is switched off.",
      "Save arrangement template in that section lets you name and keep your part layout, track ON/OFF choices, bridge pitch and fades. Pick it from My arrangement templates and press Apply template to reuse it. Tracks match by name, then musical role; missing matches are reported. Applying replaces only the part layout and song length, not sounds, notes or recordings; Undo restores the old layout. Save the song separately to keep its music. Signed-in templates are saved to your account; the save message tells you if only this device could keep it.",
      "Tap a part name for Go to this part, Repeat this part, Move earlier, Move later, Longer, Shorter, Rename and Take out of the song. Recordings and recorded notes inside the part move with it.",
      "Build song replaces the song parts you had and anything placed after your loop. Undo brings it back.",
      "3. Bridge: choose the part the bridge follows and how long it is, then press Add bridge. SYNCLAB looks at your tracks and the parts around that spot and picks a change that stands out (for example Breakdown, where the drums drop out). Edit it any time: pick another feel (Breakdown, Drums & bass, Music only, Drums only, Lighter, Everything), move the key up or down, make it longer or shorter, or switch single tracks with the ON/OFF boxes. A bridge made by Build song can be edited the same way.",
      "Octave up / Octave down in the bridge changes synths and Melody Generator parts together. Generated single notes, chords and arps on the timeline follow it, as does Run pattern while the song is playing. Running the generator alone keeps its chosen octave. Drums, samples and audio-only recordings stay at their original pitch.",
      "Change bassline in an existing bridge chooses which bass track from the timeline plays there, or No bass in this bridge. It switches the other bass tracks off only for that part and keeps your drums and other music choices. It does not create new notes or change the bass sound.",
      "New matching basslines & music below each bridge lets you choose a style, a recorded note track to match, Bassline or Music / melody, and one of three patterns. Preview new music plays without starting or stopping the song; changing choices updates that preview. Use in this bridge puts editable notes only inside that bridge. Another choice replaces that generated part, not your recording. Bass switches the other bass tracks off in this bridge; music layers with your ON tracks. Matching follows the lowest notes, not automatic audio or genre recognition: choose the style yourself and choose a key for audio-only recordings. Save the song separately.",
      "4. Fade the song in and out: pick how many bars the song takes to rise from silence at the start and to die away at the end, or Off. You hear the fades when you play with Loop off, and every export has them. With export flags set, the fades follow the flags.",
    ],
    can: [
      "Build a complete song layout from one loop in one press.",
      "Switch any track on or off per part; playback, exports and MIDI files all follow.",
      "Repeat, reorder, lengthen, shorten and remove parts on phone and computer.",
      "Live Drummer and Live Keys also sit out the parts where their track is switched off.",
      "Add an editable bridge with its own feel, key change and length.",
      "Fade the whole song in and out automatically, in playback and in exports.",
    ],
    cant: [
      "New bridge music uses original rule-based synth patterns; it does not recognize a genre or extract the key from audio recordings.",
      "A long note or echo that starts before a switched-off part can still ring into it.",
      "Drum pattern chains are not rearranged when parts are moved.",
      "A bridge key change moves notes written on synth tracks only; drums, samples and recorded sound (including printed synth takes) keep their key.",
      "Fades are not heard while Loop is on, so a looping section stays at full level.",
    ],
  },
  {
    id: "dropbox",
    category: "Files & export",
    title: "Import your own Dropbox audio",
    tags: "dropbox connect cloud files folders import mp3 wav",
    body: [
      "Open My Library and press Connect Dropbox. Sign in to your own Dropbox account and approve read access in the separate window.",
      "Press Browse Dropbox, open a folder, then Import beside an audio file. Choose CLOUD or THIS COMPUTER and a destination folder in My Library before importing; a copy goes there and the original stays in Dropbox.",
      "If access expires or is revoked, press Reconnect Dropbox. Disconnect Dropbox removes the connection without deleting your files.",
    ],
    can: [
      "Browse your personal folders and import MP3, WAV, AIFF, FLAC, M4A, OGG, Opus or AAC files.",
      "Use the same My Library controls on phone and computer.",
    ],
    cant: [
      "Dropbox application permissions and callback addresses must be configured by the app owner before connecting.",
      "This connection is read-only; it does not export to, move or delete files in Dropbox.",
      "Playback depends on the audio formats your browser can decode. Google Drive setup is separate and is not connected yet.",
    ],
  },
  {
    id: "export",
    category: "Files & export",
    title: "Exporting your song, stems and tracks",
    tags: "export wav mp3 flac aiff m4a ogg stems bounce render share",
    body: [
      "File → Export lets you export the full mix, stems (each track) or one track. Choose a region with the export flags, or the whole song.",
      "Pick WAV, AIFF or FLAC for quality, or MP3, M4A or OGG for sharing.",
      "Studio master is on for the full mix and single tracks: it finishes the song with gentle glue, release loudness and a true-peak limiter. Pick a style (Streaming, Loud & Modern, Hip-Hop / Trap…) or switch it off to get your mix exactly as it plays.",
    ],
    can: [
      "Export exactly what you hear, with stems at their real levels.",
      "Get a finished, release-level file that never clips, with the loudness and true peak shown after export.",
      "Keep exported MP3/MP4 files in your account library.",
    ],
    cant: [
      "Exporting needs Free Access or a plan. The Studio master finish on export is part of Premium.",
      "M4A and OGG depend on what your browser supports.",
      "Studio master polishes a mix; it can't repair one. Stems are never mastered, so they line up when combined.",
    ],
  },
  {
    id: "files",
    category: "Files & export",
    title: "MY COMPUTER, media library and Audio Converter",
    tags: "files my computer browser media library mp3 mp4 import audio converter formats",
    body: [
      "MY COMPUTER in the left menu opens your music files; drag them onto the timeline or an instrument.",
      "Imported and exported MP3/MP4 files are kept in your account library so you can use them on phone and computer.",
      "Audio Converter turns one audio file into another format — for example AIF/AIFF to MP3 — even in Chrome and Edge, which can't read AIFF on their own.",
    ],
    can: [
      "Import WAV, MP3, AIFF, FLAC, M4A, OGG and video files.",
      "Skip duplicates in your library automatically.",
    ],
    cant: [
      "A browser only sees files you choose — it can't browse your whole drive by itself.",
      "Some converter formats depend on your browser, and a few compressed AIFF types (AIFF-C) may still not open.",
    ],
  },

  // ───────────── Phone & tablet ─────────────
  {
    id: "mobile",
    category: "Phone & tablet",
    title: "Using SYNCLAB on a phone",
    tags: "mobile phone android iphone sideways landscape touch rail menus scroll",
    body: [
      "SYNCLAB opens sideways on a phone. The left rail has Edit, Mix, Sounds, Tools and Files; the same menus as the computer sit at the top.",
      "The arrow at the bottom of the rail switches between labels and icons. Both keep every destination available; scroll the rail to reach the rest. Files opens separately without squeezing the editor.",
      "To make a beat, open Sounds → Drum Machine, choose Play pads for finger drumming or Drum roll for step editing. Drum steps stay finger-sized at every pattern length; scroll the grid sideways for later steps and vertically for other drums. The settings and selected-note controls scroll independently beside the grid.",
      "Wide teal scroll bars on the right of Edit, the transport and the live panels let you scroll without touching controls.",
      "In Sounds, synths are under Synth (including Touch and Granular) and the Pad Sampler has its own tile.",
      "Phone playback uses extra fixed headroom and removes very low sub-bass below 35 Hz to ease small-speaker overload when kick and bass hit together. Only excessive peaks are rounded off. It affects phone listening, including headphones, not saved faders, recorded takes or exported files. A small phone speaker can still distort at high device volume: lower the phone volume or use headphones. The phone queues extra song audio ahead to cover short screen stalls. If the phone briefly suspends audio while SYNCLAB is visible, the app attempts to resume the same song; some interruptions still require a tap on Play.",
      "The phone timeline follows the playhead during playback, just like the piano roll. Follow brings it back into view; manual scrolling remains available when stopped. With Loop off, playback stops at the end of the song instead of returning to its beginning.",
    ],
    can: [
      "Use the same projects, instruments and mixer as the computer.",
      "Record with the phone's microphone.",
    ],
    cant: [
      "Phones can't record other apps' sound.",
      "iPhone can't use MIDI in the browser; Android needs Chrome.",
      "Phone speakers and Bluetooth headphones add delay; use wired headphones for recording.",
    ],
  },
  {
    id: "tablet",
    category: "Phone & tablet",
    title: "Tablets",
    tags: "tablet ipad android touch",
    body: ["Tablets get the full workflow with larger touch targets."],
    can: [
      "Use a USB-C audio interface on a recent iPad (see “Audio interfaces on iPad and iPhone”).",
    ],
    cant: ["Safari may ignore an interface's input because of an Apple bug."],
  },

  // ───────────── Desktop app & plugins ─────────────
  {
    id: "desktop",
    category: "Desktop app & plugins",
    title: "SYNCLAB Desktop (Mac and Windows)",
    tags: "desktop mac windows download install native offline electron",
    body: [
      "SYNCLAB Desktop runs the studio in its own window with a native menu, real Save/Open dialogs on your own drive, and a window that remembers its place.",
      "Projects are shared between web, phone and desktop.",
    ],
    can: [
      "Save and open project files directly on your computer.",
      "Capture computer audio for the samplers.",
    ],
    cant: [
      "Low-latency native audio isn't finished yet — it still uses the same audio engine as the browser.",
    ],
  },
  {
    id: "plugins",
    category: "Desktop app & plugins",
    title: "VST, AU and CLAP plugins",
    tags: "vst au vst3 clap plugin scan bridge native desktop",
    body: [
      "SYNCLAB's own instruments and effects work everywhere. The desktop app can scan your plugin folders and list what it finds.",
      "The opening screen shows a 0–100% startup scan of the built-in plugin catalog, browser audio support, fonts and page resources. This does not scan native plugin folders or test your speakers. Skip takes you straight into the app.",
    ],
    can: ["List VST3, AU and CLAP plugins installed on your computer (desktop app)."],
    cant: [
      "Browsers can't run VST/AU/CLAP plugins — no web app can.",
      "The desktop app can't open or run plugins yet; it lists them and says clearly that loading is not available.",
    ],
  },

  // ───────────── Account & billing ─────────────
  {
    id: "plans",
    category: "Account & billing",
    title: "Free Access, Pro and Premium plans",
    tags: "account billing trial free access premium plan price subscription paddle cancel monthly yearly countdown card payment failed",
    body: [
      "There are three ways to try SYNCLAB for 14 days. Free Access needs no card: you can save projects and export WAV/MP3, without the AI tools or mastering. It can be used once per account and is never charged.",
      "There are two paid plans, each with a 14-day trial that needs a card. Pro is $9.95/month or $119.40/year and has everything except the AI tools and mastering. Premium is $19.95/month or $239.40/year and has everything, including the AI tools (Co-Producer, Generate Stem, Separate Stems) and mastering. Nothing is charged during the 14 days. If you don't cancel, the plan you chose continues on the date shown before checkout.",
      'Settings → Account → Plan & trial shows your plan, the days remaining (for example "3 days remaining" or "Trial expires tomorrow") and the exact end date.',
      "From the same card you can move between Pro and Premium, switch between monthly and yearly, update your card (Manage payment method) and cancel. Cancelling during the trial means you are never charged; on a paid plan it stays on until the paid period ends. Changed your mind? Press Keep my plan.",
      "If a payment fails, a red notice asks you to update your card. Our payment partner, Paddle, tries again automatically; your plan stays on while it retries.",
      "When Free Access or a plan ends, the account goes back to the free version: you can still make music and open your songs, but saving, export, mastering and AI tools need a plan. Nothing in your account is deleted.",
      "In the phone apps, the App Store or Google Play handles billing instead.",
    ],
    can: [
      "Save and export with Free Access, Pro or Premium.",
      "Use the AI tools and mastering with Premium or its trial.",
      "Cancel any time in Settings → Account (website) or your store subscriptions (apps).",
    ],
    cant: [
      "The AI tools aren't part of Free Access or the free version.",
      "Store prices and trials in the phone apps are set by Apple and Google and may differ.",
    ],
  },
  {
    id: "delete-account",
    category: "Account & billing",
    title: "Deleting your account",
    tags: "delete account remove data privacy",
    body: [
      "Open Settings and press “Delete my account”, then type DELETE to confirm. Your account, cloud projects, library files and subscription record are removed and you are signed out.",
    ],
    can: ["Permanently remove your account and personal data."],
    cant: [
      "It can't be undone.",
      "A website (Paddle) subscription is cancelled for you first; if that fails, your account isn't deleted so you're never left paying. App Store and Google Play subscriptions must be cancelled in your phone's store settings.",
    ],
  },
  {
    id: "tips-emails",
    category: "Account & billing",
    title: "Tips and offers emails",
    tags: "email newsletter tips offers unsubscribe marketing",
    body: [
      "SYNCLAB only sends you tips, tutorials and plan offers if you say yes: tick “Email me SYNCLAB tips, tutorials and offers” when you sign in, or turn on Settings → Account → Tips and offers by email.",
      "If you haven't picked a plan, you get a short series over 30 days showing what the studio can do. It stops as soon as you start a trial or pay.",
    ],
    can: [
      "Turn the emails on or off any time in Settings → Account.",
      "Unsubscribe with the link at the bottom of any email.",
    ],
    cant: ["Account emails, like password resets, still arrive when tips emails are off."],
  },
  {
    id: "support",
    category: "Account & billing",
    title: "Getting help",
    tags: "support contact email problem bug report",
    body: [
      "Use Contact Support or Report a Problem in this window. You can attach pictures, screenshots or other files (up to 5, 25 MB each). Your message goes straight to the SYNCLAB inbox. Read our replies in Help Center → My messages.",
    ],
    can: ["Attach device details to a report (you can read them before sending)."],
    cant: ["Tickets need you to be signed in."],
  },
  {
    id: "library-search",
    category: "Getting started",
    title: "Find anything fast: the library search",
    tags: "search find browser library logic command k ctrl k preset kit effect",
    body: [
      "Click Search sounds, effects, tools… at the top, or press ⌘K / Ctrl+K, and start typing.",
      "Pick a category on the left (Synth sounds, Drum kits, Effects, Effect presets, Your tracks, Tools & panels, Help) to narrow the list; each shows how many matches it has.",
      "Use the arrow keys and Enter, or tap a result. The ▶ button on a synth sound plays it on your selected synth without loading it.",
    ],
    can: [
      "Load a synth sound onto the selected synth track, add a new drum track with a kit, add an effect — or an effect already set to one of its presets — to the selected track.",
      "Understand shorthand like verb, comp, keys, vox, dist and echo, and forgive a missing letter or two.",
      "Open tools and panels, select a track or jump to a Help article.",
    ],
    cant: [
      "Search inside your own audio files' contents or other apps on your computer.",
      "Load a synth sound when no synth track is selected — select one first.",
    ],
  },
  {
    id: "connected-gear",
    category: "MIDI & hardware",
    title: "Connected gear in Studio View",
    tags: "studio view gear guitar bass keyboard bluetooth usb cable interface back view",
    body: [
      "Open Studio View. The CONNECTED GEAR shelf shows USB and Bluetooth MIDI keyboards, pads, synths and DJ controllers the browser reports, your audio interface, and Bluetooth headsets.",
      "Tap What's plugged in? to tell the studio what's on each interface input — guitar, bass, mic, keyboard, synth or drum machine — and give it a name.",
      "Flip to Back · Cables to see how everything is connected: USB cables to the computer, dotted lines for Bluetooth and network MIDI, and instrument/XLR cables into the interface inputs.",
    ],
    can: [
      "Recognise many keyboards, pad controllers, hardware synths and DJ controllers by name.",
      "Remember what you plugged in on this device.",
    ],
    cant: [
      "See a guitar, bass or mic on the end of a cable — a browser only knows the interface, so you add those yourself.",
      "Always tell USB from Bluetooth: it goes by the name the device reports.",
      "Show audio device names until the microphone is allowed in Settings.",
    ],
  },
  {
    id: "look-packs",
    category: "Getting started",
    title: "Look packs: save and share your whole look",
    tags: "theme skin customize customise reaper look pack appearance wallpaper share",
    body: [
      "Open Appearance. Under Look packs, name your look and tap SAVE LOOK TO FILE.",
      "Send the file to anyone. They tap LOAD LOOK PACK and pick it to get your colours, panel pictures, key colours and mixer desk finish.",
    ],
    can: [
      "Change the colour theme, every panel's wallpaper and key colours, and the mixer desk finish in one go.",
      "Pick the Tron theme for glowing cyan light-lines, an orange second colour and a faint grid on near-black. It is optional: choose any other theme to switch it off.",
    ],
    cant: [
      "Add new devices, panels or code — look packs only change how things look, so a downloaded file can't do anything harmful.",
      "Use pictures from web addresses: only pictures stored inside the file load.",
    ],
  },
  {
    id: "synth-hold",
    category: "Synths & keys",
    title: "HOLD on synths: keep notes sounding",
    tags: "hold latch sustain pedal synth drone pad chord arp keep notes ringing",
    body: [
      "Every synth has a HOLD button next to BYPASS at the top of its panel.",
      "Turn HOLD on, then play notes on your MIDI keyboard, the on-screen keys or your computer keys. Each note keeps sounding after you let go, like holding down a sustain pedal. Its key stays lit.",
      "Play the same key again to restart that note. Turn HOLD off, or press Stop, to let every held note go. They fade out with the synth's own release.",
      "With ARP on, HOLD keeps the arpeggio running after you let go of the keys.",
      "While recording, a held note is recorded as long as it really sounded: until you turn HOLD off, play that key again, or stop recording.",
    ],
    can: [
      "Hold notes on Sync 4, Poly Synth, Acid Bass, pianos, Touch Synth keys, Granular Synth and Modular Tech.",
      "Hold a different set of notes on each synth.",
    ],
    cant: [
      "Remember HOLD in your saved song; it switches off when you reload.",
      "Hold notes on samplers or drum machines.",
      "Hold a note longer than 10 minutes.",
    ],
  },
  {
    id: "menu-track-colours",
    category: "Getting started",
    title: "Menu colours, track colours and the timeline logo",
    tags: "menu colour color custom track name header logo synclab timeline appearance tint",
    body: [
      "Change a track's colour with the coloured icon next to its name. The whole name area on the left of the timeline changes to that colour too.",
      "Open Appearance → Menu & timeline colours (or tap Menu & logo colours… in the track colour picker). Choose MY OWN MENU COLOURS and pick a ready-made set or your own background, text and highlight colours. Every menu on every device, instrument, the mixer and the timeline uses them.",
      "Leave 'Track menus use the track's colour' ticked so a track's menus take that track's colour.",
      "Under SYNCLAB logo in the timeline, choose MY COLOUR, pick a colour and set how bright the logo behind your tracks is.",
    ],
    can: [
      "Keep these colours on this device without changing your songs.",
      "Go back to the original look any time with RESET COLOURS.",
    ],
    cant: ["Save menu and logo colours inside look pack files yet."],
  },
  {
    id: "control-colours",
    category: "Getting started",
    title: "Knob, slider and front-panel colours on your devices",
    tags: "knob ring body slider fader front panel face colour color device custom appearance",
    body: [
      "Open Appearance & themes → Knob, slider & device colours. Under All devices, pick a colour for the knob ring, the knob body, sliders & faders and the front panel. Every device with knobs or sliders uses them: drum machine, synths, samplers, effects, mixer, Live Drummer, Live Keys, DJ Decks, Melody Generator, mastering and more.",
      "Under One device, choose a device and give it its own colours. Its colours win over the All devices ones; parts you leave alone follow All devices.",
      "On the drum machine, synths, samplers, Melody Generator, mastering, Tape & CD Recorder, Hum to Beat and Live Looper, the Knobs & panel button in the colour bar opens that device's own colours right there.",
      "Press × next to a colour to go back to the built-in look for that part, or Reset to clear them all.",
    ],
    can: [
      "Give every device the same colours, or each device its own.",
      "Keep these colours on this device without changing your songs.",
    ],
    cant: [
      "Save these colours inside look pack files or move them to your other computer or phone yet.",
      "Change the Background colour from here; that stays in each device's colour bar.",
    ],
  },
  {
    id: "reel-designs",
    category: "Recording",
    title: "Reel-to-reel machine designs",
    tags: "reel tape recorder design skin machine studer revox akai nagra look customize",
    body: [
      "Open the Reel-to-Reel Recorder. With the Reel-to-reel look on, pick a machine from the MACHINE menu at the top: Silver Stereo, Studio Master, Broadcast Silver, Midnight Black or Field Portable.",
      "Every machine has the same buttons, meters, knobs and tape. Only the face, frame, reel metal, head cover and counter colour change.",
      "Your choice stays on this device and is saved inside look packs, so you can share it.",
    ],
    can: [
      "Switch machines at any time, even while the tape is playing or recording — the sound and the tape don't change.",
    ],
    cant: [
      "Change how the tape sounds by changing the machine — use Tone, Saturation and Tape speed for that.",
      "Load your own machine artwork yet; panel wallpaper still works on any machine.",
    ],
  },
  {
    id: "ai-assistants",
    category: "Getting started",
    title: "Let AI assistants use SYNCLAB",
    tags: "ai assistant claude chatgpt codex mcp agent connect control automation",
    body: [
      "Two ways in. In an AI browser that supports page tools, the assistant can run the open studio: read your tracks, play and stop, change tempo, loop and metronome, add tracks, move faders, pan, mute, solo and arm, open screens, search the library and load sounds, kits and effects.",
      "In assistants that connect to apps (like Claude), add SYNCLAB as a connector using the address synclabsapp.com/mcp. You'll sign in and tap Allow. The assistant can then list and describe your saved projects, rename them, list your media library and plan, and search this Help Center.",
    ],
    can: [
      'Have an assistant set up a session for you: "add a drum track with an 808 kit and put a dub delay on it".',
      "Ask an assistant about your saved projects from anywhere, without opening the studio.",
    ],
    cant: [
      "Delete tracks or projects, buy anything or share your work — those actions stay with you.",
      "Play or record sound through the connector: sound only happens in the open studio.",
      "Page tools only work in AI browsers that support them; a normal browser ignores them.",
    ],
  },
  {
    id: "modular-my-modules",
    category: "Synths & keys",
    title: "Modular Tech: make, save and load your own modules",
    tags: "modular make own module custom module maker build save load my modules pack open up knobs jacks colour",
    body: [
      "Build it on the rack first: add devices with ADD DEVICE and cable them together the way you want the module to work inside.",
      "Press MAKE MODULE, give it a name and a colour, tick the devices that go inside, then tick which knobs, switches and jacks show on the front. You can rename each one.",
      "The devices become one module on the rack. Its knobs and jacks work exactly like the ones on the devices inside, and the cables inside stay connected behind the panel.",
      "On the module: the pencil edits its name, colour, knobs and jacks; the disk keeps it in MY MODULES; the open-box button shows the devices inside again so you can rewire them; the bin removes it.",
      "MY MODULES lists everything you kept. Tap one to add a fresh copy to any rack, in any song. Tap the bin twice to delete it from the list.",
    ],
    can: [
      "Keep your modules in your account, so they are there on every phone and computer you sign in on.",
      "Add the same module to a rack as many times as you like.",
    ],
    cant: [
      "Invent a brand-new kind of sound circuit — a module you make is built from the rack's existing devices.",
      "Put one of your modules inside another one.",
    ],
  },
  {
    id: "modular-advanced",
    category: "Synths & keys",
    title: "Modular Tech: sequencer, chaos, follower, macro and comb",
    tags: "modular step sequencer chaos envelope follower macro comb resonator cv gate",
    body: [
      "STEP SEQUENCER: 8 steps in semitones. Patch PITCH into a VCO PITCH input at 1.00 to play the steps in tune; patch GATE into a VCA CV to chop the sound on every step. RATE, LENGTH, GLIDE and GATE length shape it. It restarts on every note you play.",
      "CHAOS: a random voltage that is calm at low CHAOS and wild near the top; SMOOTH glides between values.",
      "ENV FOLLOWER: turns the loudness of whatever you patch in into a control voltage — great for auto-wah.",
      "MACRO: one knob with an OUT and an opposite INV output, so one turn can move several cables at once.",
      "COMB RESONATOR: a tuned feedback filter that rings at the note you play — plucks, metal and bowed tones from noise.",
    ],
    can: [
      "See each kind of module at a glance — every device type has its own panel colour.",
      "Load 40 new racks built on these devices (Seq, Chaos, Comb, Follower, Macro, Ring and Gate names) from the PRESET window at the top of the synth (sorted by sound type and by rack device) or the library search.",
    ],
    cant: [
      "Run the sequencer from the song clock — it starts with each note.",
      "Ring the comb above about 340 Hz in a browser: higher notes ring an octave or two lower, still in tune.",
      "Change a sound that's already playing when you turn a knob — rack changes apply to the next note.",
    ],
  },
];
