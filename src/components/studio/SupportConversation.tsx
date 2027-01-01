import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Paperclip, RefreshCw, Send, Trash2, X } from "lucide-react";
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
import {
  MAX_ATTACHMENTS,
  addAttachments,
  formatBytes,
  readAttachments,
  readReplyAttachments,
} from "@/lib/synclab/support-attachments";
import { isReplyAudioPath } from "@/lib/synclab/voice-message";
import { VoiceRecorder } from "./VoiceRecorder";
import { MessageAttachments } from "./MessageAttachments";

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

function replyAuthor(
  reply: { author_id: string },
  message: SupportMessage,
  founder: boolean,
): string {
  const fromSender = reply.author_id === message.user_id;
  if (founder) return fromSender ? message.name || "Sender" : "You · SYNCLAB Support";
  return fromSender ? "You" : "SYNCLAB Support";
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
  const [attachments, setAttachments] = useState<File[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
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
  const pickFiles = (picked: File[]) => {
    const next = addAttachments(attachments, picked, voice ? 1 : 0);
    setAttachments(next.files);
    if (next.rejected.length)
      toast("Some files weren't attached", { description: next.rejected.join(" · ") });
  };
  const send = async () => {
    setBusy(true);
    try {
      await sendSupportReply(message.id, text, voice, attachments);
      setText("");
      setVoice(null);
      setAttachments([]);
      if (fileInput.current) fileInput.current.value = "";
      await qc.invalidateQueries({ queryKey: replyQueryKey(message.id) });
      toast.success("Reply sent", {
        description: founder
          ? "They can read it in Help Center → My messages."
          : "Your reply is in this conversation.",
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
        <div key={reply.id} className="space-y-2 border-l-2 border-primary pl-3">
          <p className="text-xs font-semibold">
            {replyAuthor(reply, message, founder)}{" "}
            <span className="font-normal text-muted-foreground">
              · {new Date(reply.created_at).toLocaleString()}
            </span>
          </p>
          <p className="whitespace-pre-wrap break-words text-sm">{reply.body}</p>
          {reply.audio_path && <ReplyAudio path={reply.audio_path} ticketId={message.id} />}
          <MessageAttachments
            files={readReplyAttachments(reply.attachments, reply.author_id, message.id)}
          />
        </div>
      ))}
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
        placeholder="Write your reply, record a voice message or attach files…"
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
      <div className="rounded-md border border-border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold">Attachments</p>
            <p className="text-[11px] text-muted-foreground">
              Pictures, audio or any file. Up to {MAX_ATTACHMENTS} files, 25 MB each; a voice
              message counts as one.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={busy || attachments.length + (voice ? 1 : 0) >= MAX_ATTACHMENTS}
            onClick={() => fileInput.current?.click()}
          >
            <Paperclip className="size-3.5" />
            Add files
          </Button>
          <input
            ref={fileInput}
            type="file"
            multiple
            className="hidden"
            aria-label="Reply attachments"
            onChange={(e) => {
              pickFiles(Array.from(e.target.files ?? []));
              e.target.value = "";
            }}
          />
        </div>
        {attachments.length > 0 && (
          <ul className="mt-2 space-y-1">
            {attachments.map((file, index) => (
              <li
                key={`${file.name}-${file.size}-${index}`}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded bg-muted/40 px-2 py-1 text-xs"
              >
                <span className="min-w-0 truncate">
                  {file.name}{" "}
                  <span className="text-muted-foreground">({formatBytes(file.size)})</span>
                </span>
                <button
                  type="button"
                  className="shrink-0 rounded p-1 text-muted-foreground hover:text-foreground"
                  aria-label={`Remove ${file.name}`}
                  disabled={busy}
                  onClick={() => setAttachments((current) => current.filter((x) => x !== file))}
                >
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <VoiceRecorder
          disabled={busy || (!voice && attachments.length >= MAX_ATTACHMENTS)}
          onRecorded={setVoice}
        />
        <Button
          size="sm"
          disabled={busy || (!text.trim() && !voice && attachments.length === 0)}
          onClick={() => void send()}
        >
          <Send className="size-4" />
          {busy ? "Please wait…" : "Send reply"}
        </Button>
        {founder && (
          <Button
            size="sm"
            variant="destructive"
            disabled={busy}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="size-4" />
            Delete message
          </Button>
        )}
      </div>
      {founder && (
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
                permanently removed. The sender will no longer see this conversation. This cannot be
                undone.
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
              <MessageAttachments files={readAttachments(message.attachments, message.user_id)} />
              <SupportConversation message={message} />
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
