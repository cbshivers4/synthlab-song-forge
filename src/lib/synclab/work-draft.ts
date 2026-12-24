/**
 * The work in progress, kept on this device only, so coming back after the app was closed by
 * mistake (or by the phone, while you were in another app) can bring back everything you did —
 * saved or not. It is a recovery copy, never the saved project: saving to the account stays manual
 * and this copy is dropped when you leave the studio yourself or decline to restore it.
 */
import type { ProjectMeta } from "./app-state";
import type { CloudSession } from "./cloud";

/** Older than this and the app opens on the project list as usual. */
export const DRAFT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export interface WorkDraftNote {
  project: ProjectMeta;
  panel: string | null;
  trackId: string | null;
  /** the account that was working, so nobody is offered someone else's song */
  userId: string;
  at: number;
}

export interface WorkDraft extends WorkDraftNote {
  session: CloudSession;
}

const BLOB_URL = /blob:[^"\\]+/g;

/** Every recording or loaded file the song holds in this page's memory. */
export function blobUrlsIn(json: string): string[] {
  return [...new Set(json.match(BLOB_URL) ?? [])];
}

/** Points the song at the recovered sounds; a sound that could not be kept is left empty. */
export function swapBlobUrls(json: string, fresh: ReadonlyMap<string, string>): string {
  return json.replace(BLOB_URL, (url) => fresh.get(url) ?? "");
}

/** The stored note, or null when it is missing, malformed, too old or another account's. */
export function resumableDraft(raw: unknown, now: number, userId: string): WorkDraftNote | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const project = r["project"] as ProjectMeta | undefined;
  const at = r["at"];
  if (!project || typeof project !== "object" || typeof project.name !== "string") return null;
  if (typeof at !== "number" || !Number.isFinite(at)) return null;
  if (now < at || now - at > DRAFT_WINDOW_MS) return null;
  if (typeof r["session"] !== "string" || !r["session"]) return null;
  if ((r["userId"] ?? "") !== userId) return null;
  const panel = r["panel"];
  const trackId = r["trackId"];
  return {
    project,
    panel: typeof panel === "string" && panel ? panel : null,
    trackId: typeof trackId === "string" && trackId ? trackId : null,
    userId,
    at,
  };
}

const DB = "synclab-work-draft";
const DRAFT = "draft";
const MEDIA = "media";
const CURRENT = "current";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(DRAFT);
      req.result.createObjectStore(MEDIA);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

let dbPromise: Promise<IDBDatabase> | null = null;
const db = () => (dbPromise ??= openDb());

async function run<T>(
  store: string,
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = fn(d.transaction(store, mode).objectStore(store));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** sounds already stored for this page's blob: links */
const kept = new Set<string>();
let lastWritten = "";
/** One write at a time, in order, so a later copy never lands before an earlier one. */
let queue: Promise<unknown> = Promise.resolve();
const enqueue = <T>(job: () => Promise<T>): Promise<T | undefined> => {
  const next = queue.then(job).catch(() => undefined);
  queue = next;
  return next;
};

/** Keeps the song as it is right now. The song itself goes first, then its sounds. */
export function saveWorkDraft(
  note: Omit<WorkDraftNote, "at">,
  session: CloudSession,
  now = Date.now(),
) {
  return enqueue(async () => {
    const json = JSON.stringify(session);
    const signature = `${note.userId}|${note.project.id ?? ""}|${note.project.name}|${note.panel}|${note.trackId}|${json}`;
    if (signature === lastWritten) return;
    await run(DRAFT, "readwrite", (s) => s.put({ ...note, at: now, session: json }, CURRENT));
    lastWritten = signature;
    const urls = blobUrlsIn(json);
    for (const url of urls) {
      if (kept.has(url)) continue;
      try {
        const blob = await (await fetch(url)).blob();
        await run(MEDIA, "readwrite", (s) => s.put(blob, url));
        kept.add(url);
      } catch {
        /* a link the page already let go of: nothing to keep */
      }
    }
    const wanted = new Set(urls);
    for (const key of await run(MEDIA, "readonly", (s) => s.getAllKeys())) {
      const k = String(key);
      if (wanted.has(k)) continue;
      await run(MEDIA, "readwrite", (s) => s.delete(key));
      kept.delete(k);
    }
  });
}

/** Who and what the kept work belongs to, without loading its sounds. */
export async function readWorkDraftNote(userId: string, now = Date.now()) {
  try {
    await queue;
    return resumableDraft(await run(DRAFT, "readonly", (s) => s.get(CURRENT)), now, userId);
  } catch {
    return null;
  }
}

/** The kept work with its sounds playable again in this page. */
export async function loadWorkDraft(userId: string, now = Date.now()): Promise<WorkDraft | null> {
  await queue;
  const raw = (await run(DRAFT, "readonly", (s) => s.get(CURRENT))) as
    { session?: string } | undefined;
  const note = resumableDraft(raw, now, userId);
  if (!note || !raw?.session) return null;
  const fresh = new Map<string, string>();
  for (const url of blobUrlsIn(raw.session)) {
    const blob = (await run(MEDIA, "readonly", (s) => s.get(url))) as Blob | undefined;
    if (!blob) continue;
    const next = URL.createObjectURL(blob);
    fresh.set(url, next);
    // Stored under its new link straight away, so the next copy never has a gap without the sound.
    await run(MEDIA, "readwrite", (s) => s.put(blob, next));
    kept.add(next);
  }
  return { ...note, session: JSON.parse(swapBlobUrls(raw.session, fresh)) as CloudSession };
}

export function clearWorkDraft() {
  return enqueue(async () => {
    lastWritten = "";
    kept.clear();
    await run(DRAFT, "readwrite", (s) => s.clear());
    await run(MEDIA, "readwrite", (s) => s.clear());
  });
}

/** Only dismissing the recovery offer discards it; Restore must load the same copy. */
export function shouldClearWorkDraft(hasDraft: boolean, restoreChosen: boolean) {
  return hasDraft && !restoreChosen;
}

/** True once: the studio on screen came from kept work, so it still needs saving. */
let restoredUnsaved = false;
export function markRestoredUnsaved() {
  restoredUnsaved = true;
}
export function takeRestoredUnsaved() {
  const was = restoredUnsaved;
  restoredUnsaved = false;
  return was;
}
