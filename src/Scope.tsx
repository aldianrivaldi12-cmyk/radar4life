import { type Item, type Loc } from "./lib";

const COLORS: Record<string, string> = { free: "#19D38E", deals: "#4DA3FF", clearance: "#FFB020", events: "#B88CFF" };
const SWEEP = 7; // seconds, matches CSS

function bearing(from: Loc, to: { lat: number; lng: number }) {
  const dLng = ((to.lng - from.lng) * Math.PI) / 180;
  const lat1 = (from.lat * Math.PI) / 180, lat2 = (to.lat * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (((Math.atan2(y, x) * 180) / Math.PI) + 360) % 360;
}

export function Scope({ loc, items, radius, activeId, onPick }: {
  loc: Loc; items: Item[]; radius: number; activeId: number | null; onPick: (id: number) => void;
}) {
  const R = 150; // svg units from centre to outer ring
  const urgent = items.filter(i => i.endAt - Math.floor(Date.now() / 1000) < 3600).length;
  return (
    <section className="scope" aria-label="Offers around you">
      <div className="scopeTop">
        <div>
          <div className="scopeNum">{items.length}</div>
          <div className="scopeLbl">live within {radius} mi of {loc.label}</div>
        </div>
        {urgent > 0 && <div className="scopeUrgent">{urgent} ending within the hour</div>}
      </div>
      <div className="scopeBox">
        <div className="sweep" aria-hidden="true" />
        <svg viewBox="-170 -170 340 340" role="img" aria-label={`${items.length} offers on the radar`}>
          {[1, 2 / 3, 1 / 3].map((k, n) => (
            <circle key={k} r={R * k} className="ring" style={{ animationDelay: `${n * 120}ms` }} />
          ))}
          <line x1="-150" y1="0" x2="150" y2="0" className="axis" />
          <line x1="0" y1="-150" x2="0" y2="150" className="axis" />
          <text x="0" y="-157" className="cardinal">N</text>
          <text x={R * 2 / 3 * 0.707 + 4} y={-R * 2 / 3 * 0.707 - 2} className="ringLbl">{+(radius * 2 / 3).toFixed(1)} mi</text>
          <text x={R * 0.707 + 4} y={-R * 0.707 - 2} className="ringLbl">{radius} mi</text>
          {items.map((i, n) => {
            const b = bearing(loc, i);
            const d = Math.min(1, (i.distanceMiles ?? 0) / radius) * R;
            const a = (b * Math.PI) / 180;
            const x = Math.sin(a) * d, y = -Math.cos(a) * d;
            const c = COLORS[i.type] ?? "#19D38E";
            const active = i.id === activeId;
            return (
              <g key={i.id} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className="blipG" style={{ animationDelay: `${300 + n * 70}ms` }}
                 onClick={() => onPick(i.id)} role="button" tabIndex={0} aria-label={`${i.title}, ${(i.distanceMiles ?? 0).toFixed(1)} miles`}
                 onKeyDown={e => (e.key === "Enter" || e.key === " ") && onPick(i.id)}>
                <circle r="16" fill="transparent" />
                <circle r="6" fill={c} className="ping" style={{ animationDelay: `${(b / 360) * SWEEP}s`, transformOrigin: "center", transformBox: "fill-box" }} stroke={c} />
                <circle r={active ? 8 : 5.5} fill={c} stroke={active ? "#fff" : "none"} strokeWidth="2" />
              </g>
            );
          })}
          <circle r="5" fill="#fff" />
          <circle r="11" fill="none" stroke="#fff" strokeOpacity=".35" />
        </svg>
      </div>
      <div className="legend">
        {Object.entries(COLORS).map(([k, c]) => <span key={k}><i style={{ background: c }} />{k[0].toUpperCase() + k.slice(1)}</span>)}
      </div>
    </section>
  );
}
