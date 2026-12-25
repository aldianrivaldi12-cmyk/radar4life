import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BadgeCheck, BellPlus, ExternalLink, Newspaper, Share2 } from "lucide-react";
import { Go } from "./Go";
import { Row } from "./Row";
import { ShopMark } from "./ShopRow";
import { type Item, cachedOnline, fetchOnline, navigate } from "./lib";
import { HOURS_26, SALES, SALES_OVER, STRIP_OVER, WAITING, saleIcs } from "./sales";
import { type Aisle, type Win, deepest, soonest, street } from "./street";
import { useClock } from "./SaleStrip";
import "./sales.css";
import "./street.css";

/* A street of shop windows (25 December 2026): the shop's own sign above, its figure in the window as large as it goes. Which windows, and why: street.ts. */
const F = (t: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", ...o }).format(new Date(t * 1000));
const dm = (t: number) => F(t, { day: "numeric", month: "short" });
const SHARE = "All the winter sales on one street, biggest cuts first: https://radar4life.com/sales";
const AISLES: [Aisle | "all", string][] = [["all", "All"], ["fashion", "Fashion"], ["home", "Home"], ["kids", "Kids"], ["beauty", "Beauty"], ["tech", "Tech"]];
function remind(id: string) {
  const s = SALES.find(x => x.id === id); if (!s) return;
  const a = document.createElement("a"), u = URL.createObjectURL(new Blob([saleIcs(s)], { type: "text/calendar;charset=utf-8" }));
  a.href = u; a.download = "radar4life-sale.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
const Fig = ({ w }: { w: Win }) => <span className="stFig">{w.word && <i>{w.word}</i>}<span><b data-len={w.gbp || w.pct == null ? "m" : undefined}>{w.pct ?? w.gbp ?? "Sale"}</b>{(w.pct != null || w.gbp) && <u>{w.pct != null && <em>%</em>}off</u>}</span></span>;

/** Terracotta for the deepest cuts, then ink and white in turn like a checked floor, so no wall of one colour. */
const tones = (l: Win[]): [Win, string][] => { let n = 0; return l.map((w, k) => [w, k === 0 || (w.pct ?? 0) >= 70 || w.word === "At least" ? "deep" : w.pic ? "ink" : ["ink", "pale", "pale", "ink"][n++ % 4]]); };
function Window({ w, now, lead, tone }: { w: Win; now: number; lead?: boolean; tone: string }) {
  const [bad, setBad] = useState(false), pic = !bad && w.pic, left = w.end != null ? Math.ceil((w.end - now) / 86400) : 99;
  return <li className={`st${lead ? " lead" : ""}${pic ? " pic" : ""} ${tone}`}>
    <a href={w.url} target="_blank" rel="noopener noreferrer">
      <span className="stSign"><ShopMark name={w.shop} /></span>
      <span className="stGlass">{pic && <img src={pic} alt="" loading={lead ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} />}<Fig w={w} /></span>
      <span className="stLine">{w.line}</span>
    </a>
    <a className="stSrc" href={w.src} target="_blank" rel="noopener noreferrer" aria-label={w.proof === "shop" ? `Read on the page of ${w.shop}, ${dm(w.read)}` : `${w.shop}: reported by a news site, ${dm(w.read)}`}>{w.proof === "shop" ? <BadgeCheck size={15} aria-hidden="true" /> : <Newspaper size={15} aria-hidden="true" />}<span className={left <= 7 ? "soon" : ""}>{w.end != null ? `Until ${dm(w.end)}` : w.proof === "shop" ? `Seen ${dm(w.read)}` : "Reported"}</span></a>
  </li>;
}

export function SalesPage() {
  const now = useClock(60_000), [items, setItems] = useState<Item[] | null>(cachedOnline), [aisle, setAisle] = useState<Aisle | "all">("all"), [ends, setEnds] = useState(false), [more, setMore] = useState(false);
  const load = useCallback(() => { fetchOnline().then(setItems).catch(() => setItems(v => v ?? [])); }, []); useEffect(load, [load]);
  const hour = Math.floor(now / 3600), all = useMemo(() => street(items ?? [], now), [items, hour]); // eslint-disable-line react-hooks/exhaustive-deps
  const fits = (w: Win) => aisle === "all" || w.kinds.includes(aisle), on = all.on.filter(fits).sort(ends ? soonest : deepest), soon = all.soon.filter(fits), wait = WAITING.filter(w => aisle === "all" || (w.kinds as Aisle[]).includes(aisle)).sort((a, b) => a.day.localeCompare(b.day));
  const box = useRef<HTMLUListElement>(null);
  // Every figure lands once, when its window comes into sight.
  useEffect(() => {
    const e = box.current; if (!e || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(v => v.filter(x => x.isIntersecting).forEach((x, k) => { io.unobserve(x.target); x.target.querySelector(".stFig>span")?.animate?.([{ scale: "1" }, { scale: "1.16", offset: 0.45 }, { scale: ".97", offset: 0.75 }, { scale: "1" }], { duration: 520, delay: 90 * k, easing: "ease-out" }); }), { threshold: 0.6 });
    for (const li of e.children) io.observe(li); return () => io.disconnect();
  }, [aisle, ends, on.length, more]);
  if (now > SALES_OVER) return <div className="sl"><h1>The winter sales are over</h1><p className="slNote">See what is cheap today instead.</p><button type="button" className="slBtn" onClick={() => navigate("/online")}>Online offers</button></div>;
  const top = Math.max(0, ...on.filter(w => w.proof === "shop").map(w => w.pct ?? 0)), boxing = now < Date.UTC(2026, 11, 27) / 1000, show = more ? on : on.slice(0, 21);
  return (
    <div className="sl stPage">
      <header className="stHead"><h1>{items === null ? "Sales on now" : <><b>{on.length}</b> {on.length === 1 ? "sale" : "sales"} on now</>}</h1><p>{top ? `Up to ${top}% off. ` : ""}{ends ? "The first to end stand first." : "The biggest cuts stand first."}</p></header>
      <Row className="slChips" label="Type of shop">{AISLES.map(([k, l]) => <button type="button" key={k} className={k === aisle ? "on" : ""} aria-pressed={k === aisle} onClick={() => { setAisle(k); setMore(false); }}>{l}</button>)}</Row>
      <div className="stSort" role="group" aria-label="Order"><button type="button" aria-pressed={!ends} onClick={() => setEnds(false)}>Biggest cut</button><button type="button" aria-pressed={ends} onClick={() => setEnds(true)}>Ends first</button></div>
      {items === null ? <ul className="stStreet" aria-hidden="true">{[0, 1, 2, 3, 4].map(k => <li key={k} className={"st wait" + (k ? "" : " lead")}><span className="stSign" /><span className="stGlass" /></li>)}</ul>
        : on.length ? <ul className="stStreet" ref={box}>{tones(show).map(([w, t], k) => <Window key={w.id} w={w} now={now} lead={k === 0} tone={t} />)}</ul>
        : <p className="slNote">None that we have checked. Try another type.</p>}
      {!more && on.length > 21 && <button type="button" className="slBtn wide stMore" onClick={() => setMore(true)}>The other {on.length - 21} shops</button>}

      {soon.length > 0 && <section aria-labelledby="stSoon" className="stNext"><h2 id="stSoon">Opening next</h2>
        <ul>{soon.map(w => <li key={w.id}><span className="stSign"><ShopMark name={w.shop} /></span><span className="stDay"><b>{F(w.start, { weekday: "long" })}</b><small>{F(w.start, { day: "numeric", month: "long" })}{w.dayOnly ? "" : `, ${F(w.start, { hour: "numeric", hour12: true }).replace(/\s/g, "").toLowerCase()}`}</small></span><button type="button" onClick={() => remind(w.id)}><BellPlus size={18} aria-hidden="true" />Remind me</button></li>)}</ul></section>}

      <Go className="stHunt" to="/hunt" go={navigate}><b>Not sure where to start?</b><span>Twelve good offers, one by one</span></Go>

      {wait.length > 0 && now < STRIP_OVER && <section aria-labelledby="slWait">
        <div className="slHead"><h3 id="slWait">No date yet</h3></div>
        <p className="slNote">These shops had not given a 2026 date when we looked. This is when they started last year.</p>
        <ul className="stWait">{wait.map(w => <li key={w.shop}><a href={w.url} target="_blank" rel="noopener noreferrer"><b>{w.shop}</b><span>{w.last}</span><ExternalLink size={15} aria-hidden="true" /></a></li>)}</ul>
      </section>}

      {boxing && <section aria-labelledby="slOpen">
        <div className="slHead"><h3 id="slOpen">Who is open on Boxing Day</h3></div>
        <ul className="stOpen">{[...HOURS_26].sort((a, b) => Number(b.open) - Number(a.open)).map(h => <li key={h.shop} className={h.open ? "yes" : "no"}><span className="stSign"><ShopMark name={h.shop} /></span><a href={h.src} target="_blank" rel="noopener noreferrer"><b>{h.open ? "Open" : "Closed"}</b><span>{h.line}</span></a></li>)}</ul>
        <p className="slNote">Saturday 26 December. Hours differ by branch, so check yours before you travel.</p>
      </section>}

      <section className="slTips" aria-labelledby="slTips">
        <h3 id="slTips">Before you buy</h3>
        <p><b>Online, you can usually change your mind.</b> You normally have 14 days after delivery to cancel, sale items included. Personalised and some sealed goods are different. <a href="https://www.gov.uk/accepting-returns-and-giving-refunds" target="_blank" rel="noopener noreferrer">GOV.UK rules</a></p>
        <p><b>In a shop, ask first.</b> Shops do not have to take back something just because you changed your mind. Faulty goods are covered in a sale too.</p>
      </section>

      <a className="slBtn wide" href={"https://wa.me/?text=" + encodeURIComponent(SHARE)} target="_blank" rel="noopener noreferrer"><Share2 size={18} aria-hidden="true" />Share on WhatsApp</a>
      <p className="slNote">No shop paid to be here, they are not our partners, and these are not affiliate links. The tick means we read it on the shop's own page. The newspaper means a news site reported it.</p>
    </div>
  );
}
