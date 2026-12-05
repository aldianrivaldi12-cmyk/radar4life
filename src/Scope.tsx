import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { charSvg } from "./chars";
import { type Item, type Loc, formatLeft } from "./lib";

export const COLORS: Record<string, string> = { free: "#1fc98b", coupons: "#ffd467", deals: "#4c9bff", clearance: "#ff8a3d", events: "#c08cff" };

function useCountUp(n: number) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(n); return; }
    let raf = 0; const t0 = performance.now(), from = 0;
    const tick = (t: number) => { const k = Math.min(1, (t - t0) / 900); setV(Math.round(from + (n - from) * (1 - Math.pow(1 - k, 3)))); if (k < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return v;
}

export function Scope({ loc, items, radius, activeId, now, loading, onPick, onRadius }: {
  loading?: boolean;
  loc: Loc; items: Item[]; radius: number; activeId: number | null; now: number; onPick: (id: number) => void; onRadius: (r: number) => void;
}) {
  const scale = radius;
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const pick = useRef(onPick); pick.current = onPick;

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: false, dragging: false, touchZoom: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, zoomSnap: 0.25 });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19 }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    const c = L.latLng(loc.lat, loc.lng);
    m.setView(c, 12, { animate: false });
    m.fitBounds(c.toBounds(scale * 1609.34 * 2), { padding: [10, 10], animate: false });
    L.circle(c, { radius: scale * 1609.34, interactive: false, color: "#19d38e", weight: 1.2, opacity: .55, dashArray: "4 6", fillOpacity: 0 }).addTo(g);
    L.marker([loc.lat, loc.lng], { interactive: false, keyboard: false, icon: L.divIcon({ className: "", html: '<i class="meDot"></i>', iconSize: [0, 0] }) }).addTo(g);
    // Nearby offers share one bubble with a count, so 30 offers do not turn into 30 characters on top of each other.
    const CELL = 44, cells = new Map<string, { items: Item[] }>();
    items.forEach(i => {
      const pt = m.latLngToContainerPoint([i.lat, i.lng]);
      const k = `${Math.floor(pt.x / CELL)}:${Math.floor(pt.y / CELL)}`;
      const cell = cells.get(k);
      if (cell) cell.items.push(i); else cells.set(k, { items: [i] });
    });
    let n = 0;
    cells.forEach(({ items: group }) => {
      const first = group.reduce((a, b) => (a.endAt <= b.endAt ? a : b)); // the offer ending soonest represents the group
      const left = first.endAt - now;
      const color = COLORS[first.type] ?? "#1fc98b";
      const ids = group.map(x => x.id).join(",");
      const lat = group.reduce((t, x) => t + x.lat, 0) / group.length, lng = group.reduce((t, x) => t + x.lng, 0) / group.length;
      const html = group.length > 1
        ? `<span class="blip clu" style="--c:${color}" data-id="${first.id}" data-ids="${ids}"><em>${group.length}</em></span>`
        : `<span class="blip t-${first.type}${left < 3600 ? " hot" : ""}" style="--c:${color};--d:${(n++ % 6) * 0.45}s" data-id="${first.id}" data-ids="${ids}">${charSvg(first.type, 30)}<b></b></span>`;
      L.marker([lat, lng], { icon: L.divIcon({ className: "", html, iconSize: [0, 0] }), keyboard: false, title: group.length > 1 ? `${group.length} offers here` : first.title })
        .on("click", () => pick.current(first.id)).addTo(g);
    });
  }, [items, loc, scale, now]);

  useEffect(() => {
    el.current?.querySelectorAll<HTMLElement>(".blip").forEach(b => b.classList.toggle("on", activeId !== null && (b.dataset.ids ?? "").split(",").includes(String(activeId))));
  }, [activeId, items]);

  const shown = useCountUp(items.length);
  const soon = items.filter(i => i.endAt - now < 3600).length;
  const active = items.find(i => i.id === activeId) ?? null;
  const headline = loading && items.length === 0 ? "Scanning…" : items.length === 0 ? "Quiet around here" : items.length === 1 ? "1 nearby" : `${shown} nearby`;
  return (
    <section className="scope" aria-label="Offers around you">
      <div className="scopeTop">
        <div>
          <div className="scopeNum">{headline}</div>
          <div className="scopeLbl">Scanning {+scale.toFixed(1)} mi around {loc.label}</div>
        </div>
        {soon > 0 && <div className="scopeSoon">{soon} ending soon</div>}
      </div>
      <div className="hunt">
        <div ref={el} className="huntMap" />
        <div className="scanRings" aria-hidden="true"><i /><i /><i /></div>
        <div className="sweep" aria-hidden="true" />
        <a className="osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer noopener">© OpenStreetMap</a>
        <div className="vig" aria-hidden="true" />
        <div className="zoomRow" role="group" aria-label="Scan distance">
          {[1, 3, 5, 10, 25, 50].map(r => <button key={r} className={r === radius ? "on" : ""} onClick={() => onRadius(r)}>{r}</button>)}<span>mi</span>
        </div>
                <i className="k k1" aria-hidden="true" /><i className="k k2" aria-hidden="true" /><i className="k k3" aria-hidden="true" /><i className="k k4" aria-hidden="true" />
      </div>
      <div className="peek" aria-live="polite">
        {active ? (<><b>{active.title}</b><span>{active.valueLabel ? `${active.valueLabel} · ` : ""}{formatLeft(active.endAt, now)} · {(active.distanceMiles ?? 0).toFixed(1)} mi</span></>)
          : <span>{items.length ? "Tap a glowing dot to lock on" : loading ? "Looking for offers near you" : "Try a bigger radius or check back soon"}</span>}
      </div>
      <div className="legend">
        {Object.entries(COLORS).filter(([k]) => items.some(i => i.type === k)).map(([k, c]) => <span key={k} style={{ color: c }}><em dangerouslySetInnerHTML={{ __html: charSvg(k, 22) }} /><u>{k === "coupons" ? "Coupons" : k[0].toUpperCase() + k.slice(1)}</u></span>)}
      </div>
    </section>
  );
}
