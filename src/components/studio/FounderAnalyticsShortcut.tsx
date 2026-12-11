import { BarChart3 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlan } from "@/lib/synclab/plan";
import { openFounderDashboard } from "@/lib/founder/links";

/** Uses the same founder visibility as Settings; the dashboard still verifies access. */
export function FounderAnalyticsShortcut({ rail = false }: { rail?: boolean }) {
  const { tier } = usePlan();
  if (tier !== "founder") return null;
  return (
    <Button
      variant="ghost"
      size="sm"
      className={rail ? "pz-tab shrink-0" : "shrink-0 gap-2"}
      title="Open Founder Analytics in a new tab"
      onClick={() => openFounderDashboard()}
    >
      <BarChart3 className="size-4" />
      <span>Analytics</span>
    </Button>
  );
}
