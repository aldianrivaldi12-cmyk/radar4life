import { CalendarDays, Wallet } from "lucide-react";
import { Tiles } from "./Tiles";
import { PIC } from "./pics";
import { PageHome } from "./PageHome";
import { RIGHTS } from "./rights";
import { TARIFFS } from "./tariffs";
import { navigate } from "./lib";

// One door to the four money pages, so people do not have to know their names.
export function MoneyPage() {
  return (
    <>
      <PageHome tone="money" icon={Wallet} eyebrow="Radar4Life · Money help" title="Keep more of" accent="your money."
        sub="Official help and cheaper bills."
        stats={[[RIGHTS.reduce((n, g) => n + g.items.length, 0), "official schemes"], [TARIFFS.length, "social tariff plans"], ["£0", "to use"]]}>
        <button type="button" className="main" onClick={() => navigate("/savings")}>Find what I could claim</button>
        <button type="button" onClick={() => navigate("/january")}><CalendarDays size={16} aria-hidden="true" /> January Shield</button>
      </PageHome>
      <h3 className="phHead">Where do you want to save?</h3>
      <Tiles wide tiles={[
        { to: "/savings", photo: PIC.savings, name: "Savings Finder", line: "Stop paying for what you don't need" },
        { to: "/social-tariffs", photo: PIC.broadband, name: "Cheaper broadband", line: "If you get benefits" },
        { to: "/free-help", photo: PIC.help, name: "Free help", line: "Support you may be missing" },
        { to: "/january", photo: PIC.january, name: "January Shield", line: "Get through January" },
        { to: "/fuel", photo: PIC.fuel, name: "Cheaper fuel", line: "Petrol and diesel near you" },
        { to: "/learn", photo: PIC.learn, name: "Learn and borrow", line: "Free courses and books" },
      ]} />
    </>
  );
}
