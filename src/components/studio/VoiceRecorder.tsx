import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  MAX_VOICE_SECONDS,
  baseMime,
  pickVoiceMime,
  voiceClock,
  voiceFileName,
} from "@/lib/synclab/voice-message";

/** Records one voice message from the microphone and hands it over as a file. */
export function VoiceRecorder({
  disabled = false,
  onRecorded,
}: {
  disabled?: boolean;
  onRecorded: (file: File) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | null>(null);
  const keep = useRef(true);

  const release = () => {
    if (timer.current !== null) window.clearInterval(timer.current);
    timer.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    recorder.current = null;
  };

  useEffect(() => {
    keep.current = true;
    return () => {
      keep.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
      release();
    };
  }, []);

  const stop = () => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  };

  const start = async () => {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast.error("Voice messages aren't available here", {
        description: "This browser can't record from a microphone. Attach an audio file instead.",
      });
      return;
    }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.current = media;
      const mime = pickVoiceMime((m) => MediaRecorder.isTypeSupported(m));
      const rec = new MediaRecorder(media, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      rec.onstop = () => {
        const type = baseMime(rec.mimeType || mime);
        release();
        if (!keep.current) return;
        setRecording(false);
        const blob = new Blob(chunks, { type });
        if (blob.size === 0) {
          toast.error("Nothing was recorded", { description: "Please try again." });
          return;
        }
        onRecorded(new File([blob], voiceFileName(new Date(), type), { type }));
      };
      recorder.current = rec;
      rec.start(1000);
      const began = Date.now();
      setSeconds(0);
      setRecording(true);
      timer.current = window.setInterval(() => {
        const s = (Date.now() - began) / 1000;
        setSeconds(s);
        if (s >= MAX_VOICE_SECONDS) stop();
      }, 250);
    } catch (error) {
      release();
      setRecording(false);
      const name = error instanceof DOMException ? error.name : "";
      toast.error("Couldn't start recording", {
        description:
          name === "NotAllowedError"
            ? "Microphone access is blocked. Allow the microphone for this site, then try again."
            : name === "NotFoundError"
              ? "No microphone was found."
              : "The microphone couldn't be opened. Please try again.",
      });
    }
  };

  return recording ? (
    <Button type="button" size="sm" variant="destructive" onClick={stop}>
      <Square className="size-3.5" />
      Stop · {voiceClock(seconds)}
    </Button>
  ) : (
    <Button
      type="button"
      size="sm"
      variant="secondary"
      disabled={disabled}
      onClick={() => void start()}
    >
      <Mic className="size-3.5" />
      Record voice message
    </Button>
  );
}
