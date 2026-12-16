import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Radio, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PLACE_TYPES } from "@/lib/geo/campaigns";
import { beaconProblems } from "@/lib/geo/proximity";
import { Pick } from "./Pick";
import { beaconsQuery, type Beacon, type Campaign } from "./geo-queries";

const NONE = "none";
const PROXIMITY = [
  { value: "immediate", label: "Touching distance (under 1 m)" },
  { value: "near", label: "Near (a few metres)" },
  { value: "far", label: "In the room (10 m or more)" },
] as const;
const PROTOCOLS = [
  { value: "ibeacon", label: "iBeacon" },
  { value: "eddystone", label: "Eddystone-UID" },
] as const;

interface Draft {
  id: string | null;
  name: string;
  protocol: string;
  beacon_uuid: string;
  major: string;
  minor: string;
  place_name: string;
  place_type: string;
  campaign_id: string;
  proximity: string;
  active: boolean;
}
const EMPTY: Draft = {
  id: null,
  name: "",
  protocol: "ibeacon",
  beacon_uuid: "",
  major: "1",
  minor: "1",
  place_name: "",
  place_type: PLACE_TYPES[0],
  campaign_id: NONE,
  proximity: "near",
  active: true,
};

export function BeaconsTab({ campaigns }: { campaigns: Campaign[] }) {
  const qc = useQueryClient();
  const { data: beacons = [], isLoading } = useQuery(beaconsQuery);
  const [draft, setDraft] = useState<Draft | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: beaconsQuery.queryKey });

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      if (!d.name.trim()) throw new Error("Name the beacon.");
      const major = Number(d.major);
      const minor = Number(d.minor);
      const problems = beaconProblems({ beacon_uuid: d.beacon_uuid, major, minor });
      if (problems[0]) throw new Error(problems[0]);
      const row = {
        name: d.name.trim(),
        protocol: d.protocol,
        beacon_uuid: d.beacon_uuid.trim().toUpperCase(),
        major,
        minor,
        place_name: d.place_name.trim(),
        place_type: d.place_type,
        campaign_id: d.campaign_id === NONE ? null : d.campaign_id,
        proximity: d.proximity,
        active: d.active,
      };
      const { error } = d.id
        ? await supabase.from("geo_beacons").update(row).eq("id", d.id)
        : await supabase.from("geo_beacons").insert(row);
      if (error) {
        throw new Error(
          error.code === "23505"
            ? "That beacon is already registered."
            : "The beacon could not be saved.",
        );
      }
    },
    onSuccess: () => {
      toast.success("Beacon saved");
      setDraft(null);
      void refresh();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The beacon could not be saved."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("geo_beacons").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Beacon removed");
      void refresh();
    },
    onError: () => toast.error("The beacon could not be removed. Try again."),
  });

  const edit = (b: Beacon) =>
    setDraft({
      id: b.id,
      name: b.name,
      protocol: b.protocol,
      beacon_uuid: b.beacon_uuid,
      major: String(b.major),
      minor: String(b.minor),
      place_name: b.place_name,
      place_type: b.place_type || PLACE_TYPES[0],
      campaign_id: b.campaign_id ?? NONE,
      proximity: b.proximity,
      active: b.active,
    });

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h2 className="font-display text-base font-bold">Bluetooth beacons</h2>
          <p className="text-sm text-muted-foreground">
            Register beacon devices and tie each one to a place and a campaign.
          </p>
        </div>
        <Button size="sm" onClick={() => setDraft(EMPTY)}>
          <Plus className="size-4" />
          Register beacon
        </Button>
      </div>

      <div role="note" className="mt-4 rounded-lg border border-border bg-muted/40 p-4 text-sm">
        <p className="font-semibold">Not detecting yet — this is preparation.</p>
        <p className="mt-1 text-muted-foreground">
          A web browser cannot scan for beacons in the background, and iPhone and iPad browsers
          cannot use Bluetooth at all. Detection needs a SYNCLAB phone app for iPhone and Android
          plus the physical beacon devices, and it will only ever reach people who installed the app
          and turned Bluetooth offers on. Nothing here sends a message to a nearby phone. Until
          then, put a campaign QR code next to the beacon's spot: that works today.
        </p>
      </div>

      {isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">Loading beacons…</p>
      ) : beacons.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          No beacons registered.
        </div>
      ) : (
        <ul className="mt-5 grid gap-3 lg:grid-cols-2">
          {beacons.map((b) => (
            <li
              key={b.id}
              data-testid="beacon-card"
              className="rounded-lg border border-border bg-card p-4"
            >
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-bold">
                    <Radio className="mr-1 inline size-4 text-primary" />
                    {b.name}
                  </h3>
                  <p className="truncate text-xs text-muted-foreground">
                    {[b.place_name, b.place_type].filter(Boolean).join(" · ") || "No place set"}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">
                  {b.active ? "Registered" : "Switched off"}
                </span>
              </div>
              <p className="mt-2 break-all font-mono text-[11px] text-muted-foreground">
                {b.protocol === "ibeacon" ? "iBeacon" : "Eddystone"} {b.beacon_uuid} · {b.major}/
                {b.minor}
              </p>
              <p className="mt-1 text-xs">
                Campaign: {campaigns.find((c) => c.id === b.campaign_id)?.name ?? "None"} · Range:{" "}
                {PROXIMITY.find((p) => p.value === b.proximity)?.label ?? b.proximity}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Interactions: none can be recorded until the phone app exists.
              </p>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => edit(b)}>
                  <Pencil className="size-4" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  aria-label={`Remove ${b.name}`}
                  onClick={() => remove.mutate(b.id)}
                >
                  <Trash2 className="size-4" />
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {draft && (
        <Dialog open onOpenChange={(o) => !o && setDraft(null)}>
          <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{draft.id ? "Edit beacon" : "Register beacon"}</DialogTitle>
              <DialogDescription>
                The ID, major and minor are shown in the beacon maker's setup app.
              </DialogDescription>
            </DialogHeader>
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(draft);
              }}
            >
              <div className="grid gap-1.5">
                <Label htmlFor="bc-name" className="text-xs font-semibold">
                  Beacon name
                </Label>
                <Input
                  id="bc-name"
                  value={draft.name}
                  maxLength={80}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  placeholder="Front counter"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
                <div className="grid gap-1.5">
                  <Label className="text-xs font-semibold">Type</Label>
                  <Pick
                    label="Beacon type"
                    value={draft.protocol}
                    options={PROTOCOLS}
                    onChange={(v) => setDraft({ ...draft, protocol: v })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="bc-uuid" className="text-xs font-semibold">
                    Beacon ID (UUID)
                  </Label>
                  <Input
                    id="bc-uuid"
                    value={draft.beacon_uuid}
                    onChange={(e) => setDraft({ ...draft, beacon_uuid: e.target.value })}
                    placeholder="E2C56DB5-DFFB-48D2-B060-D0F5A71096E0"
                    className="font-mono text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="grid gap-1.5">
                  <Label htmlFor="bc-major" className="text-xs font-semibold">
                    Major
                  </Label>
                  <Input
                    id="bc-major"
                    inputMode="numeric"
                    value={draft.major}
                    onChange={(e) => setDraft({ ...draft, major: e.target.value })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="bc-minor" className="text-xs font-semibold">
                    Minor
                  </Label>
                  <Input
                    id="bc-minor"
                    inputMode="numeric"
                    value={draft.minor}
                    onChange={(e) => setDraft({ ...draft, minor: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="bc-place" className="text-xs font-semibold">
                    Place name
                  </Label>
                  <Input
                    id="bc-place"
                    value={draft.place_name}
                    maxLength={120}
                    onChange={(e) => setDraft({ ...draft, place_name: e.target.value })}
                    placeholder="Motor City Guitar"
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs font-semibold">Kind of place</Label>
                  <Pick
                    label="Kind of place"
                    value={draft.place_type}
                    options={PLACE_TYPES.map((p) => ({ value: p, label: p }))}
                    onChange={(v) => setDraft({ ...draft, place_type: v })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs font-semibold">Campaign</Label>
                  <Pick
                    label="Campaign"
                    value={draft.campaign_id}
                    options={[
                      { value: NONE, label: "None" },
                      ...campaigns.map((c) => ({ value: c.id, label: c.name })),
                    ]}
                    onChange={(v) => setDraft({ ...draft, campaign_id: v })}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label className="text-xs font-semibold">Detection range</Label>
                  <Pick
                    label="Detection range"
                    value={draft.proximity}
                    options={PROXIMITY}
                    onChange={(v) => setDraft({ ...draft, proximity: v })}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={draft.active}
                  onCheckedChange={(on) => setDraft({ ...draft, active: on })}
                />
                Use this beacon when the phone app is available
              </label>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  Save beacon
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
