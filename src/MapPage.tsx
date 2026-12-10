import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { fetchItems, formatLeft, navigate, useLocation, useNow, useSaved, type Item } from "./lib";
import { COLORS } from "./Scope";
import { KIND_PHOTOS, PHOTOS, colorFor, kindOf, photoAsk } from "./topics";

const TYPES: [string, string][] = [["", "All"], ["free", "Free"], ["events", "Events"], ["deals", "Deals"], ["coupons", "Coupons"]];
const mapsLink = (i: Item) => `https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`;
// Free vector map (OpenStreetMap data served by OpenFreeMap: no key, commercial use allowed, credit shown on the map).
const STYLE = "https://tiles.openfreemap.org/styles/positron";
maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs"); // the worker file must be served by us; Vite does not copy it for v6

// A map to explore like Google Maps: search, filter chips, pins that merge into numbered bubbles, "Search this area" after you move,
// a blue dot for you, and a card at the bottom with photo, time left, directions and website.
export function MapPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const drawRef = useRef<() => void>(() => {});
  const now = useNow();
  const saved = useSaved();
  const [type, setType] = useState("");
  const [q, setQ] = useState("");
  const [seen, setSeen] = useState<Map<number, Item>>(new Map());
  const [pick, setPick] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [moved, setMoved] = useState(false);
  const [imgBad, setImgBad] = useState(false);
  const [dynBad, setDynBad] = useState(false);
  useEffect(() => { setImgBad(false); setDynBad(false); }, [pick?.id]);
  const pickRef = useRef<number | null>(null); pickRef.current = pick?.id ?? null;
  const itemsRef = useRef<Item[]>([]);
  const shown = useMemo(() => {
    const w = q.toLowerCase().split(/\s+/).filter(Boolean);
    return [...seen.values()].filter(i => !i.online && (!type || i.type === type) && w.every(x => `${i.title} ${i.placeName ?? ""} ${i.category}`.toLowerCase().includes(x)));
  }, [seen, type, q]);
  itemsRef.current = shown;

  // Load what is in view (centre and radius of the visible area), merge with what was already loaded.
  const load = async () => {
    const map = mapRef.current; if (!map) return;
    const c = map.getCenter(), b = map.getBounds();
    const miles = Math.min(60, Math.max(1, c.distanceTo(b.getNorthEast()) / 1609.34));
    setBusy(true);
    try {
      const got = await fetchItems({ lat: String(c.lat), lng: String(c.lng), radius: miles.toFixed(1) });
      setSeen(prev => { const n = new Map(prev); for (const i of got) n.set(i.id, i); return n; });
    } catch { /* keep what is already on the map */ } finally { setBusy(false); setMoved(false); }
  };

  // Start fetching the offers at once, while the map style and tiles are still downloading.
  useEffect(() => {
    let live = true;
    fetchItems({ lat: String(geo.loc.lat), lng: String(geo.loc.lng), radius: "6" }).then(got => { if (live) setSeen(prev => { const n = new Map(prev); for (const i of got) n.set(i.id, i); return n; }); }).catch(() => { /* the map load below tries again */ });
    return () => { live = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!el.current) return;
    const map = new maplibregl.Map({ container: el.current, style: STYLE, center: [geo.loc.lng, geo.loc.lat], zoom: 13, fadeDuration: 0, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
    map.touchZoomRotate.disableRotation();
    mapRef.current = map;
    const meEl = document.createElement("div"); meEl.className = "mapMe"; meEl.setAttribute("aria-label", "You are here");
    new maplibregl.Marker({ element: meEl }).setLngLat([geo.loc.lng, geo.loc.lat]).addTo(map);
    let markers: maplibregl.Marker[] = [];
    const draw = () => {
      markers.forEach(m => m.remove()); markers = [];
      const CELL = 52, cells = new Map<string, Item[]>();
      for (const i of itemsRef.current) {
        const p = map.project([i.lng, i.lat]);
        const k = `${Math.floor(p.x / CELL)}:${Math.floor(p.y / CELL)}`;
        const c = cells.get(k); if (c) c.push(i); else cells.set(k, [i]);
      }
      cells.forEach(group => {
        const first = group[0], col = COLORS[first.type] ?? "#1fc98b";
        const node = document.createElement("button"); node.type = "button";
        let lat: number, lng: number;
        if (group.length === 1) {
          node.className = "mapPin" + (pickRef.current === first.id ? " on" : ""); node.style.setProperty("--c", col); node.setAttribute("aria-label", first.title);
          node.addEventListener("click", e => { e.stopPropagation(); setPick(first); });
          lat = first.lat; lng = first.lng;
        } else {
          node.className = "mapClu"; node.style.setProperty("--c", col); node.textContent = String(group.length); node.setAttribute("aria-label", `${group.length} places here`);
          node.addEventListener("click", e => {
            e.stopPropagation();
            const b = new maplibregl.LngLatBounds(); group.forEach(g => b.extend([g.lng, g.lat]));
            map.fitBounds(b, { padding: 70, maxZoom: 17, duration: 500 });
          });
          lat = group.reduce((t, x) => t + x.lat, 0) / group.length; lng = group.reduce((t, x) => t + x.lng, 0) / group.length;
        }
        markers.push(new maplibregl.Marker({ element: node }).setLngLat([lng, lat]).addTo(map));
      });
    };
    drawRef.current = draw;
    let t: ReturnType<typeof setTimeout>;
    map.on("zoomend", draw);
    map.on("moveend", () => { draw(); clearTimeout(t); t = setTimeout(load, 500); });
    map.on("dragstart", () => setMoved(true));
    map.on("click", () => setPick(null));
    return () => { clearTimeout(t); markers.forEach(m => m.remove()); map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.loc.lat, geo.loc.lng]);

  useEffect(() => { drawRef.current(); }, [seen, type, q, pick]);

  const count = shown.length;
  const here = () => mapRef.current?.flyTo({ center: [geo.loc.lng, geo.loc.lat], zoom: 14, duration: 600 });
  return (
    <div className="exMapWrap">
      <div ref={el} className="exMap" />
      <div className="exTop">
        <div className="exSearch" role="search">
          <button type="button" className="exBack" onClick={() => navigate("/radar")} aria-label="Back to the list">List</button>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search this map" aria-label="Search this map" enterKeyHint="search" />
          {q && <button type="button" className="exClear" onClick={() => setQ("")} aria-label="Clear search">×</button>}
        </div>
        <div className="exChips" role="group" aria-label="Show on map">
          {TYPES.map(([v, l]) => <button key={v} className={"pill" + (type === v ? " on" : "")} onClick={() => { setType(v); setPick(null); }}>{l}</button>)}
        </div>
      </div>
      {moved && !busy && <button type="button" className="exArea" onClick={load}>Search this area</button>}
      <span className="exCount" aria-live="polite">{busy ? "Loading…" : `${count} on map`}</span>
      <button className="exLocate" aria-label="Back to my location" onClick={here}>◎</button>
      {pick && (() => {
        const kind = kindOf(pick), [cb, ci, ca] = colorFor(kind, pick.category);
        const real = !!pick.imageUrl && !imgBad;
        const ask = !real ? photoAsk(pick, kind) : undefined;
        const dyn = ask && !dynBad ? `/api/photo?q=${encodeURIComponent(ask.q)}&b=${encodeURIComponent(ask.b)}&n=${ask.n}` : undefined;
        const art = !real ? (dyn ?? KIND_PHOTOS[kind] ?? PHOTOS[pick.category]) : undefined;
        const src = real ? pick.imageUrl! : art;
        const site = pick.website ?? (pick.sourceUrl && !/openstreetmap\.org/.test(pick.sourceUrl) ? pick.sourceUrl : null);
        return (
        <div className="exSheet" role="dialog" aria-label={pick.title} style={{ "--cb": cb, "--ci": ci, "--ca": ca } as React.CSSProperties}>
          {src && <img src={src} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => (real ? setImgBad(true) : setDynBad(true))} />}
          <div className="exBody">
            <span className="exKind">{kind}</span>
            <h3>{pick.title}</h3>
            <div className="where">{pick.placeName}{pick.distanceMiles != null ? `, ${pick.distanceMiles.toFixed(1)} mi` : ""}</div>
            <div className="timeLeft">{pick.valueLabel ? `${pick.valueLabel} · ` : ""}{formatLeft(pick.endAt, now)}</div>
            <div className="acts">
              <a className="save wide" href={mapsLink(pick)} target="_blank" rel="noopener noreferrer">Directions</a>
              {site
                ? <a className="web" href={site} target="_blank" rel="noopener noreferrer nofollow">Website</a>
                : <a className="web" href={`https://www.google.com/search?q=${encodeURIComponent(`${pick.placeName ?? pick.title} ${pick.postcode ?? ""}`.trim())}`} target="_blank" rel="noopener noreferrer nofollow">Search online</a>}
              <button className={"save" + (saved.ids.includes(pick.id) ? " on" : "")} onClick={() => saved.toggle(pick.id)}>{saved.ids.includes(pick.id) ? "Saved" : "Save"}</button>
              <button className="ghost" onClick={() => setPick(null)}>Close</button>
            </div>
            {src && <div className="pnote">{real ? (pick.imagePage?.endsWith("#nearby") ? "Photo taken nearby" : "Photo of this place") : "Illustration · not a photo of this place"}</div>}
            {real && pick.imagePage && <div className="trust"><a href={pick.imagePage} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></div>}
          </div>
        </div>
        );
      })()}
    </div>
  );
}
