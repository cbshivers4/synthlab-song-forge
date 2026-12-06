import { useEffect, useSyncExternalStore } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { TEST_MODE } from "./test-mode";

/**
 * Your own named settings for a device (an effect, the Melody Generator…). One list per scope;
 * a name used again replaces the older entry. The list lives in the signed-in account
 * (my_presets table) with a copy on this device, so it opens instantly and works signed out;
 * anything saved signed out is added to the account the next time the list loads signed in.
 */
export interface MyPreset<T> {
  id: string;
  name: string;
  data: T;
  /** Set once the account has this entry; a synced entry missing from the account was deleted elsewhere. */
  synced?: true;
}

export const MY_PRESETS_MAX = 100;
const KEY = (scope: string) => `synclab-my-presets:${scope}`;
const EMPTY: MyPreset<never>[] = [];
const cache = new Map<string, MyPreset<unknown>[]>();
const listeners = new Set<() => void>();

export function parseMyPresets<T>(raw: unknown): MyPreset<T>[] {
  if (!Array.isArray(raw)) return [];
  const out: MyPreset<T>[] = [];
  for (const item of raw) {
    const p = item as Partial<MyPreset<T>> | null;
    if (!p || typeof p.id !== "string" || typeof p.name !== "string" || !p.name.trim()) continue;
    if (p.data === undefined || p.data === null) continue;
    out.push({
      id: p.id,
      name: p.name.trim().slice(0, 40),
      data: p.data,
      ...(p.synced === true ? { synced: true as const } : {}),
    });
  }
  return out.slice(-MY_PRESETS_MAX);
}

/** Saving under a name you already used replaces that entry (any letter case). */
export function withMyPreset<T>(
  list: readonly MyPreset<T>[],
  name: string,
  data: T,
  id: string,
): MyPreset<T>[] {
  const label = name.trim().slice(0, 40);
  if (!label) return [...list];
  const existing = list.find((p) => p.name.toLowerCase() === label.toLowerCase());
  if (existing) return list.map((p) => (p === existing ? { ...p, name: label, data } : p));
  return [...list, { id, name: label, data }].slice(-MY_PRESETS_MAX);
}

export function readMyPresets<T>(scope: string): MyPreset<T>[] {
  if (typeof window === "undefined") return EMPTY;
  let hit = cache.get(scope);
  if (!hit) {
    try {
      hit = parseMyPresets(JSON.parse(window.localStorage.getItem(KEY(scope)) ?? "[]"));
    } catch {
      hit = [];
    }
    cache.set(scope, hit);
  }
  return hit as MyPreset<T>[];
}

function put(scope: string, list: MyPreset<unknown>[]): boolean {
  cache.set(scope, list);
  let stored = true;
  try {
    window.localStorage.setItem(KEY(scope), JSON.stringify(list));
  } catch {
    stored = false;
  }
  listeners.forEach((l) => l());
  return stored;
}

/**
 * What the device list becomes after reading the account: account entries win by name, entries
 * made on this device that the account never had are kept (and returned in `upload`), and
 * entries the account once had but no longer has were deleted on another device, so they go.
 */
export function mergeAccountPresets<T>(
  local: readonly MyPreset<T>[],
  account: readonly MyPreset<T>[],
): { list: MyPreset<T>[]; upload: MyPreset<T>[] } {
  const names = new Set(account.map((p) => p.name.toLowerCase()));
  const ids = new Set(account.map((p) => p.id));
  const upload = local.filter(
    (p) => !p.synced && !ids.has(p.id) && !names.has(p.name.toLowerCase()),
  );
  return {
    list: [...account.map((p) => ({ ...p, synced: true as const })), ...upload].slice(
      -MY_PRESETS_MAX,
    ),
    upload,
  };
}

async function signedIn() {
  if (TEST_MODE || typeof window === "undefined") return false; // nothing leaves the device in test mode
  const { data } = await supabase.auth.getSession();
  return !!data.session;
}

const row = (scope: string, p: MyPreset<unknown>) => ({
  id: p.id,
  scope,
  name: p.name,
  data: p.data as NonNullable<Json>,
  updated_at: new Date().toISOString(),
});
const markSynced = (scope: string, ids: Set<string>) =>
  put(
    scope,
    readMyPresets<unknown>(scope).map((p) => (ids.has(p.id) ? { ...p, synced: true } : p)),
  );

const pulled = new Map<string, Promise<void>>();
/** Reads this scope from the account once per visit and reconciles it with the device copy. */
export function pullMyPresets(scope: string): Promise<void> {
  const running = pulled.get(scope);
  if (running) return running;
  const task = (async () => {
    if (!(await signedIn())) {
      pulled.delete(scope); // try again once signed in
      return;
    }
    const { data, error } = await supabase
      .from("my_presets")
      .select("id,name,data")
      .eq("scope", scope)
      .order("created_at");
    if (error) throw error;
    const { list, upload } = mergeAccountPresets(
      readMyPresets<unknown>(scope),
      parseMyPresets<unknown>(data),
    );
    put(scope, list);
    if (upload.length) {
      const { error: upErr } = await supabase
        .from("my_presets")
        .upsert(upload.map((p) => row(scope, p)));
      if (upErr) throw upErr;
      markSynced(scope, new Set(upload.map((p) => p.id)));
    }
  })().catch((e) => {
    pulled.delete(scope);
    console.warn("[my-presets] account sync failed", e);
  });
  pulled.set(scope, task);
  return task;
}

export type MyPresetSaved = "account" | "device" | "visit";

/**
 * Stores the list on this device at once and mirrors the change to the account.
 * Resolves to where it ended up: "account", "device" (signed out or account unreachable; it is
 * added to the account next time), or "visit" when this browser refused to store it at all.
 */
export async function writeMyPresets<T>(
  scope: string,
  list: MyPreset<T>[],
): Promise<MyPresetSaved> {
  const before = readMyPresets<unknown>(scope);
  const next = list as MyPreset<unknown>[];
  const stored = put(scope, next);
  const changed = next.filter((p) => !before.includes(p));
  const removed = before.filter((p) => p.synced && !next.some((n) => n.id === p.id));
  try {
    if (!(await signedIn())) return stored ? "device" : "visit";
    if (removed.length) {
      const { error } = await supabase
        .from("my_presets")
        .delete()
        .in(
          "id",
          removed.map((p) => p.id),
        );
      if (error) throw error;
    }
    if (changed.length) {
      const { error } = await supabase.from("my_presets").upsert(changed.map((p) => row(scope, p)));
      if (error) throw error;
      markSynced(scope, new Set(changed.map((p) => p.id)));
    }
    return "account";
  } catch (e) {
    console.warn("[my-presets] account save failed", e);
    return stored ? "device" : "visit";
  }
}

/** One sentence for the toast after a save. */
export const savedWhere = (where: MyPresetSaved) =>
  where === "account"
    ? "Saved to your account — it's on every device you sign in on."
    : where === "device"
      ? "Saved on this device. It joins your account the next time you're signed in and online."
      : "This browser couldn't store it; it stays until you close the app.";

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const none = () => EMPTY;

/** Live list for one scope; every open menu for that device updates together. */
export function useMyPresets<T>(scope: string): MyPreset<T>[] {
  useEffect(() => {
    void pullMyPresets(scope);
  }, [scope]);
  return useSyncExternalStore(subscribe, () => readMyPresets<T>(scope), none);
}
