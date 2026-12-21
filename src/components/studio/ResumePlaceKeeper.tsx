import { useCallback, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useApp } from "@/lib/synclab/app-state";
import { useStudio } from "@/lib/synclab/store";
import { clearResumePlace, markResumed, writeResumePlace } from "@/lib/synclab/resume-place";
import { TEST_MODE } from "@/lib/synclab/test-mode";
import { clearWorkDraft, saveWorkDraft } from "@/lib/synclab/work-draft";

/** Quiet time after the last change before the work in progress is copied to this device. */
const KEEP_AFTER_MS = 3000;

/**
 * Notes which song and screen are open and keeps a copy of the work in progress on this device,
 * so coming back after the page was closed (by mistake, or by the phone while in another app)
 * can restore everything that was done. Leaving the studio yourself forgets both.
 */
export function ResumePlaceKeeper() {
  const { stage, project } = useApp();
  const { panel, selectedId, snapshot, tracks, sections, buses, projectNotes, transport } =
    useStudio();
  const projectId = project?.id ?? null;
  const wasStudio = useRef(false);
  const userId = useRef("");
  const latest = useRef({ project, panel, selectedId, snapshot });
  latest.current = { project, panel, selectedId, snapshot };

  useEffect(() => {
    if (TEST_MODE) return;
    void supabase.auth.getSession().then(({ data }) => {
      userId.current = data.session?.user.id ?? "";
    });
  }, [stage]);

  const keep = useCallback(() => {
    const now = latest.current;
    // Someone else's shared song is restored from the account, never from one person's copy.
    if (!now.project || now.project.shared) return;
    void saveWorkDraft(
      {
        project: now.project,
        panel: now.panel,
        trackId: now.selectedId,
        userId: userId.current,
      },
      now.snapshot(),
    );
  }, []);

  useEffect(() => {
    if (TEST_MODE) return;
    if (stage !== "studio") {
      // Only a deliberate exit forgets the place; a fresh start has not been in the studio yet.
      if (wasStudio.current) {
        clearResumePlace();
        void clearWorkDraft();
        markResumed(false);
      }
      wasStudio.current = false;
      return;
    }
    wasStudio.current = true;
    const note = () => {
      if (projectId) writeResumePlace({ projectId, panel, trackId: selectedId });
      else clearResumePlace();
      keep();
    };
    if (projectId) writeResumePlace({ projectId, panel, trackId: selectedId });
    else clearResumePlace();
    // The moment that matters is when the page leaves the front.
    const onHide = () => {
      if (document.visibilityState === "hidden") note();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", note);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", note);
    };
  }, [stage, projectId, panel, selectedId, keep]);

  // Also after each change, once things are quiet and the song is not playing, so a page the
  // phone drops without warning still has nearly everything. Never while playing or recording.
  const busy = transport.playing || transport.recording;
  useEffect(() => {
    if (TEST_MODE || stage !== "studio" || busy) return;
    const timer = window.setTimeout(keep, KEEP_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [stage, busy, tracks, sections, buses, projectNotes, panel, selectedId, project, keep]);

  return null;
}
