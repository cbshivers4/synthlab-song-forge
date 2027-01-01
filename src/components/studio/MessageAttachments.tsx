import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import {
  ATTACHMENT_BUCKET,
  formatBytes,
  type TicketAttachment,
} from "@/lib/synclab/support-attachments";
import { isAudioFile } from "@/lib/synclab/voice-message";

const isImage = (file: TicketAttachment) =>
  file.type.startsWith("image/") || /\.(avif|gif|jpe?g|png|webp)$/i.test(file.name);

/** Private files sent with a message or reply. Links are short-lived and access-checked. */
export function MessageAttachments({ files }: { files: readonly TicketAttachment[] }) {
  const paths = useMemo(() => files.map((file) => file.path), [files]);
  const { data: urls, isError } = useQuery({
    queryKey: ["support", "attachments", paths],
    enabled: paths.length > 0,
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from(ATTACHMENT_BUCKET)
        .createSignedUrls(paths, 60 * 60);
      if (error) throw error;
      const out: Record<string, string> = {};
      for (const item of data ?? []) {
        if (item.path && item.signedUrl) out[item.path] = item.signedUrl;
      }
      return out;
    },
  });
  if (files.length === 0) return null;
  return (
    <div className="space-y-2" aria-label="Message attachments">
      <p className="text-xs font-semibold">Attachments ({files.length})</p>
      {isError && <p className="text-xs text-destructive">Couldn't load the attached files.</p>}
      <ul className="flex flex-wrap gap-2">
        {files.map((file) => {
          const url = urls?.[file.path];
          return (
            <li
              key={file.path}
              className={cn(
                "rounded-md border border-border bg-background p-2",
                isAudioFile(file) ? "w-72 max-w-full" : "w-40 max-w-full",
              )}
            >
              {url && isImage(file) && (
                <a href={url} target="_blank" rel="noreferrer">
                  <img
                    src={url}
                    alt={file.name}
                    loading="lazy"
                    className="mb-2 h-24 w-full rounded object-cover"
                  />
                </a>
              )}
              {url && isAudioFile(file) && (
                <audio controls preload="none" src={url} className="mb-2 w-full">
                  <track kind="captions" />
                </audio>
              )}
              <p className="truncate text-xs" title={file.name}>
                {file.name}
              </p>
              <p className="text-[11px] text-muted-foreground">{formatBytes(file.size)}</p>
              {url ? (
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  download={file.name}
                  aria-label={`Open ${file.name}`}
                  className="text-xs font-semibold text-primary underline"
                >
                  Open
                </a>
              ) : (
                <span className="text-xs text-muted-foreground">
                  {isError ? "Unavailable" : "Loading…"}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
