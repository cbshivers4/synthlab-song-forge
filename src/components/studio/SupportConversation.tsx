import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";
import {
  deleteSupportMessage,
  loadMyMessages,
  loadReplies,
  myMessagesKey,
  replyAudioUrl,
  replyQueryKey,
  sendSupportReply,
  type SupportMessage,
} from "@/lib/synclab/support-messages";
import { isReplyAudioPath } from "@/lib/synclab/voice-message";
import { VoiceRecorder } from "./VoiceRecorder";

/** Player for a voice reply; the listening link is fetched only when the reply is shown. */
function ReplyAudio({ path, ticketId }: { path: string; ticketId: string }) {
  const url = useQuery({
    queryKey: ["support", "reply-audio", path],
    queryFn: () => replyAudioUrl(path),
    enabled: isReplyAudioPath(path, ticketId),
    staleTime: 30 * 60_000,
  });
  if (url.isError)
    return <p className="text-xs text-destructive">Couldn't load this voice message.</p>;
  if (!url.data) return <p className="text-xs text-muted-foreground">Loading voice message…</p>;
  return (
    <audio controls preload="none" src={url.data} className="mt-1 w-full max-w-sm">
      <track kind="captions" />
    </audio>
  );
}

export function SupportConversation({
  message,
  founder = false,
  onDeleted,
}: {
  message: SupportMessage;
  founder?: boolean;
  onDeleted?: () => void;
}) {
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState<File | null>(null);
  const voiceUrl = useMemo(() => (voice ? URL.createObjectURL(voice) : null), [voice]);
  useEffect(() => {
    if (!voiceUrl) return;
    return () => {
      URL.revokeObjectURL(voiceUrl);
    };
  }, [voiceUrl]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const replies = useQuery({
    queryKey: replyQueryKey(message.id),
    queryFn: () => loadReplies(message.id),
    refetchInterval: 15000,
  });
  const send = async () => {
    setBusy(true);
    try {
      await sendSupportReply(message.id, text, voice);
      setText("");
      setVoice(null);
      await qc.invalidateQueries({ queryKey: replyQueryKey(message.id) });
      toast.success("Reply sent", {
        description: "They can read it in Help Center → My messages.",
      });
    } catch (error) {
      toast.error("Couldn't send your reply", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      const warning = await deleteSupportMessage(message);
      setConfirmDelete(false);
      qc.removeQueries({ queryKey: replyQueryKey(message.id) });
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["founder", "messages"] }),
        qc.invalidateQueries({ queryKey: ["support", "messages"] }),
      ]);
      onDeleted?.();
      if (warning) toast.warning(warning);
      else toast.success("Message deleted");
    } catch (error) {
      toast.error("Couldn't delete the message", {
        description: error instanceof Error ? error.message : "Please try again.",
      });
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="space-y-3 border-t border-border pt-3" aria-label="Message replies">
      <h3 className="text-sm font-semibold">Replies</h3>
      {replies.isPending && <p className="text-xs text-muted-foreground">Loading replies…</p>}
      {replies.isError && (
        <div className="flex items-center gap-2 text-xs text-destructive">
          Couldn't load replies.
          <Button size="sm" variant="ghost" onClick={() => void replies.refetch()}>
            <RefreshCw className="size-4" />
            Retry
          </Button>
        </div>
      )}
      {replies.data?.length === 0 && (
        <p className="text-xs text-muted-foreground">No replies yet.</p>
      )}
      {replies.data?.map((reply) => (
        <div key={reply.id} className="border-l-2 border-primary pl-3">
          <p className="text-xs font-semibold">
            SYNCLAB Support{" "}
            <span className="font-normal text-muted-foreground">
              · {new Date(reply.created_at).toLocaleString()}
            </span>
          </p>
          <p className="whitespace-pre-wrap break-words text-sm">{reply.body}</p>
          {reply.audio_path && <ReplyAudio path={reply.audio_path} ticketId={message.id} />}
        </div>
      ))}
      {founder && (
        <>
          <label htmlFor={`reply-${message.id}`} className="block text-xs font-semibold">
            Your reply
          </label>
          <Textarea
            id={`reply-${message.id}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={10000}
            disabled={busy}
            placeholder="Write your reply, or record a voice message below…"
          />
          {voice && voiceUrl && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-border p-2">
              <audio controls src={voiceUrl} className="w-full max-w-sm">
                <track kind="captions" />
              </audio>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                aria-label="Remove voice message"
                onClick={() => setVoice(null)}
              >
                <X className="size-4" />
                Remove
              </Button>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <VoiceRecorder disabled={busy} onRecorded={setVoice} />
            <Button
              size="sm"
              disabled={busy || (!text.trim() && !voice)}
              onClick={() => void send()}
            >
              <Send className="size-4" />
              {busy ? "Please wait…" : "Send reply"}
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="size-4" />
              Delete message
            </Button>
          </div>
          <AlertDialog
            open={confirmDelete}
            onOpenChange={(value) => {
              if (!busy) setConfirmDelete(value);
            }}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this message?</AlertDialogTitle>
                <AlertDialogDescription>
                  “{message.subject || "(no subject)"}”, its replies and attached files will be
                  permanently removed. The sender will no longer see this conversation. This cannot
                  be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
                <Button variant="destructive" disabled={busy} onClick={() => void remove()}>
                  <Trash2 className="size-4" />
                  {busy ? "Deleting…" : "Delete permanently"}
                </Button>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </>
      )}
    </section>
  );
}

export function MySupportMessages({ userId }: { userId: string | null }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const messages = useQuery({
    queryKey: myMessagesKey(userId ?? "signed-out"),
    queryFn: () => (userId ? loadMyMessages(userId) : Promise.resolve([])),
    enabled: !!userId,
    refetchInterval: 15000,
  });
  if (!userId)
    return (
      <p className="text-sm text-muted-foreground">Sign in to read your messages and replies.</p>
    );
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">My messages</h3>
        <Button size="sm" variant="ghost" onClick={() => void messages.refetch()}>
          <RefreshCw className="size-4" />
          Refresh
        </Button>
      </div>
      {messages.isPending && <p className="text-sm text-muted-foreground">Loading messages…</p>}
      {messages.isError && (
        <p className="text-sm text-destructive">
          Couldn't load your messages. Please try refreshing.
        </p>
      )}
      {messages.data?.length === 0 && (
        <p className="text-sm text-muted-foreground">No messages yet.</p>
      )}
      {messages.data?.map((message) => (
        <article key={message.id} className="rounded-md border border-border p-3">
          <Button
            variant="ghost"
            className="h-auto w-full justify-between whitespace-normal text-left"
            aria-expanded={expanded === message.id}
            onClick={() => setExpanded(expanded === message.id ? null : message.id)}
          >
            <span className="min-w-0 break-words">{message.subject || "(no subject)"}</span>
            <span className="shrink-0 text-xs text-muted-foreground">
              {new Date(message.created_at).toLocaleDateString()}
            </span>
          </Button>
          {expanded === message.id && (
            <div className="mt-3 space-y-3">
              <p className="whitespace-pre-wrap break-words text-sm">{message.description}</p>
              <SupportConversation message={message} />
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
