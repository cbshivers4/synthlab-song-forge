import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { parseZones, type Zone } from "@/lib/geo/campaigns";
import { parseReport } from "@/lib/geo/report";

export const GEO_TABS = ["campaigns", "analytics", "pages", "beacons", "setup"] as const;
export type GeoTab = (typeof GEO_TABS)[number];

type CampaignRow = Database["public"]["Tables"]["geo_campaigns"]["Row"];
export type Campaign = Omit<CampaignRow, "zones"> & { zones: Zone[] };
export type Beacon = Database["public"]["Tables"]["geo_beacons"]["Row"];

/** Founder-only reads: the database returns these rows to the admin account alone. */
export const campaignsQuery = queryOptions({
  queryKey: ["geo", "campaigns"],
  queryFn: async (): Promise<Campaign[]> => {
    const { data: auth } = await supabase.auth.getUser();
    const { data: admin, error: roleError } = await supabase.rpc("has_role", {
      _user_id: auth.user?.id ?? "",
      _role: "admin",
    });
    if (roleError || !admin) throw new Error("Forbidden");
    const { data, error } = await supabase
      .from("geo_campaigns")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return data.map((c) => ({ ...c, zones: parseZones(c.zones) }));
  },
});

export const beaconsQuery = queryOptions({
  queryKey: ["geo", "beacons"],
  queryFn: async (): Promise<Beacon[]> => {
    const { data, error } = await supabase
      .from("geo_beacons")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return data;
  },
});

/** Totals are added up in the database, so they stay right however many visits there are. */
export const reportQuery = (from: string, to: string) =>
  queryOptions({
    queryKey: ["geo", "report", from, to],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("geo_marketing_report", {
        _from: from,
        _to: to,
        _tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      });
      if (error) throw error;
      return parseReport(data);
    },
  });

/** Hands a made file to the browser's normal download. */
export function saveFile(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
