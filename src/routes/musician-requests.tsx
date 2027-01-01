import { useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Paperclip, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VoiceRecorder } from "@/components/studio/VoiceRecorder";
import { MAX_ATTACHMENTS, addAttachments, formatBytes } from "@/lib/synclab/support-attachments";
import { isAudioFile } from "@/lib/synclab/voice-message";
import { uploadMusicianRequestAttachments } from "@/lib/musician-request-upload";
import { LanguagePicker } from "@/components/LanguagePicker";
import { LegalFooter } from "@/components/legal/LegalPage";
import { useT } from "@/lib/i18n/language";
import { submitMusicianRequest } from "@/lib/musician-requests.functions";
import type { MusicianRequestForm } from "@/lib/musician-requests";

export const Route = createFileRoute("/musician-requests")({
  head: () => ({
    meta: [
      { title: "Recording & collaboration requests — SYNCLAB" },
      {
        name: "description",
        content:
          "Send SYNCLAB a recording or collaboration request. Tell us about your song, session, feature or remix.",
      },
      { property: "og:title", content: "Recording & collaboration requests — SYNCLAB" },
      {
        property: "og:description",
        content: "Tell SYNCLAB about your recording session, feature, remix or collaboration.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MusicianRequestsRoute,
});

const EMPTY_FORM: MusicianRequestForm = {
  name: "",
  email: "",
  requestType: "recording",
  projectName: "",
  message: "",
  trap: "",
};

function MusicianRequestsRoute() {
  const t = useT();
  const [form, setForm] = useState<MusicianRequestForm>(EMPTY_FORM);
  const [files, setFiles] = useState<File[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const [sent, setSent] = useState(false);
  const submit = useServerFn(submitMusicianRequest);
  const mutation = useMutation({
    mutationFn: async ({
      form: input,
      files: picked,
    }: {
      form: MusicianRequestForm;
      files: File[];
    }) => {
      // The id is chosen before upload so every file belongs to this request only.
      const id = crypto.randomUUID();
      const attachments = await uploadMusicianRequestAttachments(id, picked);
      const message =
        input.message.trim() ||
        (picked.some(isAudioFile) ? "Voice message attached." : "Files attached to this request.");
      return submit({ data: { ...input, id, message, attachments } });
    },
    onSuccess: (result) => {
      if (result.error) {
        toast.error(t("The request couldn't be sent. Please try again."), {
          description: result.error,
        });
        return;
      }
      setSent(true);
    },
    onError: (error) =>
      toast.error(t("The request couldn't be sent. Please try again."), {
        description: error instanceof Error ? error.message : "Please try again.",
      }),
  });

  const pickFiles = (picked: File[]) => {
    const next = addAttachments(files, picked);
    setFiles(next.files);
    if (next.rejected.length) {
      toast("Some files weren't attached", { description: next.rejected.join(" · ") });
    }
  };

  const update = <K extends keyof MusicianRequestForm>(key: K, value: MusicianRequestForm[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/60">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-5 py-4">
          <Link to="/" className="text-sm font-bold tracking-[0.2em]">
            SYNCLAB
          </Link>
          <div className="flex items-center gap-3">
            <LanguagePicker />
            <Link
              to="/"
              className="text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              {t("Back to SYNCLAB")}
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-5 py-10 sm:py-16">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">SYNCLAB</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
          {t("Recording & collaboration requests")}
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          {t("Tell SYNCLAB about your recording or collaboration idea.")}
        </p>

        {sent ? (
          <section
            className="mt-10 rounded-xl border border-primary/40 bg-card p-6 text-center"
            aria-live="polite"
          >
            <CheckCircle2 className="mx-auto size-10 text-primary" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-bold">{t("Request sent")}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Thanks — your request was sent to SYNCLAB.")}
            </p>
            <Button asChild className="mt-6">
              <Link to="/">{t("Back to SYNCLAB")}</Link>
            </Button>
          </section>
        ) : (
          <form
            className="mt-10 space-y-5 rounded-xl border border-border/70 bg-card p-5 sm:p-7"
            onSubmit={(event) => {
              event.preventDefault();
              if (!form.name.trim() || !form.email.trim()) {
                toast.error(t("Name, email, request type and message are required."));
                return;
              }
              if (!form.message.trim() && files.length === 0) {
                toast.error("Write your message, record a voice message or attach a file first.");
                return;
              }
              mutation.mutate({ form, files });
            }}
          >
            <p className="text-sm text-muted-foreground">
              {t(
                "Use this form for recording sessions, features, remixes and other musical collaborations.",
              )}
            </p>
            <div className="grid gap-2">
              <Label htmlFor="musician-name">{t("Your name")}</Label>
              <Input
                id="musician-name"
                name="name"
                autoComplete="name"
                required
                maxLength={120}
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="musician-email">{t("Email")}</Label>
              <Input
                id="musician-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={320}
                value={form.email}
                onChange={(event) => update("email", event.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                {t("Your email is only used to reply to this request.")}
              </p>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="musician-request-type">{t("Request type")}</Label>
              <select
                id="musician-request-type"
                name="requestType"
                required
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={form.requestType}
                onChange={(event) =>
                  update("requestType", event.target.value as MusicianRequestForm["requestType"])
                }
              >
                <option value="recording">{t("Recording")}</option>
                <option value="collaboration">{t("Collaboration")}</option>
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="musician-project">{t("Project or song name (optional)")}</Label>
              <Input
                id="musician-project"
                name="projectName"
                maxLength={200}
                value={form.projectName}
                onChange={(event) => update("projectName", event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="musician-message">{t("What would you like to make?")}</Label>
              <Textarea
                id="musician-message"
                name="message"
                rows={7}
                maxLength={10_000}
                value={form.message}
                onChange={(event) => update("message", event.target.value)}
              />
            </div>
            <div className="rounded-md border border-border/70 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold">Voice message & attachments</p>
                  <p className="text-[11px] text-muted-foreground">
                    Record a voice message, or add pictures, audio or any file. Up to 5 files, 25 MB
                    each.
                  </p>
                </div>
                <VoiceRecorder
                  disabled={mutation.isPending || files.length >= MAX_ATTACHMENTS}
                  onRecorded={(file) => pickFiles([file])}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={mutation.isPending || files.length >= MAX_ATTACHMENTS}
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
                  aria-label="Request attachments"
                  onChange={(event) => {
                    pickFiles(Array.from(event.target.files ?? []));
                    event.target.value = "";
                  }}
                />
              </div>
              {files.length > 0 && (
                <ul className="mt-2 space-y-1" aria-label="Selected attachments">
                  {files.map((file, index) => (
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
                        disabled={mutation.isPending}
                        onClick={() => setFiles((current) => current.filter((x) => x !== file))}
                      >
                        <X className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div
              aria-hidden="true"
              className="absolute -left-[10000px] top-auto size-px overflow-hidden"
            >
              <label htmlFor="musician-trap">Leave this field empty</label>
              <input
                id="musician-trap"
                name="trap"
                tabIndex={-1}
                autoComplete="off"
                value={form.trap}
                onChange={(event) => update("trap", event.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? t("Sending…") : t("Send request")}
            </Button>
          </form>
        )}
      </main>
      <footer className="border-t border-border/60 py-8">
        <LegalFooter />
      </footer>
    </div>
  );
}
