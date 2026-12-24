import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { LayoutGrid } from "lucide-react";
import { APPS, type App } from "./apps";
import type { Hit } from "./engine";
import { Go } from "./Go";
import { KID_DEALS, onDay, ukDate } from "./kids";
import { type Item, navigate } from "./lib";
import { bearingDeg } from "./radar";
import { STRIP_OVER, split } from "./sales";
import { comingUp, daysTo } from "./season";

/*
  The deck: the live tiles on Home (24 December 2026). Each tile is a small app with its real answer already on it, and opens that app.
  Nothing on a tile is made up: a figure we do not have is left out, and the tile then says in words what the app is for.
*/
export type Pump = { pence: number; brand?: string; name: string; miles?: number };
const BRANDS = /\b(asda|tesco|sainsbury'?s?|morrisons|shell|bp|esso|texaco|jet|gulf|murco|applegreen|harvest energy|co-?op)\b/i;
const pumpName = (p: Pump) => { const s = (BRANDS.exec(`${p.brand ?? ""} ${p.name}`)?.[0] ?? p.brand ?? p.name).toLowerCase(); return s === "bp" ? "BP" : s.replace(/(^|\s)\w/g, c => c.toUpperCase()); };
const app = (id: string) => APPS.find(a => a.id === id)!;

/** Figures that roll into place, one wheel per digit. Read aloud as one number. */
export function Roll({ text }: { text: string }) {
  return <span className="sxRoll" role="text" aria-label={text}>{[...text].map((c, k) => (/\d/.test(c) ? <span key={k} className="sxWheel" aria-hidden="true"><i style={{ "--d": Number(c), "--k": k } as CSSProperties}>{Array.from({ length: 10 }, (_, d) => <u key={d}>{d}</u>)}</i></span> : <span key={k} aria-hidden="true">{c}</span>))}</span>;
}
/** One circle: the size says how much we have to tell, the figure is the answer. */
function Bubble({ a, at, name, line, children }: { a: App; at: string; name: string; line?: string; children?: ReactNode }) {
  return <Go to={a.to} go={navigate} className={`buO o-${at}`}><a.Icon className="buI" size={22} aria-hidden="true" />{children && <strong>{children}</strong>}<b>{name}</b>{line && <em>{line}</em>}</Go>;
}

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
    <section className="bu" aria-label="Live right now">
      <button type="button" className="buO o-radar" onClick={onRadar}><span className="buDots" aria-hidden="true"><i />{dots.map((i, k) => { const a = (bearingDeg(loc, i) * Math.PI) / 180, r = 36 + 10 * Math.min(1, Math.sqrt((i.distanceMiles ?? 0) / 8)); return <u key={i.id} style={{ left: `${50 + r * Math.sin(a)}%`, top: `${50 - r * Math.cos(a)}%`, "--k": k } as CSSProperties} />; })}</span>
        <strong>{hits === null || !open ? <small>{hits === null ? "Looking around" : "Quiet now"}</small> : <Roll text={String(open)} />}</strong><b>{hits !== null && open ? "on right now" : loc.label}</b><em>{open ? "Turn the radar" : later ?? "Turn the radar"}</em></button>
      <Bubble a={app("sales")} at="sales" name="Winter sales" line={`${sale.live.length} shops`}>{top > 0 ? <><i>up to</i><Roll text={String(top)} />%</> : <Roll text={String(sale.live.length)} />}</Bubble>
      <Bubble a={app("fuel")} at="fuel" name={pump ? pumpName(pump) : "Petrol"} line={pump?.miles != null ? `${pump.miles.toFixed(1)} miles away` : "Official prices"}>{pump && <><Roll text={pump.pence.toFixed(1)} /><i>p</i></>}</Bubble>
      <Bubble a={app("kids")} at="kids" name="places feed kids free" line="today, across the UK">{kids.length > 2 && <Roll text={String(kids.length)} />}</Bubble>
      {next && <Bubble a={app("season")} at="next" name={`${days === 1 ? "day" : "days"} to ${next.name}`}><Roll text={String(days)} /></Bubble>}
      <Bubble a={app("money")} at="money" name="ways to pay less" line="on your bills">{moneyN > 0 && <Roll text={String(moneyN)} />}</Bubble>
      <Bubble a={app("day")} at="day" name="Free day"><>£<Roll text="0" /></></Bubble>
      <button type="button" className="buO o-more" onClick={onMore} aria-haspopup="dialog"><LayoutGrid size={24} aria-hidden="true" /><b>All apps</b></button>
    </section>
  );
}
