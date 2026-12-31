import {
  AudioLines,
  Cable,
  Disc3,
  Guitar,
  Mic,
  Music2,
  Piano,
  Plus,
  Sparkles,
  Waves,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useStudio } from "@/lib/synclab/store";
import { INSTRUMENTS } from "@/lib/synclab/presets";
import { openTrackSettings } from "@/components/studio/TrackSettingsDialog";

type AddTrack = ReturnType<typeof useStudio>["addTrack"];

/** Add exactly the instrument the user picked; never substitute a category's first preset. */
export function addInstrumentTrack(addTrack: AddTrack, name: string): string {
  return addTrack("instrument", name.toUpperCase(), name, { keepPanel: true });
}

/** Every kind of channel that can be added; the computer menu and the phone sheet list the same ones. */
export const TRACK_CHOICES: readonly {
  label: string;
  short: string;
  icon: typeof Mic;
  add: (addTrack: AddTrack) => void;
}[] = [
  {
    label: "Audio — mic, guitar, line in",
    short: "Audio / mic",
    icon: Mic,
    add: (add) => add("audio", "AUDIO", undefined, { keepPanel: true }),
  },
  {
    label: "Sync 4 Synth — software synth",
    short: "Sync 4 Synth",
    icon: Music2,
    add: (add) => add("instrument", "SYNC 4 SYNTH", "Cybotron Lead", { keepPanel: true }),
  },
  {
    label: "Acid bass — TD-3 style, with notes",
    short: "Acid bass",
    icon: Waves,
    add: (add) => add("instrument", "ACID BASS", "TD-3 Acid Saw", { keepPanel: true }),
  },
  {
    label: "Poly synth — chords, with notes",
    short: "Poly synth",
    icon: Piano,
    add: (add) => add("instrument", "POLY SYNTH", "Poly Synth Brass", { keepPanel: true }),
  },
  {
    label: "Modular Tech Synth — patch cables",
    short: "Modular Tech",
    icon: Waves,
    add: (add) => add("instrument", "MODULAR TECH", "Modular Tech Empty Rack", { keepPanel: true }),
  },
  {
    label: "Granular Synth — grain clouds, your samples",
    short: "Granular synth",
    icon: Sparkles,
    add: (add) => add("instrument", "GRANULAR SYNTH", "Granular Glass Cloud", { keepPanel: true }),
  },
  {
    label: "Guitar — acoustic, electric and bass, playable neck",
    short: "Guitar",
    icon: Guitar,
    add: (add) => add("instrument", "GUITAR", "Guitar Steel Acoustic", { keepPanel: true }),
  },
  {
    label: "Drum machine",
    short: "Drum machine",
    icon: Disc3,
    add: (add) => add("drum", "DRUM MACHINE", undefined, { keepPanel: true }),
  },
  {
    label: "Pad Sampler — 16 pads, chop and sequence",
    short: "Pad Sampler",
    icon: AudioLines,
    add: (add) => add("sampler", "PAD SAMPLER", undefined, { keepPanel: true }),
  },
  {
    label: "MIDI channel",
    short: "MIDI channel",
    icon: Piano,
    add: (add) => add("midi", "MIDI", "Deep Keys", { keepPanel: true }),
  },
  {
    label: "External MIDI instrument — hardware synth",
    short: "Hardware synth",
    icon: Cable,
    add: (add) => {
      const id = add("midi", "EXT SYNTH", "Deep Keys", { keepPanel: true });
      if (id) window.setTimeout(() => openTrackSettings(id), 50);
    },
  },
];

export function AddTrackMenu({ size = "default" }: { size?: "default" | "sm" }) {
  const { addTrack } = useStudio();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size={size}
          aria-label="Add track"
          className="glow font-display font-semibold tracking-wide"
        >
          <Plus className="size-4" /> ADD TRACK
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel className="label-xs">New channel</DropdownMenuLabel>
        {TRACK_CHOICES.map(({ label, icon: Icon, add }) => (
          <DropdownMenuItem key={label} onClick={() => add(addTrack)}>
            <Icon className="size-4" /> {label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="label-xs">Choose an instrument</DropdownMenuLabel>
        {INSTRUMENTS.map((group) => (
          <DropdownMenuSub key={group.category}>
            <DropdownMenuSubTrigger>
              <Music2 className="size-4" /> {group.category}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-72">
              <DropdownMenuLabel className="label-xs">{group.category}</DropdownMenuLabel>
              {group.items.map((name) => (
                <DropdownMenuItem key={name} onClick={() => addInstrumentTrack(addTrack, name)}>
                  <Music2 className="size-4" /> {name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuSubContent>
          </DropdownMenuSub>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
