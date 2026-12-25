import { useEffect, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import { type Item } from "./lib";
import { readShops, shopOf } from "./hunt";
import { mayStand, pull, what } from "./steals";

/** What the radar found lately, one line at a time: real finds of the last 24 hours, nothing older is called new. It goes round once, then waits; a press on the arrow shows the next. */
export function Newest({ items, mins, now, onOpen }: { items: Item[]; mins: number | null; now: number; onOpen: (i: Item) => void }) {
  const day = Math.floor(now / 3600), [mine] = useState(() => new Set(readShops())); // your own shops first
  const list = useMemo(() => { const shops = new Set<string>(); return items.filter(i => i.source === "curated" && !i.branch && (i.addedAt ?? 0) > now - 24 * 3600 && mayStand(i, now)).sort((a, b) => Number(mine.has(shopOf(b))) - Number(mine.has(shopOf(a))) || Math.floor(b.addedAt! / 21600) - Math.floor(a.addedAt! / 21600) || pull(b) - pull(a)).filter(i => !shops.has(i.placeName) && !!shops.add(i.placeName)).slice(0, 6); }, [items, day]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = list.length + 1, [k, setK] = useState(0), [run, setRun] = useState(true);
  useEffect(() => { if (!run || n < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return; const t = setInterval(() => { if (document.hidden) return; setK(x => { if (x + 1 >= n) { setRun(false); return 0; } return x + 1; }); }, 4200); return () => clearInterval(t); }, [run, n]);
  if (mins == null || mins >= 1440) return null;
  const i = k > 0 ? list[k - 1] : null;
  return <div className="nw" onPointerEnter={() => setRun(false)} onFocus={() => setRun(false)}>
    <i className="nwDot" aria-hidden="true" />
    <span className="nwLine" key={k}>{i ? <button type="button" onClick={() => onOpen(i)}><span><b>{i.placeName.split(",")[0]}</b> {what(i)}</span><small>new</small></button> : <span>The radar last looked <b>{mins < 60 ? `${mins} min` : `${Math.round(mins / 60)} h`} ago</b></span>}</span>
    {n > 1 && <button type="button" className="nwNext" aria-label="Next find" onClick={() => { setRun(false); setK(x => (x + 1) % n); }}><ChevronRight size={18} aria-hidden="true" /></button>}
  </div>;
}
