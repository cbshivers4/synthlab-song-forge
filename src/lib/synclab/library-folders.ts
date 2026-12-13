import { TEST_MODE } from "./test-mode";
import { supabase } from "@/integrations/supabase/client";
import {
  LIBRARY_BUCKET,
  emitLibraryChange,
  libraryAudio,
  libraryTx,
  libraryUserId,
  saveToLibrary,
  type LibraryItem,
  type LibraryKind,
  type LibraryLocation,
} from "./library";
import { buildZip, downloadBlob, readZip } from "./zip";

/** A folder the user made themselves; it exists even while empty. */
export interface LibraryFolder {
  kind: LibraryKind;
  name: string;
}

const DEVICE_KEY = "synclab.libraryFolders";
const KINDS: LibraryKind[] = ["sample", "synth", "drum", "notes"];
const MEDIA_TYPES: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  wave: "audio/wav",
  aif: "audio/aiff",
  aiff: "audio/aiff",
  m4a: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  flac: "audio/flac",
  webm: "audio/webm",
  mp4: "video/mp4",
};
const DATA_FILE = /\.synclab\.json$/i;

/** Folder names are one level: no slashes, single spaces, at most 80 characters. */
export function cleanFolderName(raw: string): string {
  return raw
    .replace(/[\\/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80)
    .trim();
}

const extOf = (name: string) => /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? "";
const baseOf = (path: string) => path.split("/").pop() ?? path;

/** What an imported file becomes in the library, or null when it is not something SYNCLAB keeps. */
export function importKind(filename: string): "media" | "data" | null {
  if (DATA_FILE.test(filename)) return "data";
  return MEDIA_TYPES[extOf(filename)] ? "media" : null;
}

/** The folder a set of picked or unzipped paths belongs to: their shared top folder, else the fallback. */
export function folderNameFor(paths: string[], fallback: string): string {
  const tops = new Set(paths.map((p) => (p.includes("/") ? (p.split("/")[0] ?? "") : "")));
  const top = tops.size === 1 ? ([...tops][0] ?? "") : "";
  return cleanFolderName(top || fallback.replace(/\.zip$/i, "")) || "Imported";
}

/** Keeps every file in an exported folder: a repeated name gets " (2)", " (3)"… before its extension. */
export function uniqueFileNames(names: string[]): string[] {
  const seen = new Map<string, number>();
  return names.map((name) => {
    const key = name.toLowerCase();
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    if (n === 1) return name;
    const dot = DATA_FILE.test(name) ? name.search(DATA_FILE) : name.lastIndexOf(".");
    return dot > 0 ? `${name.slice(0, dot)} (${n})${name.slice(dot)}` : `${name} (${n})`;
  });
}

const fileSafe = (s: string) => s.replace(/[\\/:*?"<>|]+/g, "-").trim() || "item";

function readDeviceFolders(): LibraryFolder[] {
  try {
    const raw = JSON.parse(localStorage.getItem(DEVICE_KEY) ?? "[]") as unknown;
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (f): f is LibraryFolder =>
        !!f &&
        typeof (f as LibraryFolder).name === "string" &&
        KINDS.includes((f as LibraryFolder).kind),
    );
  } catch {
    return [];
  }
}
const writeDeviceFolders = (list: LibraryFolder[]) =>
  localStorage.setItem(DEVICE_KEY, JSON.stringify(list));

export async function listFolders(location: LibraryLocation): Promise<LibraryFolder[]> {
  if (location === "device") return readDeviceFolders();
  if (TEST_MODE) return [];
  const { data, error } = await supabase.from("library_folders").select("kind,name");
  if (error) throw error;
  return (data ?? []).map((r) => ({ kind: r.kind as LibraryKind, name: r.name }));
}

/** Creates an empty folder. Creating one that already exists is not an error. */
export async function createFolder(location: LibraryLocation, kind: LibraryKind, raw: string) {
  const name = cleanFolderName(raw);
  if (!name) throw new Error("Type a name for the folder.");
  if (location === "device") {
    const list = readDeviceFolders();
    if (!list.some((f) => f.kind === kind && f.name === name))
      writeDeviceFolders([...list, { kind, name }]);
  } else {
    const user_id = await libraryUserId();
    const { error } = await supabase
      .from("library_folders")
      .upsert({ user_id, kind, name }, { onConflict: "user_id,kind,name", ignoreDuplicates: true });
    if (error) throw error;
  }
  emitLibraryChange();
  return name;
}

/** Moves one saved item into another folder; the file itself is not copied or changed. */
export async function moveToFolder(item: LibraryItem, raw: string) {
  const folder = cleanFolderName(raw);
  if (!folder) throw new Error("Pick a folder.");
  if (folder === item.folder) return;
  if (item.location === "device") {
    await libraryTx("readwrite", (s) => s.put({ ...item, folder }));
  } else {
    const { data, error } = await supabase
      .from("library_items")
      .update({ folder })
      .eq("id", item.id)
      .select("id");
    if (error) throw error;
    if (!data?.length) throw new Error("That file could not be moved.");
  }
  emitLibraryChange();
}

/** Deletes a folder together with the files in it (`items` = the folder's files). */
export async function deleteFolder(
  location: LibraryLocation,
  kind: LibraryKind,
  name: string,
  items: LibraryItem[],
) {
  if (location === "device") {
    for (const item of items) await libraryTx("readwrite", (s) => s.delete(item.id));
    writeDeviceFolders(readDeviceFolders().filter((f) => !(f.kind === kind && f.name === name)));
  } else {
    await libraryUserId();
    if (items.length) {
      const ids = items.map((i) => i.id);
      const { data, error } = await supabase
        .from("library_items")
        .delete()
        .in("id", ids)
        .select("id");
      if (error) throw error;
      if ((data?.length ?? 0) !== ids.length) {
        emitLibraryChange();
        throw new Error("Some files in the folder could not be deleted.");
      }
      const paths = items.flatMap((i) => (i.audioPath ? [i.audioPath] : []));
      // Files go after their rows: a failed clean-up must not leave a listed item without audio.
      if (paths.length) await supabase.storage.from(LIBRARY_BUCKET).remove(paths);
    }
    const { error } = await supabase
      .from("library_folders")
      .delete()
      .eq("kind", kind)
      .eq("name", name);
    if (error) throw error;
  }
  emitLibraryChange();
}

function exportName(item: LibraryItem, audio: Blob | null): string {
  if (!audio) return `${fileSafe(item.name)}.synclab.json`;
  const meta = item.data as { filename?: string } | null;
  if (meta?.filename) return fileSafe(meta.filename);
  if (MEDIA_TYPES[extOf(item.name)]) return fileSafe(item.name);
  const type = audio.type;
  const ext =
    Object.entries(MEDIA_TYPES).find(([, mime]) => mime === type)?.[0] ??
    (type.includes("wav") ? "wav" : type.includes("mpeg") ? "mp3" : "webm");
  return `${fileSafe(item.name)}.${ext}`;
}

/** Saves the folder to this phone or computer as one ZIP holding every file in it. */
export async function exportFolder(name: string, items: LibraryItem[]) {
  const parts: { name: string; data: Uint8Array }[] = [];
  for (const item of items) {
    const audio = item.kind === "sample" ? await libraryAudio(item) : null;
    const data = audio
      ? new Uint8Array(await audio.arrayBuffer())
      : new TextEncoder().encode(
          JSON.stringify({ synclab: item.kind, name: item.name, data: item.data }, null, 2),
        );
    parts.push({ name: exportName(item, audio), data });
  }
  const dir = fileSafe(name);
  const names = uniqueFileNames(parts.map((p) => p.name));
  downloadBlob(
    buildZip(parts.map((p, i) => ({ name: `${dir}/${names[i] ?? p.name}`, data: p.data }))),
    `${dir}.zip`,
  );
  return parts.length;
}

export interface ImportFile {
  /** path inside the picked folder or ZIP, e.g. "Kicks/808.wav" */
  path: string;
  blob: Blob;
}

/** Turns picked files into import entries, opening any ZIP among them. */
export async function readImport(files: File[]): Promise<{ folder: string; files: ImportFile[] }> {
  const out: ImportFile[] = [];
  let fallback = "Imported";
  for (const file of files) {
    if (/\.zip$/i.test(file.name)) {
      fallback = file.name;
      for (const e of await readZip(file))
        out.push({ path: e.name, blob: new Blob([e.data as BlobPart]) });
    } else {
      out.push({ path: file.webkitRelativePath || file.name, blob: file });
    }
  }
  return {
    folder: folderNameFor(
      out.map((f) => f.path),
      fallback,
    ),
    files: out,
  };
}

type SavedDoc = { synclab?: string; name?: string; data?: unknown };
async function readDoc(blob: Blob): Promise<SavedDoc | null> {
  try {
    const doc = JSON.parse(await blob.text()) as unknown;
    return doc && typeof doc === "object" ? (doc as SavedDoc) : null;
  } catch {
    return null;
  }
}

async function sha256(blob: Blob) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer())),
    (b) => b.toString(16).padStart(2, "0"),
  ).join("");
}

/** Files every importable file into `folder`; returns how many were kept and which were left out. */
export async function importIntoFolder(
  location: LibraryLocation,
  kind: LibraryKind,
  folder: string,
  files: ImportFile[],
): Promise<{ folder: string; saved: number; skipped: string[] }> {
  const name = await createFolder(location, kind, folder);
  let saved = 0;
  const skipped: string[] = [];
  for (const f of files) {
    const filename = baseOf(f.path);
    const type = importKind(filename);
    if (type === "media") {
      const ext = extOf(filename);
      const mimeType = MEDIA_TYPES[ext] ?? "audio/wav";
      const shared = ext === "mp3" || ext === "mp4";
      await saveToLibrary({
        kind: "sample",
        location,
        folder: name,
        name: shared ? filename : filename.replace(/\.[^.]+$/, ""),
        audio: new Blob([f.blob], { type: mimeType }),
        data: {
          filename,
          mimeType,
          mediaType: ext === "mp4" ? "video" : "audio",
          size: f.blob.size,
          ...(shared ? { mediaHash: await sha256(f.blob) } : {}),
        },
      });
      saved++;
      continue;
    }
    const doc = type === "data" ? await readDoc(f.blob) : null;
    const docKind = KINDS.find((k) => k === doc?.synclab);
    if (!doc || !docKind || docKind === "sample" || doc.data == null) {
      skipped.push(filename);
      continue;
    }
    await saveToLibrary({
      kind: docKind,
      location,
      folder: name,
      name: doc.name || filename.replace(DATA_FILE, ""),
      data: doc.data,
    });
    saved++;
  }
  emitLibraryChange();
  return { folder: name, saved, skipped };
}
