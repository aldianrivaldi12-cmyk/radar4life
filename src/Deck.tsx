import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { LayoutGrid, Scissors } from "lucide-react";
import type { Hit } from "./engine";
import { Go } from "./Go";
import { KID_DEALS, onDay, ukDate } from "./kids";
import { type Item, navigate } from "./lib";
import { bearingDeg } from "./radar";
import { Curl, Solid } from "./Solid";
import { STRIP_OVER, split } from "./sales";
import { codeOf, face } from "./steals";
import { comingUp, daysTo } from "./season";

/*
  The deck: the live tiles on Home (24 December 2026). Each tile is a small app with its real answer already on it, and opens that app.
  Nothing on a tile is made up: a figure we do not have is left out, and the tile then says in words what the app is for.
*/
export type Pump = { pence: number; brand?: string; name: string; miles?: number };
const BRANDS = /\b(asda|tesco|sainsbury'?s?|morrisons|shell|bp|esso|texaco|jet|gulf|murco|applegreen|harvest energy|co-?op)\b/i;
const pumpName = (p: Pump) => { const s = (BRANDS.exec(`${p.brand ?? ""} ${p.name}`)?.[0] ?? p.brand ?? p.name).toLowerCase(); return s === "bp" ? "BP" : s.replace(/(^|\s)\w/g, c => c.toUpperCase()); };

/** Figures that roll into place, one wheel per digit. Read aloud as one number. */
export function Roll({ text }: { text: string }) {
  return <span className="sxRoll" role="text" aria-label={text}>{[...text].map((c, k) => (/\d/.test(c) ? <span key={k} className="sxWheel" aria-hidden="true"><i style={{ "--d": Number(c), "--k": k } as CSSProperties}>{Array.from({ length: 10 }, (_, d) => <u key={d}>{d}</u>)}</i></span> : <span key={k} aria-hidden="true">{c}</span>))}</span>;
}
/** One app is one real thing: a price board, a ticket, a coupon, a tag, a receipt, a calendar leaf, a bill. The page behind it looks the same. */
const Thing = ({ to, name, line, children }: { to: string; name: string; line: string; children: ReactNode }) => <Go to={to} go={navigate} className="thOne"><span className="thObj">{children}</span><b>{name}</b><small>{line}</small></Go>;

export function Deck({ loc, now, hits, open, later, moneyN, code, onRadar, onMore }: { code?: Item; loc: { lat: number; lng: number; label: string }; now: number; hits: Hit[] | null; open: number; later: string | null; moneyN: number; onRadar: () => void; onMore: () => void }) {
  const [pump, setPump] = useState<Pump | null>(null);
  useEffect(() => {
    let live = true; setPump(null);
    fetch(`/api/fuel?lat=${loc.lat}&lng=${loc.lng}&fuel=e10&radius=8`).then(r => (r.ok ? r.json() : null)).then((d: { stations?: Pump[] } | null) => { const s = d?.stations?.find(x => !/costco/i.test(`${x.brand ?? ""} ${x.name}`)); if (live && s) setPump(s); }).catch(() => { /* the tile then opens the full page */ });
    return () => { live = false; };
  }, [loc.lat, loc.lng]);
  const today = ukDate(now * 1000), deals = KID_DEALS.filter(d => d.price === "Free" && onDay(d, today)), kids = deals.filter((d, k) => deals.findIndex(x => x.place === d.place) === k);
  const sale = split(now), top = now < STRIP_OVER ? Math.max(0, ...sale.live.map(x => Number(/(\d+)%/.exec(x.what)?.[1] ?? 0))) : 0;
  const next = comingUp(now).find(m => daysTo(m, now) > 0), days = next ? daysTo(next, now) : 0;
  // The dots stand where the offers really are: true direction, near ones close to the middle.
  const dots: Item[] = []; const seen = new Set<string>();
  for (const { item: i } of hits ?? []) { if (dots.length >= 9) break; if (i.lat == null || seen.has(i.placeName)) continue; seen.add(i.placeName); dots.push(i); }
  return (
    <section className="th" aria-label="What are you after?">
      <button type="button" className="thOne" onClick={onRadar}><span className="thObj"><Solid shape="tRadar" deep={9} step={1.6} edge="#00402d" className="z-radar"><i aria-hidden="true" />{dots.map((i, k) => { const a = (bearingDeg(loc, i) * Math.PI) / 180, r = 32 + 12 * Math.min(1, Math.sqrt((i.distanceMiles ?? 0) / 8)); return <u key={i.id} aria-hidden="true" style={{ left: `${50 + r * Math.sin(a)}%`, top: `${50 - r * Math.cos(a)}%`, "--k": k } as CSSProperties} />; })}{hits !== null && open > 0 ? <strong><Roll text={String(open)} /></strong> : <strong><small>Quiet</small></strong>}</Solid></span><b>Near you now</b><small>{hits === null ? loc.label : open ? "Turn the radar" : later ?? "Turn the radar"}</small></button>
      <Thing to="/fuel" name="Petrol" line={pump ? `${pumpName(pump)}${pump.miles != null ? `, ${pump.miles.toFixed(1)} miles` : ""}` : "Official prices"}><Solid shape="tPump" deep={13} step={2} edge="#2b2f36" className="z-pump"><small>E10 PETROL</small><strong>{pump ? pump.pence.toFixed(1) : "---.-"}</strong><small>PENCE / LITRE</small></Solid></Thing>
      <Thing to="/kids" name="Kids eat free" line={kids.length > 2 ? "Today, across the UK" : "Which days, which places"}><Solid shape="tTicket" deep={5} step={1.5} edge="#6fae92" className="z-ticket"><strong>{kids.length > 2 ? <Roll text={String(kids.length)} /> : "£0"}</strong><span>{kids.length > 2 ? <>places<br />feed kids<br />free</> : <>meals<br />for<br />children</>}</span></Solid></Thing>
      <Thing to="/online" name="Codes" line={code ? `${code.placeName.split(",")[0]}: ${face(code).tag.big} ${face(code).tag.post}` : "Copy and pay less"}><Solid shape="tCoupon" deep={4} step={1.3} edge="#c9c2ac" className="z-coupon"><Scissors size={18} aria-hidden="true" /><small>{code ? `${face(code).tag.big} ${face(code).tag.post}` : "Your code"}</small><strong>{code ? codeOf(code) : "COPY ME"}</strong></Solid></Thing>
      <Thing to="/sales" name="Sales" line={`${sale.live.length} shops, with dates`}><Solid shape="tTag" deep={7} step={1.4} edge="#6d2010" className="z-tag">{top > 0 ? <><small>up to</small><strong><Roll text={String(top)} />%</strong></> : <strong>SALE</strong>}</Solid></Thing>
      <Thing to="/free-day" name="A £0 day out" line="All of it on one receipt"><Curl className="z-bill" turn={[-10, 5, 9, 13]} rows={[<>Museum<i>£0.00</i></>, <>Library<i>£0.00</i></>, <>Park<i>£0.00</i></>, <strong key="t">£0.00</strong>]} /></Thing>
      {next && <Thing to="/season" name={next.name} line={days === 1 ? "Tomorrow" : `In ${days} days`}><Solid shape="tLeaf" deep={11} step={1.5} edge="#d9d3c2" className="z-leaf"><small>{new Date(`${next.start}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long" })}</small><strong>{Number(next.start.slice(8, 10))}</strong></Solid></Thing>}
      <Thing to="/money" name="Your bills" line="Energy, broadband, council tax"><Curl className="z-paper" turn={[16, -30, 24]} rows={[<small key="h">What could come off</small>, <><u /><u /></>, <strong key="n">{moneyN > 0 ? <><Roll text={String(moneyN)} /> <em>ways</em></> : "£"}</strong>]} /></Thing>
      <button type="button" className="thAll" onClick={onMore} aria-haspopup="dialog"><LayoutGrid size={20} aria-hidden="true" />See all apps</button>
    </section>
  );
}
