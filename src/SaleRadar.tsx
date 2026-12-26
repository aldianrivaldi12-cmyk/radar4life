import { Say } from "./Say";
import { Scene } from "./Scene";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BadgeCheck, BellPlus, Bookmark, ChevronDown, ExternalLink, Newspaper, Share2, X } from "lucide-react";
import { Go } from "./Go";
import { Row } from "./Row";
import { ShopMark } from "./ShopRow";
import { type Item, cachedOnline, fetchOnline, navigate, useSaved } from "./lib";
import { creditsFor, photoOf } from "./shopPhotos";
import { MARKS } from "./marks";
import { HOURS_26, SALES, SALES_OVER, STRIP_OVER, WAITING, saleIcs } from "./sales";
import { type Aisle, type Win, deepest, shelves, soonest, street } from "./street";
import { useClock } from "./SaleStrip";
import "./sales.css";
import "./street.css";

/* The sales on shelves (25 December 2026, his choice B out of three): a photo of the shop or of what it sells, its real mark when there is none. Which shops, and in what order: street.ts. */
const OWN = /^(frugi|beaverbrooks|ikea|not on the high street)$/i; // the shop's own picture was looked at and shows what is on sale
const F = (t: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", ...o }).format(new Date(t * 1000));
const dm = (t: number) => F(t, { day: "numeric", month: "short" });
const SHARE = "All the winter sales in one place, biggest cuts first: https://radar4life.com/sales";
type Pick = Aisle | "all" | "ends";
const AISLES: [Pick, string][] = [["all", "All"], ["ends", "Ends first"], ["fashion", "Fashion"], ["home", "Home"], ["kids", "Kids"], ["beauty", "Beauty"], ["tech", "Tech"]];
function remind(id: string) {
  const s = SALES.find(x => x.id === id); if (!s) return;
  const a = document.createElement("a"), u = URL.createObjectURL(new Blob([saleIcs(s)], { type: "text/calendar;charset=utf-8" }));
  a.href = u; a.download = "radar4life-sale.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
const Fig = ({ w }: { w: Win }) => <span className="stFig">{w.word && <i>{w.word}</i>}<span><b data-len={w.gbp || w.pct == null ? "m" : undefined}>{w.pct ?? w.gbp ?? "Sale"}</b>{(w.pct != null || w.gbp) && <u>{w.pct != null && <em>%</em>}off</u>}</span></span>;

/** What a sticker says when you press it: what is on sale, until when, where we read it, and the way to the shop. */
function Pane({ w, now, onClose }: { w: Win; now: number; onClose: () => void }) {
  const go = useRef<HTMLAnchorElement>(null), saved = useSaved(), mine = w.item != null && saved.ids.includes(w.item);
  useEffect(() => { const from = document.activeElement as HTMLElement | null; go.current?.focus({ preventScroll: true }); const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; addEventListener("keydown", k); return () => { removeEventListener("keydown", k); from?.focus?.({ preventScroll: true }); }; }, [w.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return createPortal(<div className="skPane" role="dialog" aria-label={w.shop}>
    <button type="button" className="skX" onClick={onClose} aria-label="Close"><X size={20} aria-hidden="true" /></button>
    <span className="skName"><ShopMark name={w.shop} /></span><Fig w={w} />
    <p><b>{w.line}</b><a href={w.src} target="_blank" rel="noopener noreferrer">{w.proof === "shop" ? <BadgeCheck size={16} aria-hidden="true" /> : <Newspaper size={16} aria-hidden="true" />}{w.proof === "shop" ? `Read on the shop's own page, ${dm(w.read)}` : `Reported by a news site, ${dm(w.read)}`}</a><span>{w.end != null ? `Until ${dm(w.end)}` : "The shop gives no end date"}</span></p>
    {w.note && now < w.start + 4 * 86400 && <small>{w.note}</small>}
    <div><a ref={go} className="skGo" href={w.url} target="_blank" rel="noopener noreferrer">Go to the shop<ExternalLink size={17} aria-hidden="true" /></a>{w.item != null && <button type="button" className="skKeep" aria-pressed={mine} onClick={() => saved.toggle(w.item!)}><Bookmark size={19} fill={mine ? "currentColor" : "none"} aria-hidden="true" />{mine ? "Saved" : "Save"}</button>}</div>
  </div>, document.body);
}

const picOf = (w: Win) => (OWN.test(w.shop) && w.pic) || photoOf(w.shop);
const said = (w: Win) => (w.pct != null || w.gbp ? <>{w.word && w.word + " "}<b>{w.pct != null ? `${w.pct}%` : w.gbp}</b> off</> : <b>Sale</b>);
/** One sale: the picture with the cut on it, the shop, what is on sale. Without a picture the shop's real mark stands there, or its name. */
function Card({ w, eager, ends, onOpen }: { w: Win; eager?: boolean; ends?: boolean; onOpen: (w: Win) => void }) {
  const [bad, setBad] = useState(false), pic = !bad && picOf(w), name = !pic && !MARKS[w.shop], until = w.end != null && `Until ${dm(w.end)}`;
  return <li><button type="button" className="svCard" onClick={() => onOpen(w)}>
    <span className="svPic">{pic ? <img src={pic} alt="" loading={eager ? "eager" : "lazy"} decoding="async" onError={() => setBad(true)} /> : <span className="svMark"><ShopMark name={w.shop} /></span>}<span className="svCut">{said(w)}</span></span>
    <b className="svName">{name ? w.line : w.shop}</b><small className={ends || w.proof !== "shop" ? "end" : ""}>{w.proof !== "shop" ? (until ? `${until}, reported` : "Reported in the news") : until || (name ? "" : w.line)}</small></button></li>;
}

export function SalesPage() {
  const now = useClock(60_000), [items, setItems] = useState<Item[] | null>(cachedOnline), [aisle, setAisle] = useState<Pick>("all"), [open, setOpen] = useState<Win | null>(null);
  const load = useCallback(() => { fetchOnline().then(setItems).catch(() => setItems(v => v ?? [])); }, []); useEffect(load, [load]);
  const hour = Math.floor(now / 3600), all = useMemo(() => street(items ?? [], now), [items, hour]); // eslint-disable-line react-hooks/exhaustive-deps
  const ends = aisle === "ends", on = useMemo(() => all.on.filter(w => aisle === "all" || (aisle === "ends" ? w.end != null : w.kinds.includes(aisle))).sort(aisle === "ends" ? soonest : deepest), [all, aisle]), rows = useMemo(() => shelves(all.on, w => !!picOf(w)), [all]);
  const soon = all.soon.filter(w => aisle === "all" || ends || w.kinds.includes(aisle as Aisle)), wait = [...WAITING].sort((a, b) => a.day.localeCompare(b.day));
  if (now > SALES_OVER) return <div className="sl"><h1><Say>The winter sales are over</Say></h1><p className="slNote">See what is cheap today instead.</p><button type="button" className="slBtn" onClick={() => navigate("/online")}>Online offers</button></div>;
  const pick = (k: Pick) => { setAisle(k); setOpen(null); if (scrollY > 200) scrollTo({ top: 0 }); };
  const press = (w: Win) => setOpen(o => (o?.id === w.id ? null : w)), top = Math.max(0, ...on.filter(w => w.proof === "shop").map(w => w.pct ?? 0)), boxing = now < Date.UTC(2026, 11, 27) / 1000;
  return (
    <div className="sl stPage">
      <Scene id="sales" title={items === null ? "Sales on now" : <>{on.length} {ends ? "with an end date" : on.length === 1 ? "sale on now" : "sales on now"}</>} {...(top && !ends ? { pre: "Up to", big: `${top}%`, unit: "off" } : {})}><p>{ends ? "The first to end stand on top." : top ? "Read on the shops’ own pages." : "The biggest cuts stand first."}</p></Scene>
      <Row className="slChips" label="Type of shop">{AISLES.map(([k, l]) => <button type="button" key={k} className={k === aisle ? "on" : ""} aria-pressed={k === aisle} onClick={() => pick(k)}>{l}</button>)}</Row>
      {items === null ? <div className="skWait" aria-hidden="true" /> : aisle === "all" ? rows.map(r => <section className="svShelf" key={r.key} aria-labelledby={"sv-" + r.key}><h2 id={"sv-" + r.key}><Say>{r.title}</Say>{r.key !== "top" && r.all > r.list.length && <button type="button" onClick={() => pick(r.key as Aisle)}>See all {r.all}</button>}</h2><ul>{r.list.map((w, k) => <Card key={w.id} w={w} eager={r.key === "top" && k < 2} onOpen={press} />)}</ul></section>) : on.length ? <ul className="svAll">{on.map(w => <Card key={w.id} w={w} ends={ends} onOpen={press} />)}</ul> : <p className="slNote">None that we have checked. Try another type.</p>}
      {open && <Pane w={open} now={now} onClose={() => setOpen(null)} />}

      {soon.length > 0 && <section aria-labelledby="stSoon" className="stNext"><h2 id="stSoon"><Say>Opening next</Say></h2>
        <ul>{soon.map(w => <li key={w.id}><span className="stSign"><ShopMark name={w.shop} /></span><span className="stDay"><b>{F(w.start, { weekday: "long" })}</b><small>{F(w.start, { day: "numeric", month: "long" })}{w.dayOnly ? "" : `, ${F(w.start, { hour: "numeric", hour12: true }).replace(/\s/g, "").toLowerCase()}`}</small></span><button type="button" onClick={() => remind(w.id)}><BellPlus size={18} aria-hidden="true" />Remind me</button></li>)}</ul></section>}

      <Go className="stHunt" to="/hunt" go={navigate}><b>Not sure where to start?</b><span>Twelve good offers, one by one</span></Go>


      {boxing && <details className="stMore"><summary>Who is open on Boxing Day<ChevronDown size={19} aria-hidden="true" /></summary>
        <ul className="stOpen">{[...HOURS_26].sort((a, b) => Number(b.open) - Number(a.open)).map(h => <li key={h.shop} className={h.open ? "yes" : "no"}><span className="stSign"><ShopMark name={h.shop} /></span><a href={h.src} target="_blank" rel="noopener noreferrer"><b>{h.open ? "Open" : "Closed"}</b><span>{h.line}</span></a></li>)}</ul>
        <p className="slNote">Saturday 26 December. Hours differ by branch, so check yours before you travel.</p>
      </details>}
      {wait.length > 0 && now < STRIP_OVER && <details className="stMore"><summary>Shops without a date yet<ChevronDown size={19} aria-hidden="true" /></summary>
        <p className="slNote">These shops had not given a 2026 date when we looked. This is when they started last year.</p>
        <ul className="stWait">{wait.map(w => <li key={w.shop}><a href={w.url} target="_blank" rel="noopener noreferrer"><b>{w.shop}</b><span>{w.last}</span><ExternalLink size={15} aria-hidden="true" /></a></li>)}</ul>
      </details>}

      <details className="stMore"><summary>If you change your mind<ChevronDown size={19} aria-hidden="true" /></summary>
        <p><b>Online, you can usually change your mind.</b> You normally have 14 days after delivery to cancel, sale items included. Personalised and some sealed goods are different. <a href="https://www.gov.uk/accepting-returns-and-giving-refunds" target="_blank" rel="noopener noreferrer">GOV.UK rules</a></p>
        <p><b>In a shop, ask first.</b> Shops do not have to take back something just because you changed your mind. Faulty goods are covered in a sale too.</p>
      </details>

      <details className="stMore"><summary>About the photos<ChevronDown size={19} aria-hidden="true" /></summary><p>They show the shops, not what is on sale today.</p><ul className="svBy">{creditsFor(all.on.map(w => w.shop).filter(n => !OWN.test(n))).map(c => <li key={c.shop}><a href={c.page} target="_blank" rel="noopener noreferrer">{c.shop}</a>: {c.by}, {c.lic}</li>)}</ul></details>

      <a className="slBtn wide" href={"https://wa.me/?text=" + encodeURIComponent(SHARE)} target="_blank" rel="noopener noreferrer"><Share2 size={18} aria-hidden="true" />Share on WhatsApp</a>
      <p className="slNote">No shop paid to be here, they are not our partners, and these are not affiliate links. The tick means we read it on the shop's own page. The newspaper means a news site reported it.</p>
    </div>
  );
}
