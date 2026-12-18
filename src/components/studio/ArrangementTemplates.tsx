import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useStudioFields } from "@/lib/synclab/store";
import { stepsPerBar } from "@/lib/synclab/timebase";
import {
  ARRANGEMENT_TEMPLATE_SCOPE as SCOPE,
  captureArrangement,
  type ArrangementTemplate,
} from "@/lib/synclab/arrangement-template";
import { savedWhere, useMyPresets, withMyPreset, writeMyPresets } from "@/lib/synclab/my-presets";

const FIELDS = ["tracks", "sections", "transport", "applyArrangementTemplate"] as const;
export function ArrangementTemplates() {
  const { tracks, sections, transport, applyArrangementTemplate } = useStudioFields(FIELDS);
  const templates = useMyPresets<ArrangementTemplate>(SCOPE);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!name.trim() || busy || !sections.length) return;
    setBusy(true);
    try {
      const next = withMyPreset(
        templates,
        name,
        captureArrangement(tracks, sections, transport, stepsPerBar()),
        crypto.randomUUID(),
      );
      const where = await writeMyPresets(SCOPE, next);
      (where === "visit" ? toast.error : toast.success)(
        `Arrangement template “${name.trim()}” saved`,
        { description: savedWhere(where) },
      );
      if (where !== "visit") setNaming(false);
    } catch {
      toast.error("Could not save the arrangement template. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const chosen = templates.find((t) => t.id === selected);
  return (
    <div className="mt-3 space-y-2 rounded-md border border-border bg-background p-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="outline"
          className="min-h-11"
          disabled={!sections.length || busy}
          onClick={() => setNaming(!naming)}
        >
          Save arrangement template
        </Button>
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger aria-label="My arrangement templates" className="min-h-11 w-60 max-w-full">
            <SelectValue placeholder="My arrangement templates" />
          </SelectTrigger>
          <SelectContent>
            {templates.length ? (
              templates.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.name}
                </SelectItem>
              ))
            ) : (
              <SelectItem value="empty" disabled>
                No saved arrangements yet
              </SelectItem>
            )}
          </SelectContent>
        </Select>
        <Button
          variant="secondary"
          className="min-h-11"
          disabled={!chosen || busy}
          onClick={() => {
            if (chosen) applyArrangementTemplate(chosen.data);
          }}
        >
          Apply template
        </Button>
      </div>
      {naming && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
        >
          <input
            aria-label="Arrangement template name"
            placeholder="Name your arrangement"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="min-h-11 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm text-foreground"
          />
          <Button type="submit" className="min-h-11" disabled={!name.trim() || busy}>
            {busy ? "Saving…" : "Save template"}
          </Button>
        </form>
      )}
      <p className="text-xs text-muted-foreground">
        Keeps part names, lengths, track ON/OFF choices, bridge pitch and fades—not sounds or
        recordings. Apply replaces the current part layout; Undo brings it back. Tracks match by
        name, then musical role. Save your song separately to keep its music.
      </p>
    </div>
  );
}
