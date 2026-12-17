import { useEffect, useRef } from "react";
import { useApp } from "@/lib/synclab/app-state";
import { useStudio } from "@/lib/synclab/store";
import { clearResumePlace, markResumed, writeResumePlace } from "@/lib/synclab/resume-place";
import { TEST_MODE } from "@/lib/synclab/test-mode";

/**
 * Notes which saved song and screen are open, so a phone that closed the page in the background
 * (switching to another app and back) reopens there. Leaving the studio yourself forgets the note.
 */
export function ResumePlaceKeeper() {
  const { stage, project } = useApp();
  const { panel, selectedId } = useStudio();
  const projectId = project?.id ?? null;
  const wasStudio = useRef(false);

  useEffect(() => {
    if (TEST_MODE) return;
    if (stage !== "studio") {
      // Only a deliberate exit forgets the place; a fresh start has not been in the studio yet.
      if (wasStudio.current) {
        clearResumePlace();
        markResumed(false);
      }
      wasStudio.current = false;
      return;
    }
    wasStudio.current = true;
    if (!projectId) {
      clearResumePlace();
      return;
    }
    const note = () => writeResumePlace({ projectId, panel, trackId: selectedId });
    note();
    // The time that matters is when the page was last in front.
    const onHide = () => {
      if (document.visibilityState === "hidden") note();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", note);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", note);
    };
  }, [stage, projectId, panel, selectedId]);

  return null;
}
