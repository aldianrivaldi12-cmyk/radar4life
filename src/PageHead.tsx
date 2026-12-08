import type { LucideIcon } from "lucide-react";

// The header every working page shares: a compact dark panel, an icon, the title, and one number that matters on that page.
export function PageHead({ icon: Icon, title, sub, stat, statLabel, tone = "mint" }: { icon: LucideIcon; title: string; sub?: React.ReactNode; stat?: React.ReactNode; statLabel?: string; tone?: "mint" | "amber" | "sky" | "violet" }) {
  return (
    <header className={"pHead p-" + tone}>
      <span className="pSweep" aria-hidden="true" />
      <span className="pIcon" aria-hidden="true"><Icon size={22} /></span>
      <div className="pText">
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {stat != null && <div className="pStat"><b>{stat}</b>{statLabel && <small>{statLabel}</small>}</div>}
    </header>
  );
}
