import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Roll } from "./Deck";
import { Go } from "./Go";
import { navigate, type useLocation } from "./lib";
import { RIGHTS } from "./rights";
import { TARIFFS } from "./tariffs";
import { ukClock } from "./today";
import "./rooms.css";

/* Money help (24 December 2026): what each door is worth, instead of six stock photos. Every figure is read from our own checked lists or the live pump prices. */
function Door({ to, fig, name, line, look, wide, k }: { to: string; fig: ReactNode; name: string; line: string; look: string; wide?: boolean; k: number }) {
  return <Go to={to} go={navigate} className={`mb m-${look}${wide ? " wide" : ""}`} style={{ "--k": k } as CSSProperties}><span className="mbFig">{fig}</span><span className="mbSay"><b>{name}</b><small>{line}</small></span><ChevronRight size={20} aria-hidden="true" /></Go>;
}
export function MoneyBoard({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { lat, lng } = geo.loc, [pump, setPump] = useState<number | null>(null);
  useEffect(() => { let on = true; setPump(null); fetch(`/api/fuel?lat=${lat}&lng=${lng}&fuel=e10&radius=8`).then(r => (r.ok ? r.json() : null)).then((d: { stations?: { pence: number; brand?: string; name: string }[] } | null) => { const s = d?.stations?.find(x => !/costco/i.test(`${x.brand ?? ""} ${x.name}`)); if (on && s) setPump(s.pence); }).catch(() => { /* the door then says it in words */ }); return () => { on = false; }; }, [lat, lng]);
  const schemes = RIGHTS.reduce((n, g) => n + g.items.length, 0), cheap = Math.min(...TARIFFS.filter(t => !t.mobile).map(t => t.price)), jan = ukClock(Date.now() / 1000).date <= "2027-03-31";
  return (
    <div className="mbPage">
      <header className="rmHead"><h1>Keep more of your money</h1><p>What each door can be worth. Free to use, no account.</p></header>
      <section className="mbGrid" aria-label="Money help">
        <Door k={0} wide look="main" to="/savings" fig={<><Roll text={String(schemes + TARIFFS.length)} /><em>ways to check</em></>} name="Find what fits you" line="A few taps. Your answers stay on this phone." />
        {jan && <Door k={1} look="jan" to="/january" fig={<><i>£</i><Roll text="100" /></>} name="Energy payment" line="Most homes in council tax bands A to D" />}
        <Door k={2} look="net" to="/social-tariffs" fig={<><small>from</small><i>£</i><Roll text={cheap % 1 ? cheap.toFixed(2) : String(cheap)} /></>} name="Broadband a month" line="If you get certain benefits" />
        <Door k={3} look="fuel" to="/fuel" fig={pump ? <><Roll text={pump.toFixed(1)} /><em>p</em></> : <em>Petrol</em>} name="Cheapest pump" line="Official prices, close to you" />
        <Door k={4} look="help" to="/free-help" fig={<><Roll text={String(schemes)} /><em>schemes</em></>} name="Help you may be owed" line="Straight to the official pages" />
        <Door k={5} wide={jan} look="learn" to="/learn" fig={<><i>£</i><Roll text="0" /></>} name="Courses and books" line="With a library card, or none" />
      </section>
      <p className="rmFoot">We earn nothing from the official links. Rules differ in England, Scotland, Wales and Northern Ireland, so check the official page before you count on it.</p>
    </div>
  );
}
