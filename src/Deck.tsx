import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { AppIcon } from "./AppDock";
import { APPS, type App } from "./apps";
import type { Hit } from "./engine";
import { Go } from "./Go";
import { Horizon } from "./Horizon";
import { KID_DEALS, onDay, ukDate } from "./kids";
import { type Item, navigate } from "./lib";
import { bearingDeg } from "./radar";
import { STRIP_OVER, split } from "./sales";
import { comingUp, daysTo, vibeFor } from "./season";

/*
  The deck: the live tiles on Home (24 December 2026). Each tile is a small app with its real answer already on it, and opens that app.
  Nothing on a tile is made up: a figure we do not have is left out, and the tile then says in words what the app is for.
*/
export type Pump = { pence: number; brand?: string; name: string; miles?: number };
const BRANDS = /\b(asda|tesco|sainsbury'?s?|morrisons|shell|bp|esso|texaco|jet|gulf|murco|applegreen|harvest energy|co-?op)\b/i;
const pumpName = (p: Pump) => { const s = (BRANDS.exec(`${p.brand ?? ""} ${p.name}`)?.[0] ?? p.brand ?? p.name).toLowerCase(); return s === "bp" ? "BP" : s.replace(/(^|\s)\w/g, c => c.toUpperCase()); };
const app = (id: string) => APPS.find(a => a.id === id)!;
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** Figures that roll into place, one wheel per digit. Read aloud as one number. */
export function Roll({ text }: { text: string }) {
  return <span className="sxRoll" role="text" aria-label={text}>{[...text].map((c, k) => (/\d/.test(c) ? <span key={k} className="sxWheel" aria-hidden="true"><i style={{ "--d": Number(c), "--k": k } as CSSProperties}>{Array.from({ length: 10 }, (_, d) => <u key={d}>{d}</u>)}</i></span> : <span key={k} aria-hidden="true">{c}</span>))}</span>;
}
function Tile({ a, k, wide, look, title, line, children }: { a: App; k: number; wide?: boolean; look: string; title: string; line?: ReactNode; children?: ReactNode }) {
  return <Go to={a.to} go={navigate} className={`sxT s-${look}${wide ? " wide" : ""}`} style={{ "--c": a.c, "--on": a.on, "--k": k } as CSSProperties}>
    <span className="sxTop"><AppIcon app={a} fly /><small>{a.name}</small></span>{children}<span className="sxSay"><b>{title}</b>{line && <small>{line}</small>}</span></Go>;
}
const Icon = ({ domain }: { domain: string }) => { const [bad, setBad] = useState(false); return bad || !domain ? null : <img className="sxCo" src={`/api/brand/${domain}`} alt="" loading="lazy" decoding="async" onError={() => setBad(true)} />; };

export function Deck({ loc, now, hits, open, later, moneyN, onRadar, onMore }: { loc: { lat: number; lng: number; label: string }; now: number; hits: Hit[] | null; open: number; later: string | null; moneyN: number; onRadar: () => void; onMore: () => void }) {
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
    <section className="sxDeck" aria-label="Live right now">
      <button type="button" className="sxT s-radar" style={{ "--k": 0 } as CSSProperties} onClick={onRadar}>
        <span className="sxScope" aria-hidden="true"><i className="sxBeam" />{dots.map((i, k) => { const a = (bearingDeg(loc, i) * Math.PI) / 180, r = 14 + 32 * Math.min(1, Math.sqrt((i.distanceMiles ?? 0) / 8)); return <u key={i.id} className={"t-" + i.type} style={{ left: `${50 + r * Math.sin(a)}%`, top: `${50 - r * Math.cos(a)}%`, animationDelay: `${(bearingDeg(loc, i) / 360) * 5}s`, "--k": k } as CSSProperties} />; })}</span>
        <span className="sxSay"><b>{hits === null ? "Looking around you" : open ? `${open} on right now` : "Quiet now"}</b><small>{hits === null ? loc.label : open ? "Turn the radar" : later ?? "Turn the radar"}</small></span>
      </button>
      <Tile a={app("fuel")} k={1} look="fuel" title={pump ? pumpName(pump) : "Cheapest pump"} line={pump?.miles != null ? `${pump.miles.toFixed(1)} miles away` : "Official prices"}>{pump && <span className="sxFig"><Roll text={pump.pence.toFixed(1)} /><em>p</em></span>}</Tile>
      <Tile a={app("kids")} k={2} wide look="kids" title={kids.length ? "Kids eat free today" : "Where kids eat free"} line={kids.length > 2 ? `${kids[0].place}, ${kids[1].place} and ${kids.length - 2} more` : "Which places, which days"}>{kids.length > 2 && <span className="sxFig"><Roll text={String(kids.length)} /><em>across the UK</em></span>}{kids.length > 2 && <span className="sxCos" aria-hidden="true">{kids.slice(0, 7).map(d => <Icon key={d.id} domain={host(d.site ?? d.url)} />)}</span>}</Tile>
      {top > 0 && <Tile a={app("sales")} k={3} look="sales" title={`${sale.live.length} sales on now`} line="Checked and dated"><span className="sxFig"><i>up to</i><Roll text={String(top)} /><em>%</em></span></Tile>}
      <Tile a={app("day")} k={4} look="day" title="Plan a free day" line="All of it on one receipt"><span className="sxBill" aria-hidden="true"><span><i>Museum</i><i>£0.00</i></span><span><i>Library</i><i>£0.00</i></span><b>£0.00</b></span></Tile>
      {next && <Go to="/season" go={navigate} className="sxT s-next wide" style={{ "--k": 5 } as CSSProperties}><Horizon vibe={vibeFor(now)} /><span className="sxDays"><Roll text={String(days)} /></span><span className="sxSay"><b>{days === 1 ? "day" : "days"} to {next.name}</b><small>{next.line}</small></span></Go>}
      <Tile a={app("money")} k={6} look="money" title="Pay less on bills" line="Broadband, water, council tax">{moneyN > 0 && <span className="sxFig"><Roll text={String(moneyN)} /><em>ways</em></span>}</Tile>
      <button type="button" className="sxT s-more" style={{ "--k": 7 } as CSSProperties} onClick={onMore} aria-haspopup="dialog"><span className="sxMini" aria-hidden="true">{["online", "learn", "alerts", "game"].map(id => <AppIcon key={id} app={app(id)} size={18} />)}</span><span className="sxSay"><b>All apps <ChevronRight size={16} aria-hidden="true" /></b><small>Codes, courses, alerts</small></span></button>
    </section>
  );
}
