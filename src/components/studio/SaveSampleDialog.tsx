import { useState } from "react";
import { FolderPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { blobFromUrl, saveToLibrary, type LibraryLocation } from "@/lib/synclab/library";
import { SAMPLE_FOLDERS, sampleFolderFor } from "@/lib/synclab/sample-folders";

/** Category chips shared by every place a sample is filed into My Library. */
export function SampleFolderChips({
  value,
  onChange,
  compact = false,
}: {
  value: string;
  onChange: (folder: string) => void;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Category folder">
      {SAMPLE_FOLDERS.map((f) => (
        <button
          key={f}
          type="button"
          role="radio"
          aria-checked={value === f}
          onClick={() => onChange(f)}
          className={`rounded-md border ${compact ? "px-1.5 py-1 text-[10px]" : "min-h-11 px-3 text-sm"} ${value === f ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
        >
          {f}
        </button>
      ))}
    </div>
  );
}

/** Name a sample you loaded or recorded and file it in a category folder of My Library. */
export function SaveSampleDialog({
  sample,
  label = "Save to library",
  className = "",
}: {
  sample: { name: string; url: string; duration?: number; peaks?: number[] } | null | undefined;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [folder, setFolder] = useState("");
  const [location, setLocation] = useState<LibraryLocation>("cloud");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!sample) return;
    setBusy(true);
    try {
      const audio = await blobFromUrl(sample.url);
      const title = name.trim() || sample.name;
      const into = folder.trim() || sampleFolderFor(title);
      await saveToLibrary({
        kind: "sample",
        folder: into,
        name: title,
        data: { duration: sample.duration, peaks: sample.peaks },
        audio,
        location,
      });
      toast.success(`Saved "${title}"`, {
        description: `My Library › Samples › ${into} (${location === "cloud" ? "your account" : "this device"})`,
      });
      setOpen(false);
    } catch (e) {
      toast.error("Could not save the sample", {
        description: e instanceof Error ? e.message : "Try again.",
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o && sample) {
          setName(sample.name);
          setFolder(sampleFolderFor(sample.name));
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline" className={`min-h-12 gap-2 px-4 ${className}`} disabled={!sample}>
          <FolderPlus className="size-4 shrink-0" /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Save sample to My Library</DialogTitle>
          <DialogDescription>
            Name it and pick a category folder. You'll find it under Files → My Library → Samples.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <label className="grid gap-1 text-sm">
            <span className="text-muted-foreground">Name</span>
            <input
              className="min-h-11 rounded-md border border-border bg-background px-3 text-foreground"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
            />
          </label>
          <div className="grid gap-1 text-sm">
            <span className="text-muted-foreground">Category folder</span>
            <SampleFolderChips value={folder} onChange={setFolder} />
            <input
              className="min-h-11 rounded-md border border-border bg-background px-3 text-foreground"
              aria-label="Folder name"
              placeholder="…or type your own folder"
              maxLength={40}
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
            />
          </div>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Where to save">
            {(["cloud", "device"] as const).map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={location === l}
                onClick={() => setLocation(l)}
                className={`min-h-11 rounded-md border px-3 text-sm ${location === l ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}
              >
                {l === "cloud" ? "My account" : "This device only"}
              </button>
            ))}
          </div>
          <Button className="min-h-12" disabled={busy || !sample} onClick={() => void save()}>
            {busy ? "Saving…" : "Save sample"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
