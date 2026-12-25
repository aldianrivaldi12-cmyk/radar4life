import { useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Clock, Copy, MapPin, Store } from "lucide-react";
import { type Item, formatCheckedDate, navigate } from "./lib";
import { Go } from "./Go";
import { Solid } from "./Solid";
import { TagText } from "./PriceTile";
import { codeOf, endWords, face, what, type Shelves } from "./steals";

// The shop window on Home: real offers with the shop's own picture or its name, instead of counters that only say how many there are.
const Mark = ({ domain }: { domain?: string | null }) => {
  const [bad, setBad] = useState(false);
  return domain && !bad ? <img className="twMark" src={`/api/brand/${domain}`} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} /> : <span className="twMark no" aria-hidden="true"><Store /></span>;
};
function CopyCode({ code }: { code: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className={"twCode" + (done ? " ok" : "")} aria-label={`Copy code ${code}`} onClick={() => { try { navigator.clipboard.writeText(code).then(() => { setDone(true); setTimeout(() => setDone(false), 2200); }).catch(() => {}); } catch { /* clipboard blocked: the code can still be read */ } }}><b>{code}</b><span role="status">{done ? <><Check size={16} aria-hidden="true" />Copied</> : <><Copy size={16} aria-hidden="true" />Copy</>}</span></button>;
}
const EDGE = { free: "#00402d", code: "#c9c2ac", off: "#6d2010", price: "#a98a2a", food: "#a98a2a" } as const;
function Ticket({ item, now, onOpen }: { item: Item; now: number; onOpen: (i: Item) => void }) {
  const [bad, setBad] = useState(false);
  // No food photos in the window, and a code keeps its own ink ticket.
  const f = face(item), pic = !bad && f.look !== "food" && f.look !== "code" && item.ogImageUrl, code = codeOf(item), end = endWords(item, now), shop = item.placeName.split(",")[0], fig = <><TagText t={f.tag} />{f.was && <s>{f.was}</s>}</>;
  return (
    <li className={`tw l-${f.look}${pic ? " pic" : ""}`}>
      <button type="button" className="twOpen" onClick={() => onOpen(item)}>
        {pic ? <span className="twTop"><img src={pic} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} /><Solid shape="twHang" deep={2} step={1.2} edge="#6d2010" className="z-hang">{fig}</Solid></span>
          : <span className="twTop"><Solid shape="twObj" deep={2} step={1.4} edge={EDGE[f.look]} className={`z-obj o-${f.look}`}>{fig}</Solid></span>}
        <span className="twShop"><Mark domain={item.brandDomain} />{shop}{item.sponsored && <em>Ad</em>}</span>
        <span className="twWhat">{what(item)}</span>
        {code && <span className={"twSeen" + (end && !end.startsWith("Until") ? " soon" : "")}>{end ?? formatCheckedDate(item.checkedAt)}</span>}
      </button>
      {code ? <CopyCode code={code} /> : <span className={"twFoot" + (end && !end.startsWith("Until") ? " soon" : "")}>{end ? <><Clock size={15} aria-hidden="true" />{end}</> : item.distanceMiles != null && !item.online ? <><MapPin size={15} aria-hidden="true" />{item.distanceMiles.toFixed(1)} miles</> : formatCheckedDate(item.checkedAt)}</span>}
    </li>
  );
}
export function Shelf({ id, title, note, side, items, now, onOpen }: { id: string; title: string; note?: string; side?: { to: string; text: string }; items: Item[]; now: number; onOpen: (i: Item) => void }) {
  const row = useRef<HTMLUListElement>(null), go = (d: number) => row.current?.scrollBy({ left: d * row.current.clientWidth * 0.8, behavior: "smooth" });
  if (items.length < 2) return null;
  return <section className="twShelf" aria-labelledby={id}><div className="hoHead"><h2 id={id}>{title}</h2><div className="twNav">{side && <Go to={side.to} go={navigate}>{side.text}</Go>}<button type="button" aria-label={`${title}: back`} onClick={() => go(-1)}><ChevronLeft size={20} aria-hidden="true" /></button><button type="button" aria-label={`${title}: more`} onClick={() => go(1)}><ChevronRight size={20} aria-hidden="true" /></button></div></div>{note && <p className="twNote">{note}</p>}<ul className="twRow" ref={row}>{items.map(i => <Ticket key={i.id} item={i} now={now} onOpen={onOpen} />)}</ul></section>;
}
export function ShopsRow({ shops, total }: { shops: Shelves["shops"]; total: number }) {
  if (shops.length < 6) return null;
  return <section className="twShelf" aria-labelledby="twShops"><div className="hoHead"><h2 id="twShops">Shops with offers on</h2></div>
    <ul className="twShops">{shops.map(s => <li key={s.name}><Go to={`/online?q=${encodeURIComponent(s.name)}`} go={navigate}><Mark domain={s.domain} /><b>{s.name}</b><small>{s.n === 1 ? "1 offer" : `${s.n} offers`}</small></Go></li>)}</ul>
    <Go to="/online" go={navigate} className="hoAll">See all {total} online offers<ChevronRight size={18} aria-hidden="true" /></Go></section>;
}
/** The shelf while its offers load: the same height, so nothing jumps. */
export const ShelfWait = ({ title }: { title: string }) => <section className="twShelf" aria-hidden="true"><div className="hoHead"><h2>{title}</h2></div><ul className="twRow">{[0, 1, 2, 3, 4].map(k => <li key={k} className="tw wait"><span className="twTop" /></li>)}</ul></section>;
