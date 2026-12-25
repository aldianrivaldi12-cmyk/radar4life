import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BadgeCheck, BellPlus, Bookmark, ChevronDown, ExternalLink, Newspaper, Share2, X } from "lucide-react";
import { Go } from "./Go";
import { Row } from "./Row";
import { ShopMark } from "./ShopRow";
import { type Item, cachedOnline, fetchOnline, navigate, useSaved } from "./lib";
import { Stickers } from "./Stickers";
import { HOURS_26, SALES, SALES_OVER, STRIP_OVER, WAITING, saleIcs } from "./sales";
import { type Aisle, type Win, deepest, glass, soonest, street } from "./street";
import { useClock } from "./SaleStrip";
import "./sales.css";
import "./street.css";

/* Sale stickers on a shop window: src/Stickers.tsx. Which shops, and in what order: street.ts. */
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

/** One sale on one quiet line: the shop, what it takes off, and the last day when the shop gives one. */
const Line = ({ w, ends, onOpen }: { w: Win; ends: boolean; onOpen: (w: Win) => void }) => <li><button type="button" onClick={() => onOpen(w)}><b>{w.shop}</b><span>{w.pct != null || w.gbp ? <>{w.proof !== "shop" ? "Reported " : ""}{w.proof !== "shop" ? w.word.toLowerCase() : w.word} <strong>{w.pct != null ? `${w.pct}%` : w.gbp}</strong></> : "Sale on"}</span>{w.end != null && <small>{ends ? "Last day " : "Until "}{dm(w.end)}</small>}</button></li>;

export function SalesPage() {
  const now = useClock(60_000), [items, setItems] = useState<Item[] | null>(cachedOnline), [aisle, setAisle] = useState<Pick>("all"), [whole, setWhole] = useState(false), [open, setOpen] = useState<Win | null>(null);
  const load = useCallback(() => { fetchOnline().then(setItems).catch(() => setItems(v => v ?? [])); }, []); useEffect(load, [load]);
  const hour = Math.floor(now / 3600), all = useMemo(() => street(items ?? [], now), [items, hour]); // eslint-disable-line react-hooks/exhaustive-deps
  const ends = aisle === "ends", on = useMemo(() => all.on.filter(w => aisle === "all" || (aisle === "ends" ? w.end != null : w.kinds.includes(aisle))).sort(aisle === "ends" ? soonest : deepest), [all, aisle]), { wall, rest } = useMemo(() => (aisle === "ends" ? { wall: [], rest: on } : glass(on)), [on, aisle]);
  const soon = all.soon.filter(w => aisle === "all" || ends || w.kinds.includes(aisle as Aisle)), wait = [...WAITING].sort((a, b) => a.day.localeCompare(b.day));
  if (now > SALES_OVER) return <div className="sl"><h1>The winter sales are over</h1><p className="slNote">See what is cheap today instead.</p><button type="button" className="slBtn" onClick={() => navigate("/online")}>Online offers</button></div>;
  const press = (w: Win) => setOpen(o => (o?.id === w.id ? null : w)), top = Math.max(0, ...on.filter(w => w.proof === "shop").map(w => w.pct ?? 0)), boxing = now < Date.UTC(2026, 11, 27) / 1000;
  return (
    <div className="sl stPage">
      <header className="stHead"><h1>{items === null ? "Sales on now" : <><b>{on.length}</b> {ends ? "with an end date" : on.length === 1 ? "sale on now" : "sales on now"}</>}</h1><p>{ends ? "The first to end stand on top." : top ? `Up to ${top}% off, read on the shops’ own pages.` : "The biggest cuts stand first."}</p></header>
      <Row className="slChips" label="Type of shop">{AISLES.map(([k, l]) => <button type="button" key={k} className={k === aisle ? "on" : ""} aria-pressed={k === aisle} onClick={() => { setAisle(k); setWhole(false); setOpen(null); }}>{l}</button>)}</Row>
      {items === null ? <div className="skWait" aria-hidden="true" /> : on.length ? <>{wall.length > 0 && <Stickers list={wall} chosen={open?.id ?? null} onOpen={press} />}
        {rest.length > 0 && (ends || whole ? <ul className="stList" aria-label={ends ? "Sales by last day" : "The other sales"}>{rest.map(w => <Line key={w.id} w={w} ends={ends} onOpen={press} />)}</ul> : null)}
        {rest.length > 0 && !ends && <button type="button" className="stAll" aria-expanded={whole} onClick={() => setWhole(v => !v)}>{whole ? "Show only the biggest" : `See the other ${rest.length}`}<ChevronDown size={19} aria-hidden="true" /></button>}</> : <p className="slNote">None that we have checked. Try another type.</p>}
      {open && <Pane w={open} now={now} onClose={() => setOpen(null)} />}

      {soon.length > 0 && <section aria-labelledby="stSoon" className="stNext"><h2 id="stSoon">Opening next</h2>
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

      <a className="slBtn wide" href={"https://wa.me/?text=" + encodeURIComponent(SHARE)} target="_blank" rel="noopener noreferrer"><Share2 size={18} aria-hidden="true" />Share on WhatsApp</a>
      <p className="slNote">No shop paid to be here, they are not our partners, and these are not affiliate links. The tick means we read it on the shop's own page. The newspaper means a news site reported it.</p>
    </div>
  );
}
