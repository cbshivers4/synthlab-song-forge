import { useState } from "react";
import { AudioLines, Cable, Disc3, Mic, Music2, Piano, Plus } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuSub, DropdownMenuSubContent,
  DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useStudioFields, type useStudio } from "@/lib/synclab/store";
import { INSTRUMENTS, SYNTH_PRESETS } from "@/lib/synclab/presets";
import { openTrackSettings } from "./TrackSettingsDialog";
import { EffectScroll } from "./EffectScroll";

type AddTrack = ReturnType<typeof useStudio>["addTrack"];

/** Add exactly the instrument the user picked; never substitute a category's first preset. */
export function addInstrumentTrack(addTrack: AddTrack, name: string): string {
  return addTrack("instrument", name.toUpperCase(), name === "Touch Synth" ? "Cybotron Lead" : name, { keepPanel: true });
}

/** Use the existing factory libraries; Touch Synth is identified by its channel name. */
export const TRACK_INSTRUMENT_GROUPS = [
  ...INSTRUMENTS,
  ...[
    { category: "GUITAR", factoryCategory: "Guitar" },
    { category: "MODULAR TECH", factoryCategory: "Modular Tech" },
    { category: "GRANULAR SYNTH", factoryCategory: "Granular" },
  ].map(({ category, factoryCategory }) => ({
    category,
    items: SYNTH_PRESETS.filter((preset) => preset.category === factoryCategory).map((preset) => preset.name),
  })),
  { category: "TOUCH SYNTH", items: ["Touch Synth"] },
];

/** Channel types without a software-instrument preset. Instruments always use the picker. */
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

export function instrumentGroupsForSearch(search: string) {
  const query = search.trim().toLowerCase();
  return TRACK_INSTRUMENT_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((name) => `${group.category} ${name}`.toLowerCase().includes(query)),
  })).filter((group) => group.items.length > 0);
}

/** Shared list: opening or searching it never creates a track. */
export function TrackChoiceList({ onDone }: { onDone: () => void }) {
  const { addTrack } = useStudioFields(["addTrack"]);
  const [search, setSearch] = useState("");
  const groups = instrumentGroupsForSearch(search);
  return (
    <div className="pz-add-track space-y-3">
      <p className="text-sm font-semibold text-foreground">
        Pick a sound below. Nothing is added until you choose.
      </p>
      <Input
        aria-label="Search instruments"
        placeholder="Search instruments or sounds…"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {!search.trim() && (
        <section aria-label="Other track types">
          <h3 className="px-2 py-1 font-display text-sm font-bold text-primary">
            Other track types
          </h3>
          <div className="pz-add-track-grid grid grid-cols-2 gap-2 sm:grid-cols-3">
            {TRACK_CHOICES.map(({ label, short, icon: Icon, add }) => (
              <Button
                key={label}
                variant="outline"
                aria-label={`Add ${label}`}
                onClick={() => {
                  add(addTrack);
                  onDone();
                }}
              >
                <Icon className="size-4 shrink-0" /> {short}
              </Button>
            ))}
          </div>
        </section>
      )}
      <h2 className="font-display text-base font-bold text-foreground">Choose an instrument</h2>
      {groups.map((group) => (
        <section key={group.category} aria-label={group.category}>
          <h3 className="px-2 py-1 font-display text-sm font-bold text-primary">
            {group.category}
          </h3>
          <div className="pz-add-track-grid grid grid-cols-2 gap-2 sm:grid-cols-3">
            {group.items.map((name) => (
              <Button
                key={name}
                variant="outline"
                className="h-auto min-h-11 whitespace-normal text-sm font-semibold"
                aria-label={`Add instrument ${name}`}
                onClick={() => {
                  addInstrumentTrack(addTrack, name);
                  onDone();
                }}
              >
                {name}
              </Button>
            ))}
          </div>
        </section>
      ))}
      {groups.length === 0 && (
        <p className="text-sm text-foreground">No instruments match. Try another name.</p>
      )}
    </div>
  );
}

export function AddInstrumentDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[80%] flex-col sm:max-w-3xl"
        data-keep-timeline-selection
      >
        <DialogHeader>
          <DialogTitle>Choose an instrument</DialogTitle>
          <DialogDescription>
            Choose the exact sound for your new timeline track, or select another track type.
          </DialogDescription>
        </DialogHeader>
        {open && (
          <EffectScroll label="Scroll instrument choices">
            <TrackChoiceList onDone={() => onOpenChange(false)} />
          </EffectScroll>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function AddTrackMenu({ size = "default" }: { size?: "default" | "sm" }) {
  const { addTrack } = useStudioFields(["addTrack"]);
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
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel>New channel</DropdownMenuLabel>
        {TRACK_CHOICES.map(({ label, icon: Icon, add }) => (
          <DropdownMenuItem key={label} onClick={() => add(addTrack)}>
            <Icon className="size-4" /> {label}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Choose an instrument</DropdownMenuLabel>
        {TRACK_INSTRUMENT_GROUPS.map((group) => (
          <DropdownMenuSub key={group.category}>
            <DropdownMenuSubTrigger>
              <Music2 className="size-4" /> {group.category}
            </DropdownMenuSubTrigger>
            <DropdownMenuSubContent className="w-72">
              <DropdownMenuLabel>{group.category}</DropdownMenuLabel>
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
