/** What each promo page says. Every claim here is something the app really does today. */
import type { AudienceId } from "./campaigns";

export type ShotId = "timeline" | "mixer" | "synth" | "drums" | "dj-decks" | "mastering";

export const SHOT_CAPTIONS: Record<ShotId, string> = {
  timeline: "Arrange drums, bass and synths on the timeline",
  mixer: "Mix on a console with faders, pans, sends and meters",
  synth: "Sync 4 Synth: four oscillators, filters and effects",
  drums: "Program beats on the drum machine",
  "dj-decks": "Two decks, EQ, sync and a crossfader",
  mastering: "Master your song with real loudness measurement",
};

export interface AudienceCopy {
  /** Navigation and report label. */
  title: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  features: { title: string; text: string }[];
  shots: [ShotId, ShotId, ShotId];
  metaDescription: string;
}

export const ABOUT_SYNCLAB =
  "SYNCLAB is a music studio that runs in your browser on a computer, tablet or phone. Record, program drums, play synths, mix and master, with nothing to install.";

export const AUDIENCES: Record<AudienceId, AudienceCopy> = {
  producers: {
    title: "SyncLab for Music Producers",
    eyebrow: "For music producers",
    headline: "A full studio that opens in your browser",
    subheadline:
      "Write, record, mix and master a song from start to finish. Open it on your computer or your phone and keep working.",
    features: [
      {
        title: "Timeline and recording",
        text: "Unlimited tracks, takes, loop recording and clip editing.",
      },
      {
        title: "Synths and drum machines",
        text: "Analog-style synths, acid bass, a drum machine and an MPC-style pad sampler.",
      },
      {
        title: "Mixer and effects",
        text: "A console with sends, buses and VCA groups, plus a rack of effects.",
      },
      {
        title: "Mastering",
        text: "Loudness-measured masters with true-peak limiting, ready for streaming.",
      },
    ],
    shots: ["timeline", "synth", "mixer"],
    metaDescription:
      "SYNCLAB is a browser music studio for producers: timeline, synths, drum machines, mixer and mastering. Try it free.",
  },
  studios: {
    title: "SyncLab for Recording Studios",
    eyebrow: "For recording studios",
    headline: "Sketch, record and finish sessions anywhere",
    subheadline:
      "Give clients a studio they can open at home. Record ideas, share the same song live and finish the master in one place.",
    features: [
      {
        title: "Audio interface and MIDI",
        text: "Records from your interface and plays from your MIDI keyboards and controllers.",
      },
      {
        title: "Work on a song together",
        text: "Invite someone to edit the same song with you in real time.",
      },
      {
        title: "Console mixing",
        text: "Channel EQ, sends, effect buses and VCA groups with real meters.",
      },
      {
        title: "Mastering and Sound Check",
        text: "Master to a loudness target and hear the mix in a car, a club or on small speakers.",
      },
    ],
    shots: ["mixer", "mastering", "timeline"],
    metaDescription:
      "SYNCLAB for recording studios: record, mix on a console, master with loudness targets and work on a song together.",
  },
  electronic: {
    title: "SyncLab for Electronic Music Producers",
    eyebrow: "For electronic music producers",
    headline: "Techno, electro and house tools, built in Detroit",
    subheadline:
      "Acid bass, modular and granular synths, vintage drum machines and a bassline generator, all in one studio.",
    features: [
      {
        title: "Six synthesizers",
        text: "Sync 4, Acid Bass, Poly, Modular Tech, Granular and Touch Synth.",
      },
      {
        title: "Vintage drum machines",
        text: "Distinct kits for each machine, with step and drum-roll editing.",
      },
      {
        title: "Melody and bass generators",
        text: "Generate basslines and melodies as editable notes, then make them yours.",
      },
      {
        title: "Effects rack",
        text: "Delays, reverbs, filters, compressors and distortion as real-looking gear.",
      },
    ],
    shots: ["synth", "drums", "timeline"],
    metaDescription:
      "SYNCLAB for electronic music: acid bass, modular and granular synths, vintage drum machines and generators in your browser.",
  },
  beatmakers: {
    title: "SyncLab for Beatmakers",
    eyebrow: "For beatmakers",
    headline: "Chop samples and build beats in minutes",
    subheadline:
      "An MPC-style pad sampler, a drum machine with many kits and a timeline to turn loops into full songs.",
    features: [
      {
        title: "Pad Sampler",
        text: "Load your own sounds, chop them across pads and play them live.",
      },
      {
        title: "Drum machine",
        text: "Step programming, per-hit control and kits for many styles.",
      },
      { title: "Song Arranger", text: "Turn a loop into intro, verse, bridge and outro." },
      { title: "Export", text: "Save WAV or MP3 with a studio-quality finish." },
    ],
    shots: ["drums", "timeline", "mixer"],
    metaDescription:
      "SYNCLAB for beatmakers: MPC-style pad sampler, drum machine, song arranger and export in your browser.",
  },
  djs: {
    title: "SyncLab for DJs and Live Performers",
    eyebrow: "For DJs and live performers",
    headline: "Decks, loops and live instruments in one place",
    subheadline:
      "Mix on two decks, loop yourself live and play synths and drums from your controller.",
    features: [
      {
        title: "DJ Decks",
        text: "Two decks with gain, EQ, filter, sync, crossfader and club sample pads.",
      },
      { title: "Live Looper and Live View", text: "Build loops on the fly and perform them." },
      {
        title: "MIDI controllers",
        text: "Play pads and keys from your own gear, with learnable controls.",
      },
      { title: "Tape and CD recorder", text: "Record your set to a reel, cassette or CD image." },
    ],
    shots: ["dj-decks", "drums", "mixer"],
    metaDescription:
      "SYNCLAB for DJs and live performers: two decks, live looping, MIDI control and set recording in your browser.",
  },
};

/** App store links. Empty until the apps exist, so the buttons stay hidden. */
export const STORE_LINKS = { appStore: "", googlePlay: "" } as const;
