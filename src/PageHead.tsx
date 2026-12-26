import { Say } from "./Say";
import type { LucideIcon } from "lucide-react";

// The header every working page shares: a compact dark panel, an icon, the title, and one number that matters on that page.
export function PageHead({ icon: Icon, title, sub, stat, statLabel, tone = "mint", plain = false }: { /** no picture: the page behind a choice has its offers to show */ plain?: boolean; icon: LucideIcon; title: string; sub?: React.ReactNode; stat?: React.ReactNode; statLabel?: string; tone?: "mint" | "amber" | "sky" | "violet" }) {
  return (
    <header className={"pHead p-" + tone + (plain ? " pPlain" : "")}>
      <span className="pSweep" aria-hidden="true" />
      <span className="pIcon" aria-hidden="true"><Icon size={22} /></span>
      <div className="pText">
        <h1><Say>{title}</Say></h1>
        {sub && <p>{sub}</p>}
      </div>
      {stat != null && <div className="pStat"><b>{stat}</b>{statLabel && <small>{statLabel}</small>}</div>}
    </header>
  );
}
