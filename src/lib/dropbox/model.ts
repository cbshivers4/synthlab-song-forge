export const DROPBOX_SCOPES = ["account_info.read", "files.metadata.read", "files.content.read"];
export const DROPBOX_CALLBACK = "/api/public/dropbox/callback";
const ORIGINS = new Set([
  "http://localhost:8080",
  "https://synclabsapp.com",
  "https://www.synclabsapp.com",
  "https://synclab-app.lovable.app",
  "https://id-preview--731848f3-2f79-4119-93ea-6a27171b2d01.lovable.app",
]);
export function dropboxOrigin(raw: string): string {
  const url = new URL(raw);
  if (!ORIGINS.has(url.origin) || raw !== url.origin)
    throw new Error("Open Dropbox from the SYNCLAB app.");
  return url.origin;
}
export function isDropboxAudio(name: string): boolean {
  return /\.(mp3|wav|aif|aiff|flac|m4a|ogg|opus|aac)$/i.test(name);
}
export type DropboxEntry = {
  id: string;
  name: string;
  path: string;
  folder: boolean;
  size: number;
};
export type DropboxListing = {
  connected: boolean;
  reconnectRequired: boolean;
  entries: DropboxEntry[];
  cursor: string | null;
  error: string | null;
};
export function mapDropboxEntries(entries: unknown[]): DropboxEntry[] {
  return entries
    .flatMap((raw) => {
      if (!raw || typeof raw !== "object") return [];
      const r = raw as Record<string, unknown>;
      const folder = r[".tag"] === "folder";
      if (
        typeof r["name"] !== "string" ||
        typeof r["id"] !== "string" ||
        typeof r["path_lower"] !== "string"
      )
        return [];
      if (
        !folder &&
        (r[".tag"] !== "file" || !isDropboxAudio(r["name"]) || r["is_downloadable"] === false)
      )
        return [];
      return [
        {
          id: r["id"],
          name: r["name"],
          path: r["path_lower"],
          folder,
          size: typeof r["size"] === "number" ? r["size"] : 0,
        },
      ];
    })
    .sort((a, b) => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name));
}
