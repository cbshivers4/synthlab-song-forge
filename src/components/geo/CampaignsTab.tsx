import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Pause,
  Pencil,
  Play,
  Plus,
  QrCode,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { Textarea } from "@/components/ui/textarea";
import { AUDIENCES } from "@/lib/geo/audiences";
import {
  AUDIENCE_IDS,
  AUDIENCE_LABELS,
  GOAL_KINDS,
  GOAL_LABELS,
  PLACE_TYPES,
  RADII_MILES,
  SLUG_PATTERN,
  STATUSES,
  campaignUrl,
  dollars,
  isAudience,
  liveNote,
  slugify,
  zonesCsv,
  type AudienceId,
  type CampaignStatus,
  type GoalKind,
  type Zone,
} from "@/lib/geo/campaigns";
import { findPlace } from "@/utils/geo-marketing.functions";
import { Pick } from "./Pick";
import { campaignsQuery, saveFile, type Campaign } from "./geo-queries";

const STATUS_LABEL: Record<CampaignStatus, string> = {
  draft: "Draft",
  active: "Active",
  paused: "Paused",
  ended: "Ended",
};
const STATUS_TONE: Record<string, string> = {
  active: "bg-primary/20 text-primary",
  paused: "bg-accent text-accent-foreground",
  draft: "bg-muted text-muted-foreground",
  ended: "bg-muted text-muted-foreground",
};
const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

interface Draft {
  id: string | null;
  name: string;
  slug: string;
  status: CampaignStatus;
  audience: AudienceId;
  headline: string;
  subheadline: string;
  placeTypes: string[];
  zones: Zone[];
  startsOn: string;
  endsOn: string;
  budget: string;
  goalKind: GoalKind;
  goalTarget: string;
  notes: string;
}

const EMPTY: Draft = {
  id: null,
  name: "",
  slug: "",
  status: "draft",
  audience: "producers",
  headline: "",
  subheadline: "",
  placeTypes: [],
  zones: [],
  startsOn: "",
  endsOn: "",
  budget: "",
  goalKind: "signups",
  goalTarget: "",
  notes: "",
};

const toDraft = (c: Campaign): Draft => ({
  id: c.id,
  name: c.name,
  slug: c.slug,
  status: (STATUSES as readonly string[]).includes(c.status)
    ? (c.status as CampaignStatus)
    : "draft",
  audience: isAudience(c.audience) ? c.audience : "producers",
  headline: c.headline,
  subheadline: c.subheadline,
  placeTypes: c.place_types,
  zones: c.zones,
  startsOn: c.starts_on ?? "",
  endsOn: c.ends_on ?? "",
  budget: c.budget_cents ? String(c.budget_cents / 100) : "",
  goalKind: (GOAL_KINDS as readonly string[]).includes(c.goal_kind)
    ? (c.goal_kind as GoalKind)
    : "signups",
  goalTarget: c.goal_target ? String(c.goal_target) : "",
  notes: c.notes,
});

export function CampaignsTab({ campaigns }: { campaigns: Campaign[] }) {
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [qrFor, setQrFor] = useState<Campaign | null>(null);
  const [deleting, setDeleting] = useState<Campaign | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["geo"] });

  const setStatus = useMutation({
    mutationFn: async (v: { id: string; status: CampaignStatus }) => {
      const { error } = await supabase
        .from("geo_campaigns")
        .update({ status: v.status })
        .eq("id", v.id);
      if (error) throw error;
      return v.status;
    },
    onSuccess: (status) => {
      toast.success(status === "active" ? "Campaign activated" : "Campaign paused");
      void refresh();
    },
    onError: () => toast.error("The campaign could not be changed. Try again."),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("geo_campaigns").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Campaign deleted");
      setDeleting(null);
      void refresh();
    },
    onError: () => toast.error("The campaign could not be deleted. Try again."),
  });

  const exportZones = () => {
    saveFile("synclab-campaign-zones.csv", new Blob([zonesCsv(campaigns)], { type: "text/csv" }));
  };

  return (
    <section>
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto">
          <h2 className="font-display text-base font-bold">Campaigns</h2>
          <p className="text-sm text-muted-foreground">
            Each campaign has its own promo page link and QR code. Visits are counted while it is
            active.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={exportZones}
          disabled={!campaigns.some((c) => c.zones.length)}
        >
          <Download className="size-4" />
          Export zones for ads
        </Button>
        <Button size="sm" onClick={() => setDraft(EMPTY)}>
          <Plus className="size-4" />
          New campaign
        </Button>
      </div>

      {campaigns.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-border p-10 text-center">
          <p className="text-sm font-semibold">No campaigns yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Create one to get a promo page link and a QR code you can print for a store, studio or
            event.
          </p>
          <Button className="mt-4" onClick={() => setDraft(EMPTY)}>
            <Plus className="size-4" />
            New campaign
          </Button>
        </div>
      ) : (
        <ul className="mt-5 grid gap-4 lg:grid-cols-2">
          {campaigns.map((c) => {
            const note = liveNote(c, today());
            return (
              <li
                key={c.id}
                data-testid="campaign-card"
                className="rounded-lg border border-border bg-card p-4"
              >
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold">{c.name}</h3>
                    <p className="truncate text-xs text-muted-foreground">
                      {AUDIENCES[isAudience(c.audience) ? c.audience : "producers"].title}
                    </p>
                  </div>
                  <span
                    data-testid="campaign-status"
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_TONE[c.status] ?? STATUS_TONE["draft"]}`}
                  >
                    {STATUS_LABEL[c.status as CampaignStatus] ?? c.status}
                  </span>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  <dt className="text-muted-foreground">Dates</dt>
                  <dd>
                    {c.starts_on || c.ends_on
                      ? `${c.starts_on ?? "now"} → ${c.ends_on ?? "open"}`
                      : "No dates set"}
                    {note && <span className="ml-1 text-destructive">({note}: not counting)</span>}
                  </dd>
                  <dt className="text-muted-foreground">Budget</dt>
                  <dd>{c.budget_cents ? dollars(c.budget_cents) : "Not set"}</dd>
                  <dt className="text-muted-foreground">Goal</dt>
                  <dd>
                    {c.goal_target
                      ? `${c.goal_target} ${GOAL_LABELS[(c.goal_kind as GoalKind) in GOAL_LABELS ? (c.goal_kind as GoalKind) : "signups"].toLowerCase()}`
                      : "Not set"}
                  </dd>
                  <dt className="text-muted-foreground">Places</dt>
                  <dd>{c.place_types.length ? c.place_types.join(", ") : "Any"}</dd>
                  <dt className="text-muted-foreground">Zones</dt>
                  <dd>
                    {c.zones.length
                      ? c.zones
                          .map((z) => `${z.label.split(",")[0]} (${z.radiusMiles} mi)`)
                          .join("; ")
                      : "None"}
                  </dd>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  {c.status === "active" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setStatus.mutate({ id: c.id, status: "paused" })}
                    >
                      <Pause className="size-4" />
                      Pause
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      onClick={() => setStatus.mutate({ id: c.id, status: "active" })}
                    >
                      <Play className="size-4" />
                      Activate
                    </Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => setQrFor(c)}>
                    <QrCode className="size-4" />
                    QR code
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setDraft(toDraft(c))}>
                    <Pencil className="size-4" />
                    Edit
                  </Button>
                  <Button asChild size="sm" variant="ghost">
                    <a href={`/go/${c.slug}`} target="_blank" rel="noreferrer">
                      <ExternalLink className="size-4" />
                      Open page
                    </a>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    aria-label={`Delete ${c.name}`}
                    onClick={() => setDeleting(c)}
                  >
                    <Trash2 className="size-4" />
                    Delete
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {draft && (
        <CampaignForm
          initial={draft}
          onClose={() => setDraft(null)}
          onSaved={() => {
            setDraft(null);
            void refresh();
          }}
        />
      )}
      {qrFor && <QrDialog campaign={qrFor} onClose={() => setQrFor(null)} />}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleting?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Its link and QR code stop counting and its recorded visits are removed from Analytics.
              Printed QR codes will open a general SYNCLAB page instead. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep campaign</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleting && remove.mutate(deleting.id)}
            >
              Delete campaign
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={htmlFor} className="text-xs font-semibold">
        {label}
      </Label>
      {children}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function CampaignForm({
  initial,
  onClose,
  onSaved,
}: {
  initial: Draft;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [d, setD] = useState<Draft>(initial);
  const [slugTouched, setSlugTouched] = useState(!!initial.id);
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }));

  const save = useMutation({
    mutationFn: async () => {
      const name = d.name.trim();
      if (!name) throw new Error("Give the campaign a name.");
      if (!SLUG_PATTERN.test(d.slug)) {
        throw new Error("The link code needs 3 to 48 lowercase letters, numbers or dashes.");
      }
      if (d.startsOn && d.endsOn && d.endsOn < d.startsOn)
        throw new Error("The end date is before the start date.");
      const budget = d.budget.trim() ? Number(d.budget) : 0;
      if (!Number.isFinite(budget) || budget < 0) throw new Error("The budget must be a number.");
      const goal = d.goalTarget.trim() ? Number(d.goalTarget) : 0;
      if (!Number.isInteger(goal) || goal < 0) throw new Error("The goal must be a whole number.");
      const row = {
        name,
        slug: d.slug,
        status: d.status,
        audience: d.audience,
        headline: d.headline.trim(),
        subheadline: d.subheadline.trim(),
        place_types: d.placeTypes,
        zones: d.zones as unknown as NonNullable<Json>,
        starts_on: d.startsOn || null,
        ends_on: d.endsOn || null,
        budget_cents: Math.round(budget * 100),
        goal_kind: d.goalKind,
        goal_target: goal,
        notes: d.notes.trim(),
      };
      const { error } = d.id
        ? await supabase.from("geo_campaigns").update(row).eq("id", d.id)
        : await supabase.from("geo_campaigns").insert(row);
      if (error) {
        console.error("Geo campaign save failed", error);
        throw new Error(
          error.code === "23505"
            ? "Another campaign already uses that link code."
            : error.code === "42501" || error.code === "PGRST301"
              ? "Not saved: your sign-in has expired. Sign out, sign back in as the founder and try again."
              : `The campaign could not be saved (${error.message || "no connection"}).`,
        );
      }
    },
    onSuccess: () => {
      toast.success(d.id ? "Campaign saved" : "Campaign created");
      onSaved();
    },
    onError: (e) =>
      toast.error(e instanceof Error ? e.message : "The campaign could not be saved."),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{d.id ? "Edit campaign" : "New campaign"}</DialogTitle>
          <DialogDescription>
            Sets up the promo page, the places you are targeting and what you want from it.
          </DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Campaign name" htmlFor="geo-name">
              <Input
                id="geo-name"
                value={d.name}
                maxLength={80}
                onChange={(e) => {
                  const name = e.target.value;
                  setD((p) => ({ ...p, name, slug: slugTouched ? p.slug : slugify(name) }));
                }}
                placeholder="Detroit music stores, spring"
              />
            </Field>
            <Field
              label="Link code"
              htmlFor="geo-slug"
              hint={
                d.id
                  ? "Fixed, so printed QR codes keep working."
                  : `synclabsapp.com/go/${d.slug || "your-code"}`
              }
            >
              <Input
                id="geo-slug"
                value={d.slug}
                disabled={!!d.id}
                maxLength={48}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                }}
              />
            </Field>
            <Field label="Promo page">
              <Pick
                label="Promo page"
                value={d.audience}
                options={AUDIENCE_IDS.map((id) => ({ value: id, label: AUDIENCE_LABELS[id] }))}
                onChange={(v) => set("audience", v)}
              />
            </Field>
            <Field label="Status">
              <Pick
                label="Status"
                value={d.status}
                options={STATUSES.map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
                onChange={(v) => set("status", v)}
              />
            </Field>
          </div>

          <Field
            label="Headline (optional)"
            htmlFor="geo-headline"
            hint={`Leave empty to use: "${AUDIENCES[d.audience].headline}"`}
          >
            <Input
              id="geo-headline"
              value={d.headline}
              maxLength={90}
              onChange={(e) => set("headline", e.target.value)}
            />
          </Field>
          <Field label="Intro (optional)" htmlFor="geo-sub">
            <Textarea
              id="geo-sub"
              rows={2}
              value={d.subheadline}
              maxLength={240}
              onChange={(e) => set("subheadline", e.target.value)}
            />
          </Field>

          <fieldset className="grid gap-2">
            <legend className="text-xs font-semibold">Places you are targeting</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {PLACE_TYPES.map((p) => (
                <label key={p} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={d.placeTypes.includes(p)}
                    onCheckedChange={(on) =>
                      set(
                        "placeTypes",
                        on ? [...d.placeTypes, p] : d.placeTypes.filter((x) => x !== p),
                      )
                    }
                  />
                  {p}
                </label>
              ))}
            </div>
          </fieldset>

          <ZoneEditor zones={d.zones} onChange={(z) => set("zones", z)} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Start date" htmlFor="geo-start">
              <Input
                id="geo-start"
                type="date"
                value={d.startsOn}
                onChange={(e) => set("startsOn", e.target.value)}
              />
            </Field>
            <Field label="End date" htmlFor="geo-end">
              <Input
                id="geo-end"
                type="date"
                value={d.endsOn}
                onChange={(e) => set("endsOn", e.target.value)}
              />
            </Field>
            <Field
              label="Advertising budget (USD)"
              htmlFor="geo-budget"
              hint="For your own planning. SYNCLAB does not spend it."
            >
              <Input
                id="geo-budget"
                inputMode="decimal"
                value={d.budget}
                onChange={(e) => set("budget", e.target.value)}
                placeholder="500"
              />
            </Field>
            <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
              <Field label="Goal">
                <Pick
                  label="Goal"
                  value={d.goalKind}
                  options={GOAL_KINDS.map((g) => ({ value: g, label: GOAL_LABELS[g] }))}
                  onChange={(v) => set("goalKind", v)}
                />
              </Field>
              <Field label="Target" htmlFor="geo-goal">
                <Input
                  id="geo-goal"
                  inputMode="numeric"
                  value={d.goalTarget}
                  onChange={(e) => set("goalTarget", e.target.value)}
                  placeholder="100"
                />
              </Field>
            </div>
          </div>
          <Field label="Notes" htmlFor="geo-notes">
            <Textarea
              id="geo-notes"
              rows={2}
              value={d.notes}
              maxLength={1000}
              onChange={(e) => set("notes", e.target.value)}
            />
          </Field>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {d.id ? "Save campaign" : "Create campaign"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const RADIUS_OPTIONS = RADII_MILES.map((r) => ({
  value: String(r),
  label: `${r} mile${r === 1 ? "" : "s"}`,
}));

function ZoneEditor({ zones, onChange }: { zones: Zone[]; onChange: (z: Zone[]) => void }) {
  const search = useServerFn(findPlace);
  const [query, setQuery] = useState("");
  const [radius, setRadius] = useState("3");
  const [manual, setManual] = useState({ label: "", lat: "", lng: "" });
  const add = (z: Omit<Zone, "id" | "radiusMiles">) =>
    onChange([...zones, { ...z, id: crypto.randomUUID(), radiusMiles: Number(radius) }]);

  const find = useMutation({
    mutationFn: (q: string) => search({ data: { query: q } }),
    onSuccess: (r) => {
      if (r.error) toast.error(r.error);
      else if (r.places.length === 0)
        toast.message("No place found. Try a city and state, or add coordinates.");
    },
    onError: () =>
      toast.error("Place search is unavailable right now. Add the zone with coordinates instead."),
  });

  const addManual = () => {
    const label = manual.label.trim();
    const hasCoords = manual.lat.trim() !== "" || manual.lng.trim() !== "";
    const lat = Number(manual.lat);
    const lng = Number(manual.lng);
    if (!label) {
      toast.error("Name the zone.");
    } else if (hasCoords && !(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) {
      toast.error("Latitude must be between -90 and 90, longitude between -180 and 180.");
    } else {
      add({ label, lat: hasCoords ? lat : null, lng: hasCoords ? lng : null });
      setManual({ label: "", lat: "", lng: "" });
    }
  };

  return (
    <fieldset className="grid gap-3 rounded-lg border border-border p-3">
      <legend className="px-1 text-xs font-semibold">Advertising zones</legend>
      <p className="text-[11px] text-muted-foreground">
        A zone is a place and a distance around it. Use them when you set location targeting in
        Google Ads or Meta Ads; SYNCLAB cannot message phones inside a zone.
      </p>
      <div className="grid grid-cols-[minmax(0,1fr)_8rem_auto] gap-2">
        <Input
          aria-label="Search for a city, neighborhood or address"
          placeholder="City, neighborhood or address"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (query.trim().length > 1) find.mutate(query.trim());
            }
          }}
        />
        <Pick label="Zone radius" value={radius} options={RADIUS_OPTIONS} onChange={setRadius} />
        <Button
          type="button"
          variant="outline"
          disabled={query.trim().length < 2 || find.isPending}
          onClick={() => find.mutate(query.trim())}
        >
          <Search className="size-4" />
          Search
        </Button>
      </div>
      {find.data && find.data.places.length > 0 && (
        <ul className="grid gap-1" aria-label="Places found">
          {find.data.places.map((p) => (
            <li key={`${p.lat},${p.lng}`}>
              <button
                type="button"
                className="w-full rounded-md border border-border px-3 py-2 text-left text-xs hover:bg-accent"
                onClick={() => {
                  add({ label: p.label, lat: p.lat, lng: p.lng });
                  find.reset();
                  setQuery("");
                }}
              >
                <Plus className="mr-1 inline size-3" />
                {p.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_7rem_auto]">
        <Input
          aria-label="Zone name"
          placeholder="Or name a zone yourself"
          value={manual.label}
          onChange={(e) => setManual({ ...manual, label: e.target.value })}
        />
        <Input
          aria-label="Latitude"
          placeholder="Latitude"
          inputMode="decimal"
          value={manual.lat}
          onChange={(e) => setManual({ ...manual, lat: e.target.value })}
        />
        <Input
          aria-label="Longitude"
          placeholder="Longitude"
          inputMode="decimal"
          value={manual.lng}
          onChange={(e) => setManual({ ...manual, lng: e.target.value })}
        />
        <Button type="button" variant="outline" onClick={addManual}>
          <Plus className="size-4" />
          Add zone
        </Button>
      </div>
      {zones.length > 0 && (
        <ul className="grid gap-2" aria-label="Zones in this campaign">
          {zones.map((z) => (
            <li
              key={z.id}
              className="grid grid-cols-[minmax(0,1fr)_7.5rem_auto] items-center gap-2 rounded-md bg-muted/40 px-2 py-1.5"
            >
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold">
                  <MapPin className="mr-1 inline size-3 text-primary" />
                  {z.label}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {z.lat !== null && z.lng !== null ? (
                    <a
                      className="underline"
                      target="_blank"
                      rel="noreferrer"
                      href={`https://www.openstreetmap.org/?mlat=${z.lat}&mlon=${z.lng}#map=12/${z.lat}/${z.lng}`}
                    >
                      {z.lat}, {z.lng} · view on map
                    </a>
                  ) : (
                    "No coordinates: type this name into the ad platform"
                  )}
                </p>
              </div>
              <Pick
                label={`Radius for ${z.label}`}
                value={String(z.radiusMiles)}
                options={RADIUS_OPTIONS}
                onChange={(v) =>
                  onChange(zones.map((x) => (x.id === z.id ? { ...x, radiusMiles: Number(v) } : x)))
                }
              />
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label={`Remove ${z.label}`}
                onClick={() => onChange(zones.filter((x) => x.id !== z.id))}
              >
                <X className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}

function QrDialog({ campaign, onClose }: { campaign: Campaign; onClose: () => void }) {
  const url = campaignUrl(campaign.slug, "qr");
  const [code, setCode] = useState<{ png: string; svg: string } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const QR = await import("qrcode");
        const opts = { errorCorrectionLevel: "M" as const, margin: 2 };
        const [png, svg] = await Promise.all([
          QR.toDataURL(url, { ...opts, width: 1024 }),
          QR.toString(url, { ...opts, type: "svg" }),
        ]);
        if (live) setCode({ png, svg });
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
    };
  }, [url]);

  const savePng = async () => {
    if (!code) return;
    saveFile(`synclab-qr-${campaign.slug}.png`, await (await fetch(code.png)).blob());
  };
  const saveSvg = () => {
    if (!code) return;
    saveFile(`synclab-qr-${campaign.slug}.svg`, new Blob([code.svg], { type: "image/svg+xml" }));
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>QR code — {campaign.name}</DialogTitle>
          <DialogDescription>
            Scanning opens this campaign's promo page on synclabsapp.com and counts as a QR scan
            while the campaign is active.
          </DialogDescription>
        </DialogHeader>
        <div className="flex justify-center rounded-lg bg-white p-3">
          {code ? (
            <img
              src={code.png}
              alt={`QR code for ${campaign.name}`}
              width={260}
              height={260}
              className="h-[260px] w-[260px]"
            />
          ) : (
            <div className="flex h-[260px] w-[260px] items-center justify-center text-sm text-black">
              {failed ? "The QR code could not be made. Close and try again." : "Making QR code…"}
            </div>
          )}
        </div>
        <p
          className="break-all rounded-md bg-muted px-3 py-2 font-mono text-xs"
          data-testid="qr-link"
        >
          {url}
        </p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={!code} onClick={() => void savePng()}>
            <Download className="size-4" />
            Download PNG
          </Button>
          <Button size="sm" variant="outline" disabled={!code} onClick={saveSvg}>
            <Download className="size-4" />
            Download SVG
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              void navigator.clipboard
                .writeText(campaignUrl(campaign.slug, "link"))
                .then(() => toast.success("Link copied"))
                .catch(() =>
                  toast.error("Copying isn't allowed here. Select the link and copy it."),
                )
            }
          >
            <Copy className="size-4" />
            Copy share link
          </Button>
        </div>
        {campaign.status !== "active" && (
          <p className="text-xs text-destructive">
            This campaign is not active, so scans are not being counted yet.
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
