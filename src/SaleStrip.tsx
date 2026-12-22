import { useEffect, useState } from "react";
import { ArrowRight, Tag } from "lucide-react";
import { STRIP_OVER, gap, split, startOf } from "./sales";
import { navigate } from "./lib";
import "./sales.css";

export function useClock(ms: number) {
  const [now, setNow] = useState(() => Date.now() / 1000);
  useEffect(() => { const t = setInterval(() => setNow(Date.now() / 1000), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

/** One calm line on Home during the sales. */
export function SaleStrip() {
  const now = useClock(60000);
  if (now > STRIP_OVER) return null;
  const { live, next } = split(now), f = next.find(s => !s.dayOnly);
  const left = f ? gap(startOf(f) - now) : [];
  return (
    <a className="slStrip" href="/sales" onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); navigate("/sales"); }}>
      <span aria-hidden="true"><Tag size={20} /></span>
      <div><b>Winter sales: {live.length} on now</b><small>{f ? `${f.shop} starts in ${left[0][0]} ${left[0][1]} ${left[1][0]} ${left[1][1]}` : "See who is on, shop by shop"}</small></div>
      <ArrowRight size={18} aria-hidden="true" />
    </a>
  );
}
