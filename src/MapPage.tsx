import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { fetchItems, heatOf, leftOf, navigate, useLocation, useNow, useSaved, type Item } from "./lib";
import { daypart, getTaste, score, why } from "./smart";
import { COLORS } from "./Scope";
import { KIND_PHOTOS, PHOTOS, colorFor, kindOf, photoAsk } from "./topics";

const TYPES: [string, string][] = [["", "All"], ["free", "Free"], ["events", "Events"], ["deals", "Deals"], ["coupons", "Coupons"]];
// Ideas by interest, like the category buttons on Google Maps. Each one is a group of our own categories.
const TOPICS: [string, string, string[]][] = [
  ["family", "Family", ["family"]], ["food", "Food and drink", ["food", "supermarket"]], ["culture", "Museums and fun", ["entertainment"]],
  ["community", "Community", ["community", "freebies"]], ["tickets", "Tickets", ["tickets"]], ["money", "Money help", ["bills", "services"]],
  ["shop", "Shopping", ["shopping", "fashion", "beauty", "home", "tech"]],
];
const mapsLink = (i: Item) => `https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`;
// Free vector map (OpenStreetMap data served by OpenFreeMap: no key, commercial use allowed, credit shown on the map).
const STYLE = "https://tiles.openfreemap.org/styles/bright";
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
  const [topic, setTopic] = useState("");
  const [view, setView] = useState<[number, number, number, number] | null>(null);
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
    const cats = TOPICS.find(t => t[0] === topic)?.[2];
    return [...seen.values()].filter(i => !i.online && (!type || i.type === type) && (!cats || cats.includes(i.category)) && w.every(x => `${i.title} ${i.placeName ?? ""} ${i.category}`.toLowerCase().includes(x)));
  }, [seen, type, topic, q]);
  itemsRef.current = shown;
  // "Picked for you here": the best things inside the part of the map you are looking at, by the same ranking as the Radar (time left, distance, what people voted Hot, what you tend to open).
  const picks = useMemo(() => {
    const nowS = Math.floor(Date.now() / 1000), taste = getTaste(), lift = daypart(nowS).lift;
    const inView = view ? shown.filter(i => i.lat >= view[0] && i.lat <= view[1] && i.lng >= view[2] && i.lng <= view[3]) : shown;
    const seenPlace = new Set<string>();
    return inView.map(i => ({ i, s: score(i, nowS, taste, lift) })).sort((a, b) => b.s - a.s).map(x => x.i)
      .filter(i => { const k = (i.placeName || i.title).toLowerCase(); if (seenPlace.has(k)) return false; seenPlace.add(k); return true; }).slice(0, 10);
  }, [shown, view]);
  const choose = (i: Item) => { setPick(i); mapRef.current?.flyTo({ center: [i.lng, i.lat], zoom: Math.max(mapRef.current.getZoom(), 15), duration: 500 }); };
  const surprise = () => { const pool = picks.slice(0, 8); if (pool.length) choose(pool[Math.floor(Math.random() * pool.length)]); };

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
    const sync = () => { const b = map.getBounds(); setView([b.getSouth(), b.getNorth(), b.getWest(), b.getEast()]); };
    map.on("load", sync);
    map.on("moveend", () => { draw(); sync(); clearTimeout(t); t = setTimeout(load, 500); });
    map.on("dragstart", () => setMoved(true));
    map.on("click", () => setPick(null));
    return () => { clearTimeout(t); markers.forEach(m => m.remove()); map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.loc.lat, geo.loc.lng]);

  useEffect(() => { drawRef.current(); }, [seen, type, topic, q, pick]);

  const count = shown.length;
  const here = () => mapRef.current?.flyTo({ center: [geo.loc.lng, geo.loc.lat], zoom: 14, duration: 600 });
  return (
    <div className={"exMapWrap" + (!pick && picks.length ? " withRec" : "")}>
      <div ref={el} className="exMap" />
      <div className="exTop">
        <div className="exSearch" role="search">
          <button type="button" className="exBack" onClick={() => navigate("/radar")} aria-label="Back to the list">List</button>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search this map" aria-label="Search this map" enterKeyHint="search" />
          {q && <button type="button" className="exClear" onClick={() => setQ("")} aria-label="Clear search">×</button>}
        </div>
        <div className="exChips" role="group" aria-label="Show on map">
          {TYPES.map(([v, l]) => <button key={v} className={"pill" + (type === v && !topic ? " on" : "")} onClick={() => { setType(v); setTopic(""); setPick(null); }}>{l}</button>)}
          {TOPICS.map(([v, l]) => <button key={v} className={"pill interest" + (topic === v ? " on" : "")} onClick={() => { setTopic(topic === v ? "" : v); setPick(null); }}>{l}</button>)}
        </div>
      </div>
      {moved && !busy && <button type="button" className="exArea" onClick={load}>Search this area</button>}
      <span className="exCount" aria-live="polite">{busy ? "Loading…" : `${count} on map`}</span>
      <button className="exLocate" aria-label="Back to my location" onClick={here}>◎</button>
      {!pick && picks.length > 0 && (
        <div className="exRec" role="region" aria-label="Picked for you here">
          <div className="exRecHead"><b>Picked for you here</b><button type="button" onClick={surprise}>Surprise me</button></div>
          <div className="exRecRow">
            {picks.map(i => {
              const k = kindOf(i), ask = photoAsk(i, k);
              const src = i.imageUrl ?? (ask ? `/api/photo?q=${encodeURIComponent(ask.q)}&b=${encodeURIComponent(ask.b)}&n=${ask.n}` : (KIND_PHOTOS[k] ?? PHOTOS[i.category]));
              const reason = why(i, now), hot = heatOf(i);
              return (
                <button key={i.id} type="button" className="exRecCard" onClick={() => choose(i)}>
                  {src && <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" />}
                  <span><b>{i.title}</b><em>{i.placeName}{i.distanceMiles != null ? ` · ${i.distanceMiles.toFixed(1)} mi` : ""}</em>{(reason || hot >= 2) && <i>{hot >= 2 ? `Hot ${hot}` : reason}</i>}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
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
            <div className="timeLeft">{pick.valueLabel ? `${pick.valueLabel} · ` : ""}{leftOf(pick, now)}</div>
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
