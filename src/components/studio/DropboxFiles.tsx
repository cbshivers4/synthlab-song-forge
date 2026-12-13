import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FolderOpen, Cloud, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  getDropboxStatus,
  getDropboxFiles,
  startDropboxConnection,
  removeDropboxConnection,
} from "@/lib/dropbox.functions";
import { TEST_MODE, TEST_MODE_MESSAGE } from "@/lib/synclab/test-mode";
import { importIntoFolder } from "@/lib/synclab/library-folders";
import type { LibraryLocation } from "@/lib/synclab/library";
import type { DropboxEntry } from "@/lib/dropbox/model";
function waitForDropbox(popup: Window) {
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      window.removeEventListener("message", receive);
      window.clearInterval(poll);
      window.clearTimeout(deadline);
    };
    const receive = (event: MessageEvent) => {
      if (
        event.origin !== window.location.origin ||
        event.source !== popup ||
        event.data?.type !== "synclabDropboxComplete"
      )
        return;
      cleanup();
      popup.close();
      if (event.data.success === true) resolve();
      else
        reject(new Error("Dropbox was not connected. Check the application setup and try again."));
    };
    window.addEventListener("message", receive);
    const poll = window.setInterval(() => {
      if (popup.closed) {
        cleanup();
        reject(new Error("Dropbox connection window closed."));
      }
    }, 500);
    const deadline = window.setTimeout(
      () => {
        cleanup();
        popup.close();
        reject(new Error("Dropbox connection expired. Try again."));
      },
      10 * 60 * 1000,
    );
  });
}
export function DropboxFiles({
  location,
  folder,
  onImported,
}: {
  location: LibraryLocation;
  folder: string;
  onImported: (folder: string) => void;
}) {
  const [userId, setUserId] = useState<string | null>(null);
  const [path, setPath] = useState("");
  const [cursor, setCursor] = useState<string | undefined>();
  const [expanded, setExpanded] = useState(false);
  const queryClient = useQueryClient();
  const statusFn = useServerFn(getDropboxStatus);
  const filesFn = useServerFn(getDropboxFiles);
  const connectFn = useServerFn(startDropboxConnection);
  const disconnectFn = useServerFn(removeDropboxConnection);
  useEffect(() => {
    if (TEST_MODE) return;
    void supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      setUserId(session?.user.id ?? null),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  const status = useQuery({
    queryKey: ["dropbox", userId, "status"],
    queryFn: () => statusFn(),
    enabled: !!userId && !TEST_MODE,
    retry: false,
  });
  const files = useQuery({
    queryKey: ["dropbox", userId, "files", path, cursor],
    queryFn: () => filesFn({ data: { path, ...(cursor ? { cursor } : {}) } }),
    enabled: !!userId && expanded && status.data?.connected === true && !TEST_MODE,
    retry: false,
  });
  const renew = status.data?.reconnectRequired || files.data?.reconnectRequired;
  const connect = useMutation({
    mutationFn: async (popup: Window) => {
      try {
        const completion = waitForDropbox(popup);
        // Attach a rejection handler before awaiting the server to avoid an orphaned popup rejection.
        void completion.catch(() => {});
        const { authorizationUrl } = await connectFn({ data: { origin: window.location.origin } });
        popup.location.href = authorizationUrl;
        await completion;
      } catch (e) {
        popup.close();
        throw e;
      }
    },
    onSuccess: async () => {
      setPath("");
      setCursor(undefined);
      await queryClient.invalidateQueries({ queryKey: ["dropbox", userId] });
      toast.success("Connected to Dropbox");
    },
    onError: (e) => toast.error(e.message),
  });
  const disconnect = useMutation({
    mutationFn: () => disconnectFn(),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["dropbox", userId] });
      setExpanded(false);
      toast.success("Disconnected from Dropbox. Your files were not deleted.");
    },
    onError: (e) => toast.error(e.message),
  });
  const importing = useMutation({
    mutationFn: async (entry: DropboxEntry) => {
      if (TEST_MODE) throw new Error(TEST_MODE_MESSAGE);
      const { data } = await supabase.auth.getSession();
      if (!data.session) throw new Error("Sign in to import from Dropbox.");
      const res = await fetch("/api/dropbox/download", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${data.session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ id: entry.id }),
      });
      if (!res.ok) {
        const error = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(error?.error ?? "Dropbox could not download this file.");
      }
      return importIntoFolder(location, "sample", folder || "Dropbox", [
        { path: entry.name, blob: await res.blob() },
      ]);
    },
    onSuccess: (result) => {
      onImported(result.folder);
      toast.success("Imported from Dropbox");
    },
    onError: (e) => toast.error(e.message),
  });
  const busy = connect.isPending || disconnect.isPending || importing.isPending;
  return (
    <section className="rounded-sm border border-border bg-surface p-2" aria-label="Dropbox files">
      <div className="flex flex-wrap items-center gap-2">
        <Cloud className="size-4 shrink-0" />
        <strong className="text-xs">Dropbox</strong>
        {TEST_MODE ? (
          <span className="text-xs text-muted-foreground">{TEST_MODE_MESSAGE}</span>
        ) : !userId ? (
          <span className="text-xs text-muted-foreground">
            Sign in to connect your own Dropbox files.
          </span>
        ) : (
          <>
            <Button
              className="min-h-10 text-xs"
              variant="outline"
              disabled={busy || status.isLoading}
              onClick={() => {
                if (status.data?.connected && !renew) {
                  setExpanded(!expanded);
                  return;
                }
                const popup = window.open("", "synclab-dropbox", "width=600,height=720");
                if (!popup) {
                  toast.error("Allow pop-ups to connect Dropbox.");
                  return;
                }
                connect.mutate(popup);
              }}
            >
              {connect.isPending
                ? "Connecting…"
                : renew
                  ? "Reconnect Dropbox"
                  : status.data?.connected
                    ? expanded
                      ? "Hide Dropbox files"
                      : "Browse Dropbox"
                    : "Connect Dropbox"}
            </Button>
            {status.data?.connected && (
              <Button
                variant="ghost"
                className="min-h-10 text-xs"
                disabled={busy}
                onClick={() => disconnect.mutate()}
              >
                Disconnect Dropbox
              </Button>
            )}
          </>
        )}
      </div>
      {renew && (
        <p className="mt-1 text-xs text-muted-foreground">
          Your Dropbox access needs to be renewed.
        </p>
      )}
      {status.error && (
        <p role="alert" className="text-xs">
          {status.error.message}
        </p>
      )}
      {expanded && (
        <div className="mt-2 space-y-2">
          <p className="text-xs text-muted-foreground">
            Imports copy audio into {location === "cloud" ? "your SYNCLAB account" : "this device"}{" "}
            / {folder || "Dropbox"}. Originals stay in Dropbox. Google Drive setup is still pending.
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              className="min-h-10 text-xs"
              disabled={!path || busy}
              onClick={() => {
                setPath(path.slice(0, path.lastIndexOf("/")));
                setCursor(undefined);
              }}
            >
              <ChevronUp className="size-4" />
              Up one folder
            </Button>
            <span className="min-w-0 break-all text-xs">{path || "Dropbox root"}</span>
          </div>
          {files.isFetching && (
            <p role="status" className="text-xs">
              Loading Dropbox files…
            </p>
          )}
          {(files.error || files.data?.error) && (
            <p role="alert" className="text-xs">
              {files.data?.error || files.error?.message}
            </p>
          )}
          {!files.isFetching &&
            files.data?.connected &&
            !files.data.error &&
            files.data.entries.length === 0 && (
              <p className="text-xs">No audio files or folders on this page.</p>
            )}
          <div className="max-h-72 overflow-auto space-y-1">
            {files.data?.entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-sm border border-border bg-muted p-2"
              >
                <span className="min-w-0 break-all text-xs">
                  {entry.folder && <FolderOpen className="mr-1 inline size-4" />}
                  {entry.name}
                </span>
                <Button
                  variant="outline"
                  className="min-h-10 shrink-0 text-xs"
                  aria-label={`${entry.folder ? "Open" : "Import"} ${entry.name}`}
                  disabled={busy || !!renew}
                  onClick={() => {
                    if (entry.folder) {
                      setPath(entry.path);
                      setCursor(undefined);
                    } else importing.mutate(entry);
                  }}
                >
                  {entry.folder ? "Open" : "Import"}
                </Button>
              </div>
            ))}
          </div>
          {files.data?.cursor && (
            <Button
              variant="outline"
              className="min-h-10 text-xs"
              disabled={busy || files.isFetching}
              onClick={() => setCursor(files.data?.cursor ?? undefined)}
            >
              Next Dropbox page
            </Button>
          )}
          {cursor && (
            <Button
              variant="ghost"
              className="min-h-10 text-xs"
              onClick={() => setCursor(undefined)}
            >
              First Dropbox page
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
