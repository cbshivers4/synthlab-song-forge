import { BarChart3 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { usePlan } from "@/lib/synclab/plan";
import { TEST_MODE } from "@/lib/synclab/test-mode";
import { openFounderDashboard } from "@/lib/founder/links";
import { NO_BADGES, badgeLabel, badgeSummary, badgeTotal } from "@/lib/founder/badges";
import { founderBadgesQuery } from "@/components/founder/founder-queries";

/** Uses the same founder visibility as Settings; the dashboard still verifies access. */
export function FounderAnalyticsShortcut({ rail = false }: { rail?: boolean }) {
  const { tier } = usePlan();
  const founder = tier === "founder";
  const { data = NO_BADGES } = useQuery({ ...founderBadgesQuery, enabled: founder && !TEST_MODE });
  if (!founder) return null;
  const total = badgeTotal(data);
  const summary = badgeSummary(data);
  // Go straight to what is waiting: messages first, then sign-ins, then new accounts.
  const tab = data.messages ? "messages" : data.logins ? "logins" : data.accounts ? "accounts" : "";
  return (
    <Button
      variant="ghost"
      size="sm"
      className={rail ? "pz-tab relative shrink-0" : "relative shrink-0 gap-2"}
      title={summary ? `Founder Analytics: ${summary}` : "Open Founder Analytics in a new tab"}
      aria-label="Analytics"
      onClick={() => openFounderDashboard(tab || undefined)}
    >
      <BarChart3 className="size-4" />
      <span className={rail ? undefined : "hidden xl:inline"}>Analytics</span>
      {total > 0 && (
        <span
          data-testid="founder-badge"
          aria-label={summary}
          className={
            (rail ? "absolute right-1 top-1 " : "") +
            "min-w-5 rounded-full bg-destructive px-1.5 text-center text-[11px] font-bold leading-5 text-destructive-foreground"
          }
        >
          {badgeLabel(total)}
        </span>
      )}
    </Button>
  );
}
