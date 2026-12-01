import { useMemo } from "react";
import { Coffee, ShoppingBasket, Ticket, ShoppingBag, Baby, Fuel, Wrench } from "lucide-react";
import { type Item, type Loc, formatLeft } from "./lib";

const ICONS: Record<string, typeof Coffee> = { food: Coffee, supermarket: ShoppingBasket, tickets: Ticket, shopping: ShoppingBag, family: Baby, fuel: Fuel, services: Wrench };
const COLORS: Record<string, string> = { free: "#1fc98b", deals: "#4c9bff", clearance: "#ff9a3d", events: "#a67bff" };

function bearing(from: Loc, to: { lat: number; lng: number }) {
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const lat1 = (from.lat * Math.PI) / 180, lat2 = (to.lat * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360;
}

export function Scope({ loc, items, radius, activeId, now, onPick }: {
  loc: Loc; items: Item[]; radius: number; activeId: number | null; now: number; onPick: (id: number) => void;
}) {
  const farthest = Math.max(0, ...items.map(i => i.distanceMiles ?? 0));
  const scale = Math.min(radius, Math.max(0.5, farthest * 1.2));
  const spots = useMemo(() => {
    const pts = items.map(i => {
      const a = (bearing(loc, i) * Math.PI) / 180;
      const r = Math.max(0.2, Math.min(1, (i.distanceMiles ?? 0) / scale)) * 0.42 * 100;
      return { x: 50 + Math.sin(a) * r, y: 50 - Math.cos(a) * r };
    });
    const GAP = 15;
    for (let k = 0; k < 80; k++) {
      for (let a = 0; a < pts.length; a++) {
        for (let b = a + 1; b < pts.length; b++) {
          let dx = pts[b].x - pts[a].x, dy = pts[b].y - pts[a].y;
          let d = Math.hypot(dx, dy);
          if (d >= GAP) continue;
          if (d < 0.01) { dx = Math.cos(a + 1); dy = Math.sin(a + 1); d = 1; }
          const push = (GAP - d) / 2;
          pts[a].x -= (dx / d) * push; pts[a].y -= (dy / d) * push;
          pts[b].x += (dx / d) * push; pts[b].y += (dy / d) * push;
        }
        const cx = pts[a].x - 50, cy = pts[a].y - 50, cd = Math.hypot(cx, cy) || 1;
        if (cd < 11) { pts[a].x = 50 + (cx / cd) * 11; pts[a].y = 50 + (cy / cd) * 11; }
        pts[a].x = Math.min(92, Math.max(8, pts[a].x)); pts[a].y = Math.min(92, Math.max(8, pts[a].y));
      }
    }
    return pts;
  }, [items, loc, scale]);
  const soon = items.filter(i => i.endAt - now < 3600).length;
  const active = items.find(i => i.id === activeId) ?? null;
  const headline = items.length === 0 ? "Quiet around here" : items.length === 1 ? "1 offer nearby" : `${items.length} offers nearby`;
  return (
    <section className="scope" aria-label="Offers around you">
      <div className="scopeTop">
        <div>
          <div className="scopeNum">{headline}</div>
          <div className="scopeLbl">Free and cheap within {radius} mi of {loc.label}</div>
        </div>
        {soon > 0 && <div className="scopeSoon">{soon} ending soon</div>}
      </div>
      <div className="scopeBox">
        <i className="ripple r1" /><i className="ripple r2" /><i className="ripple r3" />
        <i className="dash d1" /><i className="dash d2" />
        <span className="chip c1">{+(scale / 2).toFixed(1)} mi</span>
        <span className="chip c2">{+scale.toFixed(1)} mi</span>
        <div className="you" aria-hidden="true"><b /><em>You</em></div>
        {items.map((i, n) => {
          const Icon = ICONS[i.category] ?? Coffee;
          const left = i.endAt - now;
          return (
            <button key={i.id} className={"bubble" + (i.id === activeId ? " on" : "")}
              style={{ left: `${spots[n].x}%`, top: `${spots[n].y}%`, ["--c" as string]: COLORS[i.type] ?? "#1fc98b", ["--d" as string]: `${(n % 5) * 0.55}s`, animationDelay: `${n * 70}ms` }}
              onClick={() => onPick(i.id)} aria-label={`${i.title}, ${(i.distanceMiles ?? 0).toFixed(1)} miles, ${formatLeft(i.endAt, now)}`}>
              <span className="bob"><Icon size={19} strokeWidth={2.4} />{left < 3600 && <u>{Math.max(1, Math.round(left / 60))}m</u>}</span>
            </button>
          );
        })}
      </div>
      <div className="peek" aria-live="polite">
        {active ? (<><b>{active.title}</b><span>{active.valueLabel ? `${active.valueLabel} · ` : ""}{formatLeft(active.endAt, now)} · {(active.distanceMiles ?? 0).toFixed(1)} mi</span></>)
          : <span>{items.length ? "Tap a bubble to peek at the offer" : "Try a bigger radius or check back soon"}</span>}
      </div>
      <div className="legend">
        {Object.entries(COLORS).map(([k, c]) => <span key={k}><i style={{ background: c }} />{k[0].toUpperCase() + k.slice(1)}</span>)}
      </div>
    </section>
  );
}
