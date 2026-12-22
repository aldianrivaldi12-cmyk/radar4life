import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { type Item, effectiveType } from "./lib";
import { priceTag } from "./priceTag";
import { TagText } from "./PriceTile";
import { timeLine } from "./timeLine";

const STAY = 6000;
const calm = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The best finds around you, one at a time, like stories. Tap left or right to move, tap the button to read it. It waits while you touch it. */
export function BigFind({ items, now, onOpen }: { items: Item[]; now: number; onOpen: (i: Item) => void }) {
  const [k, setK] = useState(0);
  const [stopped, setStopped] = useState(calm);
  const [held, setHeld] = useState(false);
  const [bad, setBad] = useState<number[]>([]);
  const startX = useRef<number | null>(null);
  const n = items.length, at = n ? k % n : 0;
  const paused = stopped || held || n < 2;
  useEffect(() => { if (paused) return; const t = setTimeout(() => setK(v => v + 1), STAY); return () => clearTimeout(t); }, [paused, k]);
  if (!n) return null;
  const i = items[at], t = priceTag(i.valueLabel, i.title);
  const url = bad.includes(i.id) ? null : i.ogImageUrl || i.imageUrl;
  const next = items[(at + 1) % n], nextUrl = next.ogImageUrl || next.imageUrl;
  const move = (d: number) => setK(at + d + n);
  return (
    <section className={"bfind k-" + effectiveType(i) + (url ? " pic" : "") + (paused ? " still" : "")} aria-roledescription="carousel" aria-label="Best finds near you"
      onPointerEnter={e => { if (e.pointerType === "mouse") setHeld(true); }} onPointerLeave={() => setHeld(false)}
      onPointerDown={e => { startX.current = e.clientX; setHeld(true); }}
      onPointerUp={e => { const x = startX.current; startX.current = null; if (e.pointerType !== "mouse") setHeld(false); if (x != null && Math.abs(e.clientX - x) > 44) move(e.clientX < x ? 1 : -1); }}
      onPointerCancel={() => { startX.current = null; setHeld(false); }}
      onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}>
      <div className="spBar">
        {items.map((x, j) => <button key={x.id} type="button" className={j < at ? "done" : j === at ? "now" : ""} aria-label={`Find ${j + 1} of ${n}`} aria-current={j === at} onClick={() => setK(j)}><i key={j === at ? k : 0} style={{ animationDuration: `${STAY}ms` }} /></button>)}
        {n > 1 && <button type="button" className="spStop" aria-label={stopped ? "Play" : "Pause"} onClick={() => setStopped(s => !s)}>{stopped ? <Play size={15} aria-hidden="true" /> : <Pause size={15} aria-hidden="true" />}</button>}
      </div>
      <button type="button" className="spMain" key={i.id} onClick={() => onOpen(i)}>
        <span className="spPic">
          {url ? <img src={url} alt="" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(b => [...b, i.id])} />
            : <svg className="spRings" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96" /><circle cx="100" cy="100" r="68" /><circle cx="100" cy="100" r="40" /><path d="M100 100 L100 4 A96 96 0 0 1 183 52 Z" /></svg>}
          <span className="spTag">{t ? <TagText t={t} /> : <em>{i.valueLabel}</em>}</span>
        </span>
        <span className="spText">
          <b>{i.title}</b>
          <span>{i.placeName}{i.distanceMiles != null && <>, {i.distanceMiles.toFixed(1)} miles away</>}</span>
          <small>{timeLine(i, now)}</small>
        </span>
      </button>
      {nextUrl && <link rel="prefetch" as="image" href={nextUrl} />}
    </section>
  );
}
