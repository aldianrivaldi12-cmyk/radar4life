import { ArrowRight, HandHeart, PiggyBank, ShieldCheck, Wallet, Wifi } from "lucide-react";
import { PageHead } from "./PageHead";
import { navigate } from "./lib";

// One door to the four money pages, so people do not have to know their names.
const DOORS = [
  ["/savings", PiggyBank, "Savings Finder", "Find money you could stop paying.", "#d0f5e4", "#0b5c3e"],
  ["/social-tariffs", Wifi, "Social tariffs", "Cheaper broadband and mobile if you get benefits.", "#dbeafe", "#1e4a99"],
  ["/free-help", HandHeart, "Free help", "Support you may be able to claim.", "#e3dcff", "#4326a0"],
  ["/january", ShieldCheck, "January Shield", "Get through the month after Christmas.", "#fff0bd", "#5a4300"],
] as const;

export function MoneyPage() {
  return (
    <>
      <PageHead icon={Wallet} title="Money help" sub="Pick what you need." />
      <div className="mhList">
        {DOORS.map(([to, Icon, title, sub, bg, fg]) => (
          <button type="button" key={to} className="mhDoor" onClick={() => navigate(to)}>
            <span className="mhIcon" style={{ background: bg, color: fg }}><Icon size={22} aria-hidden="true" /></span>
            <span className="mhText"><b>{title}</b><small>{sub}</small></span>
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        ))}
      </div>
    </>
  );
}
