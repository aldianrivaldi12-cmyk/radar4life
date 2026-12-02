import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { fetchItems, formatLeft, tripFor, wantTrip, useLocation, useNow, useSaved, type Item } from "./lib";
import { COLORS } from "./Scope";
import { KIND_PHOTOS, PHOTOS, colorFor, kindOf } from "./topics";

const TYPES: [string, string][] = [["", "All"], ["free", "Free"], ["events", "Events"], ["deals", "Deals"], ["coupons", "Coupons"]];
const mapsLink = (i: Item) => `https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`;

// A map to explore freely: drag or zoom anywhere in the UK and the places in view load. Nearby pins share one numbered bubble;
// tapping a pin opens a card at the bottom with photo, time left and directions.
export function MapPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const drawRef = useRef<() => void>(() => {});
  const now = useNow();
  const saved = useSaved();
  const [type, setType] = useState("");
  const [seen, setSeen] = useState<Map<number, Item>>(new Map());
  const [pick, setPick] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [imgBad, setImgBad] = useState(false);
  const [, bump] = useState(0);
  useEffect(() => { setImgBad(false); if (pick) wantTrip(pick.id); }, [pick?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const on = () => bump(n => n + 1); window.addEventListener("r4l-trips", on); return () => window.removeEventListener("r4l-trips", on); }, []);
  const typeRef = useRef(type); typeRef.current = type;
  const pickRef = useRef<number | null>(null); pickRef.current = pick?.id ?? null;
  const itemsRef = useRef<Item[]>([]);
  itemsRef.current = [...seen.values()].filter(i => !i.online && (!type || i.type === type));

  // Load what is in view (centre and radius of the visible area), merge with what was already loaded.
  const load = async () => {
    const map = mapRef.current; if (!map) return;
    const c = map.getCenter(), b = map.getBounds();
    const miles = Math.min(60, Math.max(1, c.distanceTo(b.getNorthEast()) / 1609.34));
    setBusy(true);
    try {
      const got = await fetchItems({ lat: String(c.lat), lng: String(c.lng), radius: miles.toFixed(1) });
      setSeen(prev => { const n = new Map(prev); for (const i of got) n.set(i.id, i); return n; });
    } catch { /* keep what is already on the map */ } finally { setBusy(false); }
  };

  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current, { zoomControl: false });
    mapRef.current = map;
    L.control.zoom({ position: "topright" }).addTo(map);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap contributors", maxZoom: 19 }).addTo(map);
    const you: [number, number] = [geo.loc.lat, geo.loc.lng];
    L.circleMarker(you, { radius: 8, color: "#ffffff", weight: 3, fillColor: "#2563eb", fillOpacity: 1, interactive: false }).addTo(map);
    map.setView(you, 13, { animate: false });
    const layer = L.layerGroup().addTo(map);
    const draw = () => {
      layer.clearLayers();
      const CELL = 46, cells = new Map<string, Item[]>();
      for (const i of itemsRef.current) {
        const p = map.latLngToContainerPoint([i.lat, i.lng]);
        const k = `${Math.floor(p.x / CELL)}:${Math.floor(p.y / CELL)}`;
        const c = cells.get(k); if (c) c.push(i); else cells.set(k, [i]);
      }
      cells.forEach(group => {
        const first = group[0], col = COLORS[first.type] ?? "#1fc98b";
        if (group.length === 1) {
          const on = pickRef.current === first.id;
          L.circleMarker([first.lat, first.lng], { radius: on ? 12 : 9, color: "#ffffff", weight: 3, fillColor: col, fillOpacity: 1, bubblingMouseEvents: false })
            .on("click", () => setPick(first)).addTo(layer);
          return;
        }
        const lat = group.reduce((t, x) => t + x.lat, 0) / group.length, lng = group.reduce((t, x) => t + x.lng, 0) / group.length;
        L.marker([lat, lng], {
          icon: L.divIcon({ className: "", html: `<span class="mapClu" style="--c:${col}">${group.length}</span>`, iconSize: [34, 34], iconAnchor: [17, 17] }), bubblingMouseEvents: false,
          title: `${group.length} places here`,
        }).on("click", () => map.fitBounds(L.latLngBounds(group.map(g => [g.lat, g.lng] as [number, number])), { padding: [60, 60], maxZoom: 17 })).addTo(layer);
      });
    };
    drawRef.current = draw;
    let t: ReturnType<typeof setTimeout>;
    map.on("zoomend", draw);
    map.on("moveend", () => { clearTimeout(t); t = setTimeout(load, 450); });
    map.on("click", () => setPick(null));
    load();
    return () => { clearTimeout(t); map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.loc.lat, geo.loc.lng]);

  useEffect(() => { drawRef.current(); }, [seen, type, pick]);

  const count = itemsRef.current.length;
  return (
    <div className="exMapWrap">
      <div ref={el} className="exMap" />
      <div className="exChips" role="group" aria-label="Show on map">
        {TYPES.map(([v, l]) => <button key={v} className={"pill" + (type === v ? " on" : "")} onClick={() => { setType(v); setPick(null); }}>{l}</button>)}
        <span className="exCount" aria-live="polite">{busy ? "Loading…" : `${count} on map`}</span>
      </div>
      <button className="exLocate" aria-label="Back to my location" onClick={() => mapRef.current?.setView([geo.loc.lat, geo.loc.lng], 14)}>◎</button>
      {pick && (() => {
        const kind = kindOf(pick), [cb, ci, ca] = colorFor(kind, pick.category);
        const real = !!pick.imageUrl && !imgBad;
        const art = !real ? (KIND_PHOTOS[kind] ?? PHOTOS[pick.category]) : undefined;
        const src = real ? pick.imageUrl! : art;
        return (
        <div className="exSheet" role="dialog" aria-label={pick.title} style={{ "--cb": cb, "--ci": ci, "--ca": ca } as React.CSSProperties}>
          {src && <img src={src} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setImgBad(true)} />}
          <div className="exBody">
            <span className="exKind">{kind}</span>
            <h3>{pick.title}</h3>
            <div className="where">{pick.placeName}{pick.distanceMiles != null ? `, ${pick.distanceMiles.toFixed(1)} mi` : ""}{(() => { const t = tripFor(pick.id); return t ? `, ${t.min} min ${t.m === "walk" ? "walk" : "drive"}` : ""; })()}</div>
            <div className="timeLeft">{pick.valueLabel ? `${pick.valueLabel} · ` : ""}{formatLeft(pick.endAt, now)}</div>
            <div className="acts">
              <a className="save wide" href={mapsLink(pick)} target="_blank" rel="noopener noreferrer">Directions</a>
              {pick.website && <a className="web" href={pick.website} target="_blank" rel="noopener noreferrer nofollow">Website</a>}
              <button className={"save" + (saved.ids.includes(pick.id) ? " on" : "")} onClick={() => saved.toggle(pick.id)}>{saved.ids.includes(pick.id) ? "Saved" : "Save"}</button>
              <button className="ghost" onClick={() => setPick(null)}>Close</button>
            </div>
            {src && <div className="pnote">{real ? (pick.imagePage?.endsWith("#nearby") ? "Photo taken nearby" : "Photo of this place") : "Illustration · not a photo of this place"}</div>}
            {real && pick.imagePage && <div className="trust"><a href={pick.imagePage} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></div>}
            {art && <div className="trust">Illustration: <a href="https://unsplash.com" target="_blank" rel="noopener noreferrer">Unsplash</a></div>}
          </div>
        </div>
        );
      })()}
    </div>
  );
}
