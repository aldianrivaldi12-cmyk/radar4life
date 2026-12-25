import { Scene } from "./Scene";
import { type ReactNode, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Roll } from "./Deck";
import { Go } from "./Go";
import { navigate, type useLocation } from "./lib";
import { RIGHTS } from "./rights";
import { TARIFFS } from "./tariffs";
import { stand } from "./tilt";
import "./depth.css";
import { ukClock } from "./today";

/* Money help is a bill read the other way round: what could come off, line by line, with the amount where a bill has it. Every figure comes from our own checked lists or the live pump prices. */
const Line = ({ to, name, line, children }: { to: string; name: string; line: string; children: ReactNode }) => <li><Go to={to} go={navigate}><span><b>{name}</b><small>{line}</small></span><strong>{children}</strong><ChevronRight size={18} aria-hidden="true" /></Go></li>;
export function MoneyBoard({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { lat, lng } = geo.loc, [pump, setPump] = useState<number | null>(null), now = Date.now();
  useEffect(() => { let on = true; setPump(null); fetch(`/api/fuel?lat=${lat}&lng=${lng}&fuel=e10&radius=8`).then(r => (r.ok ? r.json() : null)).then((d: { stations?: { pence: number; brand?: string; name: string }[] } | null) => { const s = d?.stations?.find(x => !/costco/i.test(`${x.brand ?? ""} ${x.name}`)); if (on && s) setPump(s.pence); }).catch(() => { /* the line then says it in words */ }); return () => { on = false; }; }, [lat, lng]);
  const schemes = RIGHTS.reduce((n, g) => n + g.items.length, 0), cheap = Math.min(...TARIFFS.filter(t => !t.mobile).map(t => t.price)), jan = ukClock(now / 1000).date <= "2027-03-31";
  return (
    <div className="bi">
      <Scene id="money" title="Shorten your bills" big={jan ? "£100" : `£${cheap % 1 ? cheap.toFixed(2) : cheap}`} pre={jan ? undefined : "Broadband from"} unit={jan ? "towards energy" : "a month"} seal={{ big: String(schemes), post: "schemes" }}><p>{jan ? "For most homes in council tax bands A to D." : "If you get certain benefits."}</p></Scene>
      <section className="biPaper" ref={stand} aria-label="Money help">
        <header><b>Worth checking</b><span>{new Date(now).toLocaleDateString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "long", year: "numeric" })}</span></header>
        <ul>
          {jan && <Line to="/january" name="Energy payment" line="Most homes in council tax bands A to D"><i>£</i><Roll text="100" /></Line>}
          <Line to="/social-tariffs" name="Broadband" line="A month, if you get certain benefits"><small>from</small><i>£</i><Roll text={cheap % 1 ? cheap.toFixed(2) : String(cheap)} /></Line>
          <Line to="/fuel" name="Petrol" line="Cheapest pump close to you, a litre">{pump ? <><Roll text={pump.toFixed(1)} /><i>p</i></> : <small>See prices</small>}</Line>
          <Line to="/free-help" name="Help you may be owed" line="Straight to the official pages"><Roll text={String(schemes)} /><small>schemes</small></Line>
          <Line to="/learn" name="Courses and books" line="With a library card, or none"><i>£</i><Roll text="0" /></Line>
        </ul>
        <div className="biSlip"><p><b>Which ones fit you?</b> A few taps. Your answers stay on this phone.</p><Go to="/savings" go={navigate}>Check my bills</Go></div>
      </section>
      <p className="rmFoot">We earn nothing from the official links. Rules differ in England, Scotland, Wales and Northern Ireland, so check the official page before you count on it.</p>
    </div>
  );
}
