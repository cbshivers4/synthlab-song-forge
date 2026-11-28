import { useEffect, useState } from "react";
import { Accessibility, Home, Mic, Plus, SlidersHorizontal, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MOBILE_TOUR_EVENT } from "@/lib/synclab/mobile-accessibility";

const KEY = "synclab.mobile-tour.v2";
const steps = [
  {
    title: "One bar on top",
    body: "Record, Play, Stop, back to start and Loop are always at the top, next to the bar and beat you are on. Tap the tempo to change speed, loop and count-in.",
    icon: <Mic className="size-10" />,
  },
  {
    title: "Five tabs on the left",
    body: "TIMELINE shows your song. MIX opens the faders. SOUNDS has drums, synths and samplers. TOOLS has effects and helpers. FILES holds your music.",
    icon: (
      <div className="flex items-center gap-3 text-primary">
        <Home />
        <SlidersHorizontal />
        <Plus />
        <MoreHorizontal />
      </div>
    ),
  },
  {
    title: "Record in two taps",
    body: "Tap ARM on a track, then tap the red Record button. Tap a track's name for its menu, and MENU (top right) to search every command.",
    icon: <Accessibility className="size-10" />,
  },
] as const;

export function MobileOnboarding({ enabled }: { enabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let timer = 0;
    const show = () => {
      setStep(0);
      setOpen(true);
    };
    const consider = () => {
      try {
        if (window.localStorage.getItem(KEY) === "1") return;
      } catch {
        /* storage unavailable */
      }
      if (document.querySelector('[role="dialog"]')) {
        timer = window.setTimeout(consider, 900);
        return;
      }
      show();
    };
    timer = window.setTimeout(consider, 900);
    window.addEventListener(MOBILE_TOUR_EVENT, show);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener(MOBILE_TOUR_EVENT, show);
    };
  }, [enabled]);
  const close = () => {
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      /* storage unavailable */
    }
    setOpen(false);
  };
  const current = steps[step];
  if (!current) return null;
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())}>
      <DialogContent className="w-[calc(100%-1.5rem)] max-w-md rounded-lg p-5">
        <DialogHeader className="text-left">
          <div className="mb-2 text-primary">{current.icon}</div>
          <DialogTitle className="pr-8 text-2xl">{current.title}</DialogTitle>
          <DialogDescription className="pt-2 text-base leading-relaxed text-foreground">
            {current.body}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-2 pt-2">
          <Button variant="ghost" className="h-12" onClick={close}>
            Skip
          </Button>
          <span className="ml-auto font-mono text-sm text-muted-foreground">
            {step + 1} / {steps.length}
          </span>
          {step > 0 && (
            <Button
              variant="secondary"
              className="h-12"
              onClick={() => setStep((value) => value - 1)}
            >
              Back
            </Button>
          )}
          <Button
            className="h-12 min-w-24"
            onClick={() => (step === steps.length - 1 ? close() : setStep((value) => value + 1))}
          >
            {step === steps.length - 1 ? "Done" : "Next"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
