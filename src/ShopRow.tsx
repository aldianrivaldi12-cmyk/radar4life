import { Say } from "./Say";
import { useEffect, useMemo, useRef, useState } from "react";
import { Go } from "./Go";
import { type Item, navigate } from "./lib";
import { inRow, markOf } from "./marks";
import { mayHunt, shopOf } from "./hunt";
import { split } from "./sales";
import "./marks.css";

/** The mark of a shop, or its name in letters when there is none. */
export function ShopMark({ name }: { name: string }) {
  const [bad, setBad] = useState(false), src = markOf(name);
  return src && !bad ? <img src={src} alt={name} loading="lazy" decoding="async" onError={() => setBad(true)} /> : <b>{name}</b>;
}
/** The shops in two lines, side by side. It glides once when it comes into sight, so people see that there is more. */
export function ShopRow({ items, now }: { items: Item[]; now: number }) {
  const hour = Math.floor(now / 3600), box = useRef<HTMLUListElement>(null);
  const shops = useMemo(() => { const m = new Map<string, number>(); for (const i of items) if (mayHunt(i, now, true)) m.set(shopOf(i), (m.get(shopOf(i)) ?? 0) + 1); return inRow(m, split(now).live.map(s => s.shop)); }, [items, hour]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const e = box.current; if (!e || matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(v => { if (!v[0].isIntersecting) return; io.disconnect(); if (e.scrollWidth > e.clientWidth + 40) for (const li of e.children) li.animate?.([{ transform: "translateX(120px)" }, { transform: "none" }], { duration: 1500, easing: "cubic-bezier(.16,.8,.24,1)" }); }, { threshold: 0.4 });
    io.observe(e); return () => io.disconnect();
  }, [shops.length]);
  if (shops.length < 8) return null;
  return <section className="mkRow" aria-labelledby="mkRow"><h2 id="mkRow"><Say>Shops with offers on</Say></h2><p>From their own pages. They are not our partners.</p>
    <ul ref={box}>{shops.map(s => <li key={s.name}><Go to={s.to} go={navigate} aria-label={`${s.name}, ${s.line}`}><ShopMark name={s.name} /></Go></li>)}</ul></section>;
}
