import { Row } from "./Row";
import { FridayJoin } from "./FridayJoin";
import "./freeday.css";
import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { effectiveType, endsToday, fetchItems, heatOf, isFreeWithSpend, isOpenNow, leftOf, licenceLink, navigate, readListMapCtx, shareLink, useLocation, useNow, useSaved, writeListMapCtx, type Item } from "./lib";
import { openState as itemOpenState } from "./hours";
import { daypart, getTaste, score, why } from "./smart";
import { ACCESSIBLE, BABY, BALL, BIT_ICON, FREE, GYM, LAYER_COLOR, PLAY, SWIM, fuelAt, sportIn, when, facts, milesBetween, openState, playgroundsAt, toiletIndex, toiletsIn, foodbanksIn, outdoorsAt, type Layer, type Spot } from "./mapLayers";
import { pinFor, pinSvg, type PinIcon } from "./mapPins";
import { colorFor, kindOf } from "./topics";
import { CAT6_LIST, cat6Of, isFamilyItem, resolveLegacyCat } from "./categories";
import { FuelCard, brandLook } from "./Fuel";

const TYPES: [string, string][] = [["", "All"], ["free", "Pure free"], ["events", "Events"], ["deals", "Deals"]];
// Canonical 6 categories on the map (matching Radar & Explore).
const TOPICS: [string, string][] = CAT6_LIST.map(c => [c.id, c.short]);
const sourceLabelOf = (src: string) =>
  src === "openactive" || src === "osm" || src === "ticketmaster" || src === "awin" || src === "tickts"
    ? "Official feed"
    : src === "community" ? "Posted by the business" : "Checked by us";
const priceBadgeOf = (i: Item): { text: string; pureFree: boolean } | null => {
  if (effectiveType(i) === "free") return { text: "£0", pureFree: true };
  if (isFreeWithSpend(i)) return { text: "Spend", pureFree: false };
  const s = `${i.valueLabel ?? ""} ${i.title}`;
  const m = /(£\d+(?:\.\d{1,2})?|\d{1,2}%\s*off|\d+\s*for\s*£?\d+)/i.exec(s);
  return m ? { text: m[1].replace(/\s+/g, " "), pureFree: false } : null;
};
const mapsLink = (i: Item) => `https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`;
// Free vector map (OpenStreetMap data served by OpenFreeMap: no key, commercial use allowed, credit shown on the map).
const STYLE = "https://tiles.openfreemap.org/styles/bright";
maplibregl.setWorkerUrl("/maplibre/maplibre-gl-worker.mjs"); // the worker file must be served by us; Vite does not copy it for v6

// A map to explore like Google Maps: search, filter chips, pins that merge into numbered bubbles, "Search this area" after you move,
// a blue dot for you, and a card at the bottom with photo, time left, directions and website.
const sameSpot = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => Math.abs(a.lat - b.lat) < 0.00012 && Math.abs(a.lng - b.lng) < 0.0002;

const topicForCat = (cat: string) => { const r = resolveLegacyCat(cat); return r.cat !== "all" && r.cat !== "students" ? r.cat : ""; };

export function MapPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const el = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const drawRef = useRef<() => void>(() => {});
  const now = useNow();
  const saved = useSaved();
  const [type, setType] = useState(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("free") === "1") return "free";
    const v = sp.get("type") ?? (readListMapCtx().pureFree ? "free" : readListMapCtx().type) ?? "";
    return TYPES.some(([k]) => k && k === v) ? v : "";
  });
  const [topic, setTopic] = useState(() => {
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("cat") ?? sp.get("topic") ?? readListMapCtx().cat ?? "";
    return topicForCat(t);
  });
  const [familyOnly, setFamilyOnly] = useState(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("tag") === "family") return true;
    const raw = sp.get("cat") ?? sp.get("topic") ?? "";
    if (raw && resolveLegacyCat(raw).family) return true;
    return !!readListMapCtx().family;
  });
  const [endsTodayOnly, setEndsTodayOnly] = useState(() => {
    const sp = new URLSearchParams(window.location.search).get("endsToday");
    if (sp !== null) return sp === "1";
    return !!readListMapCtx().endsToday;
  });
  const [openNowOnly, setOpenNowOnly] = useState(() => {
    const sp = new URLSearchParams(window.location.search).get("open");
    if (sp !== null) return sp === "1";
    return !!readListMapCtx().openNow;
  });
  const [legend, setLegend] = useState(false);
  const [shareMsg, setShareMsg] = useState("");
  const [mapErr, setMapErr] = useState("");
  // "wait": no streets yet, so no pins either. "slow": ten seconds without streets, so the pins come anyway and we say why.
  const [paint, setPaint] = useState<"wait" | "slow" | "done">("wait");
  const [mapRetry, setMapRetry] = useState(0);
  const [view, setView] = useState<[number, number, number, number] | null>(null);
  const [q, setQ] = useState(() => new URLSearchParams(window.location.search).get("q") ?? readListMapCtx().q ?? "");
  const [seen, setSeen] = useState<Map<number, Item>>(new Map());
  const [pick, setPick] = useState<Item | null>(null);
  const [busy, setBusy] = useState(false);
  const [moved, setMoved] = useState(false);
  const [imgBad, setImgBad] = useState(false);
  const [onMapCount, setOnMapCount] = useState<number | null>(null);
  const [nearestJump, setNearestJump] = useState<{ lat: number; lng: number; miles: number; zoom: number } | null>(null);
  useEffect(() => { setImgBad(false); setShareMsg(""); }, [pick?.id]);
  // Keep List <-> Map filter context in sync (sessionStorage + URL query) without creating extra history entries.
  useEffect(() => {
    writeListMapCtx({
      type: type || undefined,
      cat: topic || undefined,
      family: familyOnly || undefined,
      pureFree: type === "free" || undefined,
      endsToday: endsTodayOnly || undefined,
      openNow: openNowOnly || undefined,
      q: q.trim() || undefined,
    });
    const sp = new URLSearchParams(window.location.search);
    if (type) sp.set("type", type); else sp.delete("type");
    sp.delete("free");
    if (topic) sp.set("cat", topic); else sp.delete("cat");
    sp.delete("topic");
    if (familyOnly) sp.set("tag", "family"); else sp.delete("tag");
    if (endsTodayOnly) sp.set("endsToday", "1"); else sp.delete("endsToday");
    if (openNowOnly) sp.set("open", "1"); else sp.delete("open");
    if (q.trim()) sp.set("q", q.trim()); else sp.delete("q");
    const qs = sp.toString();
    window.history.replaceState(window.history.state, "", qs ? `/map?${qs}` : "/map");
  }, [type, topic, familyOnly, endsTodayOnly, openNowOnly, q]);
  const goList = () => {
    const sp = new URLSearchParams();
    if (type) sp.set("type", type);
    if (topic) sp.set("cat", topic);
    if (familyOnly) sp.set("tag", "family");
    if (endsTodayOnly) sp.set("endsToday", "1");
    if (openNowOnly) sp.set("open", "1");
    if (q.trim()) sp.set("q", q.trim());
    if ([...sp.keys()].length > 0) sp.set("from", "map");
    const qs = sp.toString();
    navigate(qs ? `/radar?${qs}` : "/radar");
  };
  const [peek, setPeek] = useState(false);
  const [lost, setLost] = useState("");
  const goPlace = async () => {
    const want = q.trim(); if (want.length < 2) return;
    try {
      const { place } = await fetch(`/api/place?q=${encodeURIComponent(want)}`).then(r => r.json()) as { place: { lat: number; lng: number; zoom: number } | null };
      if (!place) { setLost(want); return; }
      (document.activeElement as HTMLElement | null)?.blur();
      setQ(""); setPick(null); setSpot(null);
      mapRef.current?.flyTo({ center: [place.lng, place.lat], zoom: place.zoom, duration: 900 });
    } catch { setLost(want); }
  };
  const pickRef = useRef<number | null>(null); pickRef.current = pick?.id ?? null;
  const itemsRef = useRef<Item[]>([]);
  const shown = useMemo(() => {
    const w = q.toLowerCase().split(/\s+/).filter(Boolean);
    return [...seen.values()].filter(i =>
      !i.online
      && (!type || effectiveType(i) === type)
      && (!topic || cat6Of(i) === topic)
      && (!familyOnly || isFamilyItem(i))
      && (!endsTodayOnly || endsToday(i, now))
      && (!openNowOnly || isOpenNow(i, now))
      && w.every(x => `${i.title} ${i.placeName ?? ""} ${i.category}`.toLowerCase().includes(x))
    );
  }, [seen, type, topic, familyOnly, endsTodayOnly, openNowOnly, q, now]);
  itemsRef.current = shown;
  // Map layers: toilets and playgrounds replace the offers while switched on, so the map never gets crowded.
  const [layer, setLayer] = useState<Layer | null>(null);
  const [tiles, setTiles] = useState<Set<string>>(new Set());
  const [spots, setSpots] = useState<Spot[]>([]);
  const [need, setNeed] = useState(0);
  const [fuel, setFuel] = useState<"e10" | "b7">("e10");
  const [spot, setSpot] = useState<Spot | null>(null);
  const [note, setNote] = useState("");
  const [hint, setHint] = useState("");
  const [fetching, setFetching] = useState(false);
  const jumpRef = useRef(false); // true just after a layer is switched on: go to the nearest one if none are in view
  useEffect(() => { void toiletIndex().then(setTiles); }, []);
  useEffect(() => { if (layer) document.querySelector(".exChips .pill.on")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [layer]);
  // A link such as /map?layer=foodbanks opens that layer straight away.
  useEffect(() => { const l = new URLSearchParams(window.location.search).get("layer"); if (l === "foodbanks" || l === "walks" || l === "dogs") setLayer(l); }, []);
  const layerRef = useRef<Layer | null>(null); layerRef.current = layer;
  const spotsRef = useRef<Spot[]>([]); spotsRef.current = spots.filter(x => (x.flags & need) === need);
  const needRef = useRef(0); needRef.current = need;
  const spotRef = useRef<string | null>(null); spotRef.current = spot?.id ?? null;
  useEffect(() => {
    setNote("");
    if (!layer || !view) return;
    const [south, north, west, east] = view;
    let live = true;
    if (north - south > 0.6) { setSpots([]); setNote("Zoom in to see them"); return; }
    setFetching(true);
    const done = () => { if (live) setFetching(false); };
    if (layer === "fuel") {
      const lat = (south + north) / 2, lng = (west + east) / 2;
      const radius = Math.min(25, Math.max(3, Math.ceil(milesBetween({ lat, lng }, { lat: north, lng: east }))));
      void fuelAt(lat, lng, fuel, radius).then(got => { if (live) { setSpots(got); if (!got.length) setNote("No prices here yet"); } }).catch(() => { if (live) setNote("Could not load, move the map to try again"); }).finally(done);
    }
    else if (layer === "sport") void sportIn({ south, north, west, east }).then(async got => {
      if (!live) return;
      setSpots(got);
      const inside = got.some(s => s.lat >= south && s.lat <= north && s.lng >= west && s.lng <= east);
      const jump = jumpRef.current; jumpRef.current = false;
      if (inside) return;
      setNote("No sessions listed here yet");
      if (!jump) return;
      const me = { lat: (south + north) / 2, lng: (west + east) / 2 };
      const wide = await sportIn({ south: me.lat - 0.8, north: me.lat + 0.8, west: me.lng - 1.2, east: me.lng + 1.2 });
      const best = wide.map(s => ({ s, d: milesBetween(geo.loc, s) })).sort((a, b) => a.d - b.d)[0];
      if (!live || !best) return;
      // Anti-teleport: never move the map without the user asking; offer an explicit button instead.
      setNearestJump({ lat: best.s.lat, lng: best.s.lng, miles: best.d, zoom: 12.5 });
      setHint(`No sport venues here · Nearest is ${Math.round(best.d)} mi away`);
    }).catch(() => { if (live) setNote("Could not load, move the map to try again"); }).finally(done);
    else if (layer === "toilets") void toiletsIn({ south, north, west, east }, tiles).then(got => { if (live) setSpots(got); }).finally(done);
    else if (layer === "foodbanks") void foodbanksIn({ south, north, west, east }).then(got => { if (live) setSpots(got); }).catch(() => { if (live) setNote("Could not load, move the map to try again"); }).finally(done);
    else if (layer === "walks" || layer === "dogs") void outdoorsAt(layer, (south + north) / 2, (west + east) / 2).then(({ spots: got, ok }) => {
      if (!live) return;
      setSpots(prev => [...new Map([...prev.filter(x => x.id[0] === layer[0]), ...got].map(x => [x.id, x])).values()]);
      if (!ok && !got.length) setNote("Busy just now, move the map to try again");
      else if (!got.length) setNote("Nothing mapped just here, move the map");
    }).catch(() => { if (live) setNote("Could not load, move the map to try again"); }).finally(done);
    else void playgroundsAt((south + north) / 2, (west + east) / 2).then(({ spots: got, ok }) => {
      if (!live) return;
      setSpots(prev => [...new Map([...prev.filter(x => x.id[0] === "p"), ...got].map(x => [x.id, x])).values()]);
      if (!ok && !got.length) setNote("Busy just now, move the map to try again");
    }).catch(() => { if (live) setNote("Could not load, move the map to try again"); }).finally(done);
    return () => { live = false; setFetching(false); };
  }, [layer, view, tiles, fuel]);
  const openLayer = (l: Layer) => { setLayer(layer === l ? null : l); setSpots([]); setSpot(null); setPick(null); setNeed(0); setHint(""); setNearestJump(null); jumpRef.current = layer !== l; };
  const offers = () => { setLayer(null); setSpot(null); setHint(""); setNearestJump(null); };
  // Anti-teleport filter: fetch nearby matches for the active filter, but NEVER auto-pan/zoom the map away from where the user is looking.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || (!type && !topic && !familyOnly)) { setHint(""); setNearestJump(null); return; }
    const c = map.getCenter();
    let live = true;
    setBusy(true); setHint(""); setNearestJump(null);
    fetchItems({ lat: String(c.lat), lng: String(c.lng), radius: "60", ...(type ? { type } : {}), ...(topic ? { cats: topic } : {}) }).then(got => {
      if (!live) return;
      setSeen(prev => { const n = new Map(prev); for (const i of got) n.set(i.id, i); return n; });
      const near = got.filter(i => !i.online && (!type || effectiveType(i) === type) && (!topic || cat6Of(i) === topic) && (!familyOnly || isFamilyItem(i))).map(i => ({ i, d: milesBetween(geo.loc, i) })).sort((a, b) => a.d - b.d);
      if (!near.length) { setHint("Nothing like this within 60 miles yet"); return; }
      const b = map.getBounds();
      if (near.some(x => b.contains([x.i.lng, x.i.lat]))) return;
      setNearestJump({ lat: near[0].i.lat, lng: near[0].i.lng, miles: near[0].d, zoom: 13.5 });
      setHint(`None in this area · Nearest is ${Math.round(near[0].d)} mi away`);
    }).catch(() => { if (live) setHint("Could not load, try again"); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; setBusy(false); };
  }, [type, topic, familyOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  // "Picked for you here": the best things inside the part of the map you are looking at, by the same ranking as the Radar (time left, distance, what people voted Hot, what you tend to open).
  const picks = useMemo(() => {
    const nowS = Math.floor(Date.now() / 1000), taste = getTaste(), lift = daypart(nowS).lift;
    const inView = view ? shown.filter(i => i.lat >= view[0] && i.lat <= view[1] && i.lng >= view[2] && i.lng <= view[3]) : shown;
    const seenPlace = new Set<string>();
    return inView.map(i => ({ i, s: score(i, nowS, taste, lift) })).sort((a, b) => b.s - a.s).map(x => x.i)
      .filter(i => { const k = (i.placeName || i.title).toLowerCase(); if (seenPlace.has(k)) return false; seenPlace.add(k); return true; }).slice(0, 10);
  }, [shown, view]);
  const choose = (i: Item) => { setPick(i); setPeek(false); mapRef.current?.flyTo({ center: [i.lng, i.lat], zoom: Math.max(mapRef.current.getZoom(), 15), duration: 500 }); };
  const hereToo = pick ? shown.filter(i => i.id !== pick.id && sameSpot(i, pick)).slice(0, 8) : [];
  const surprise = () => { const pool = picks.slice(0, 8); if (pool.length) choose(pool[Math.floor(Math.random() * pool.length)]); };

  const loadedRef = useRef<{ lat: number; lng: number; r: number }[]>([]);
  // Load what is in view (centre and radius of the visible area), merge with what was already loaded.
  const load = async () => {
    const map = mapRef.current; if (!map) return;
    const c = map.getCenter(), b = map.getBounds();
    const miles = Math.min(60, Math.max(1, c.distanceTo(b.getNorthEast()) / 1609.34));
    if (loadedRef.current.some(a => milesBetween(a, { lat: c.lat, lng: c.lng }) + miles <= a.r)) { setMoved(false); return; }
    setBusy(true);
    try {
      const got = await fetchItems({ lat: String(c.lat), lng: String(c.lng), radius: miles.toFixed(1) });
      if (got.length < 250) loadedRef.current.push({ lat: c.lat, lng: c.lng, r: miles }); // a full answer: smaller views inside it need no new request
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
    setMapErr(""); setPaint("wait");
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({ container: el.current, style: STYLE, center: [geo.loc.lng, geo.loc.lat], zoom: 13, fadeDuration: 0, attributionControl: { compact: false }, dragRotate: false, pitchWithRotate: false });
    } catch {
      setMapErr("Map view could not start on this device.");
      return;
    }
    map.touchZoomRotate.disableRotation();
    mapRef.current = map;
    const resizeSoon = () => { try { map.resize(); } catch { /* ignore */ } };
    requestAnimationFrame(resizeSoon);
    const rTimer = setTimeout(resizeSoon, 250);
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resizeSoon) : null;
    if (ro && el.current) ro.observe(el.current);
    const onVis = () => { if (document.visibilityState === "visible") resizeSoon(); };
    document.addEventListener("visibilitychange", onVis);
    map.on("error", ev => {
      const msg = String((ev as { error?: { message?: string } })?.error?.message ?? "");
      if (/webgl|context/i.test(msg)) setMapErr("Map graphics paused. Tap reload to restore.");
    });
    const meEl = document.createElement("div"); meEl.className = "mapMe"; meEl.setAttribute("aria-label", "You are here");
    new maplibregl.Marker({ element: meEl }).setLngLat([geo.loc.lng, geo.loc.lat]).addTo(map);
    let markers: maplibregl.Marker[] = [];
    const draw = () => {
      markers.forEach(m => m.remove()); markers = [];
      const zoom = map.getZoom(), CELL = zoom < 9 ? 96 : zoom < 12 ? 72 : 52, cells = new Map<string, Pin[]>();
      const lay = layerRef.current;
      type Pin = { lat: number; lng: number; title: string; col: string; icon: PinIcon; on: boolean; quiet?: boolean; pureFree?: boolean; priceText?: string; paid?: boolean; open: () => void };
      const pins: Pin[] = lay
        ? spotsRef.current.map(x => ({ lat: x.lat, lng: x.lng, title: x.name, col: LAYER_COLOR[lay], icon: lay === "sport" ? BIT_ICON[needRef.current & ~FREE] ?? x.icon ?? "fitness" : lay === "fuel" ? "sport" : lay, on: spotRef.current === x.id, open: () => { setSpot(x); setPeek(false); } }))
        : itemsRef.current.map(x => {
            const pb = priceBadgeOf(x);
            const pureFree = pb?.pureFree === true;
            return {
              lat: x.lat, lng: x.lng, title: x.title,
              col: pureFree ? "#0B7A56" : colorFor(kindOf(x), x.category)[2],
              icon: pinFor(kindOf(x), x),
              on: pickRef.current === x.id,
              quiet: ["Book swap", "Give box"].includes(kindOf(x)),
              pureFree,
              priceText: pb?.text,
              paid: !!(x.sponsored || x.affiliate),
              open: () => { setPick(x); setPeek(false); },
            };
          });
      const view = map.getBounds(), quiet = new Map<string, Pin>();
      if (lay === "fuel") {
        const placed: { x: number; y: number }[] = [];
        const onView = spotsRef.current.filter(s => view.contains([s.lng, s.lat])); // already cheapest first
        onView.forEach(s => {
          const p = map.project([s.lng, s.lat]), room = !placed.some(o => Math.abs(o.x - p.x) < 66 && Math.abs(o.y - p.y) < 36);
          const node = document.createElement("button"); node.type = "button"; node.setAttribute("aria-label", `${s.name} ${s.label}`);
          const look = brandLook(s.station?.brand ?? "", s.name), mark = document.createElement("i"); mark.textContent = look.text; Object.assign(mark.style, look.style);
          if (room || s.id === spotRef.current) { placed.push(p); node.className = "mapPrice" + (s.label === onView[0].label ? " cheap" : "") + (s.id === spotRef.current ? " on" : ""); node.append(mark, s.label ?? ""); }
          else { node.className = "mapDot"; node.style.setProperty("--c", "#64748b"); }
          node.addEventListener("click", e => { e.stopPropagation(); setSpot(s); setPeek(false); });
          markers.push(new maplibregl.Marker({ element: node, anchor: node.className === "mapDot" ? "center" : "bottom" }).setLngLat([s.lng, s.lat]).addTo(map));
        });
        setOnMapCount(onView.length);
        return;
      }
      for (const i of pins) {
        if (!view.contains([i.lng, i.lat])) continue;
        const p = map.project([i.lng, i.lat]);
        if (i.quiet && !i.on && zoom < 14) { quiet.set(`${Math.floor(p.x / 22)}:${Math.floor(p.y / 22)}`, i); continue; }
        const k = `${Math.floor(p.x / CELL)}:${Math.floor(p.y / CELL)}`;
        const c = cells.get(k); if (c) c.push(i); else cells.set(k, [i]);
      }
      let rendered = 0;
      // Like Google Maps: the very common places are only small dots until you come closer. If nothing else is in view, they still show.
      if (zoom >= 9 || !cells.size) quiet.forEach(i => {
        rendered++;
        const node = document.createElement("button"); node.type = "button"; node.className = "mapDot"; node.style.setProperty("--c", i.col); node.setAttribute("aria-label", i.title);
        node.addEventListener("click", e => { e.stopPropagation(); i.open(); });
        markers.push(new maplibregl.Marker({ element: node }).setLngLat([i.lng, i.lat]).addTo(map));
      });
      cells.forEach(group => {
        rendered += group.length;
        const first = group[0], col = first.col;
        const node = document.createElement("button"); node.type = "button";
        let lat: number, lng: number;
        // Several things at one address can never be pulled apart by zooming: one pin with a number, and the card lists them.
        const oneSpot = group.every(g => sameSpot(g, first));
        if (group.length === 1 || oneSpot) {
          const usePill = !lay && !!first.priceText;
          if (usePill) {
            node.className = "mapOfferPin" + (first.pureFree ? " pureFree" : " priced") + (first.on ? " on" : "");
            node.setAttribute("aria-label", `${first.pureFree ? "Pure free £0" : first.priceText}${first.paid ? " (Paid)" : ""} — ${first.title}`);
            node.addEventListener("click", e => { e.stopPropagation(); first.open(); });
            if (first.paid) { const p = document.createElement("b"); p.className = "pinPaid"; p.textContent = "Paid"; node.appendChild(p); }
            const lbl = document.createElement("span"); lbl.textContent = first.priceText!; node.appendChild(lbl);
            if (group.length > 1) { const n = document.createElement("em"); n.textContent = `+${group.length - 1}`; node.appendChild(n); }
          } else {
            node.className = "mapPin" + (first.pureFree ? " pureFree" : "") + (first.on ? " on" : ""); node.style.setProperty("--c", col); node.setAttribute("aria-label", first.title);
            node.addEventListener("click", e => { e.stopPropagation(); first.open(); });
            node.innerHTML = pinSvg(first.icon);
            if (group.length > 1) { const n = document.createElement("em"); n.textContent = String(group.length); node.appendChild(n); node.setAttribute("aria-label", `${group.length} things at ${first.title}`); }
          }
          // A name beside the pin once you are close in, like Google Maps, but only where it will not cover a neighbour.
          if (!usePill && map.getZoom() >= 14.5) {
            const p = map.project([first.lng, first.lat]);
            const crowded = pins.some(o => { if (o === first || sameSpot(o, first)) return false; const q = map.project([o.lng, o.lat]); return q.x > p.x - 20 && q.x - p.x < 140 && Math.abs(q.y - p.y) < 34; });
            if (first.on || !crowded) { const tag = document.createElement("span"); tag.textContent = first.title; node.appendChild(tag); }
          }
          lat = first.lat; lng = first.lng;
        } else {
          const freeN = group.filter(g => g.pureFree).length;
          const sz = group.length >= 50 ? " lg" : group.length >= 10 ? " md" : " sm";
          node.className = "mapClu" + sz + (freeN > 0 && !lay ? " hasFree" : "");
          node.style.setProperty("--c", lay ? col : "#12284B");
          node.style.color = "#fff";
          node.textContent = String(group.length);
          node.setAttribute("aria-label", `${group.length} places here${freeN > 0 ? `, ${freeN} free` : ""}`);
          node.addEventListener("click", e => {
            e.stopPropagation();
            const b = new maplibregl.LngLatBounds(); group.forEach(g => b.extend([g.lng, g.lat]));
            map.fitBounds(b, { padding: 70, maxZoom: 17, duration: 500 });
          });
          lat = group.reduce((t, x) => t + x.lat, 0) / group.length; lng = group.reduce((t, x) => t + x.lng, 0) / group.length;
        }
        markers.push(new maplibregl.Marker({ element: node, anchor: group.length === 1 || oneSpot ? "bottom" : "center" }).setLngLat([lng, lat]).addTo(map));
      });
      setOnMapCount(rendered);
    };
    drawRef.current = draw;
    let t: ReturnType<typeof setTimeout>;
    const sync = () => { const b = map.getBounds(); setView([b.getSouth(), b.getNorth(), b.getWest(), b.getEast()]); };
    const slow = setTimeout(() => setPaint(p => (p === "wait" ? "slow" : p)), 10000);
    map.on("load", () => { clearTimeout(slow); setPaint("done"); draw(); sync(); });
    map.on("resize", () => { draw(); sync(); });
    map.on("moveend", () => { draw(); sync(); clearTimeout(t); t = setTimeout(load, 500); });
    map.on("dragstart", () => setMoved(true));
    map.on("movestart", e => { if ((e as { originalEvent?: Event }).originalEvent) { setPeek(true); if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur(); } });
    map.on("click", () => { setPick(null); setSpot(null); });
    return () => { clearTimeout(t); clearTimeout(slow); clearTimeout(rTimer); ro?.disconnect(); document.removeEventListener("visibilitychange", onVis); markers.forEach(m => m.remove()); map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo.loc.lat, geo.loc.lng, mapRetry]);

  useEffect(() => { drawRef.current(); }, [seen, type, topic, familyOnly, endsTodayOnly, openNowOnly, q, pick, layer, spots, need, spot]);

  // Count strictly matches the pins currently rendered inside map bounds.
  const onScreen = (p: { lat: number; lng: number }) => !!view && p.lat >= view[0] && p.lat <= view[1] && p.lng >= view[2] && p.lng <= view[3];
  const count = onMapCount ?? 0;
  const prices = layer === "fuel" ? spots.filter(onScreen).map(x => x.station?.pence ?? Infinity) : [];
  const lowest = prices.length ? Math.min(...prices) : undefined;
  const here = () => mapRef.current?.flyTo({ center: [geo.loc.lng, geo.loc.lat], zoom: 14, duration: 600 });
  return (
    <>
      <h1 className="srOnly">Map of free and cheap things near you</h1>
    <div className={"exMapWrap" + (!layer && !pick && picks.length ? " withRec" : "") + (paint === "wait" ? " waiting" : "")}>
      <div ref={el} className="exMap" />
      {paint !== "done" && !mapErr && <div className={"exWait " + paint} role="status"><span><i aria-hidden="true" />{paint === "wait" ? "Drawing the map" : "The streets are slow to load. The pins are in the right place."}</span></div>}
      {mapErr && (
        <div className="exMapErr" role="alert">
          <b>{mapErr}</b>
          <div className="row">
            <button type="button" className="save" onClick={() => setMapRetry(n => n + 1)}>Reload map</button>
            <button type="button" className="pill" onClick={goList}>Open Radar list</button>
          </div>
        </div>
      )}
      <div className="exTop">
        <form className="exSearch" role="search" onSubmit={e => { e.preventDefault(); void goPlace(); }}>
          <button type="button" className="exBack" onClick={goList} aria-label="Back to the list">List</button>
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Town, postcode or place" aria-label="Search the map" enterKeyHint="go" />
          {q && <button type="button" className="exClear" onClick={() => setQ("")} aria-label="Clear search">×</button>}
        </form>
        {q.trim().length >= 2 && <button type="button" className="mapGo" onClick={goPlace}>{lost === q.trim() ? <>No town or postcode called “{q.trim()}”</> : <>Go to <b>{q.trim()}</b> ›</>}</button>}
        <Row className="exChips" label="Show on map">
          {tiles.size > 0 && <button className={"pill interest" + (layer === "toilets" ? " on" : "")} aria-pressed={layer === "toilets"} onClick={() => openLayer("toilets")}>Toilets</button>}
          <button className={"pill interest" + (layer === "fuel" ? " on" : "")} aria-pressed={layer === "fuel"} onClick={() => openLayer("fuel")}>Petrol</button>
          <button className={"pill interest" + (layer === "sport" ? " on" : "")} aria-pressed={layer === "sport"} onClick={() => openLayer("sport")}>Sport</button>
          <button className={"pill interest" + (layer === "playgrounds" ? " on" : "")} aria-pressed={layer === "playgrounds"} onClick={() => openLayer("playgrounds")}>Playgrounds</button>
          <button className={"pill interest" + (layer === "foodbanks" ? " on" : "")} aria-pressed={layer === "foodbanks"} onClick={() => openLayer("foodbanks")}>Food banks</button>
          <button className={"pill interest" + (layer === "walks" ? " on" : "")} aria-pressed={layer === "walks"} onClick={() => openLayer("walks")}>Walks</button>
          <button className={"pill interest" + (layer === "dogs" ? " on" : "")} aria-pressed={layer === "dogs"} onClick={() => openLayer("dogs")}>Dogs</button>
          {TYPES.map(([v, l]) => {
            const on = !layer && type === v && (v !== "" || (!topic && !familyOnly && !endsTodayOnly && !openNowOnly));
            return <button key={v} type="button" className={"pill" + (on ? " on" : "") + (v === "free" ? " pureFreeChip" : "")} aria-pressed={on} onClick={() => { offers(); setType(v); if (!v) { setTopic(""); setFamilyOnly(false); setEndsTodayOnly(false); setOpenNowOnly(false); } setPick(null); }}>{l}</button>;
          })}
          <button type="button" className={"pill interest" + (!layer && endsTodayOnly ? " on" : "")} aria-pressed={!layer && endsTodayOnly} onClick={() => { offers(); setEndsTodayOnly(v => !v); setPick(null); }}>Ends today</button>
          <button type="button" className={"pill interest" + (!layer && openNowOnly ? " on" : "")} aria-pressed={!layer && openNowOnly} onClick={() => { offers(); setOpenNowOnly(v => !v); setPick(null); }}>Open now</button>
          <button type="button" className={"pill interest" + (!layer && familyOnly ? " on" : "")} aria-pressed={!layer && familyOnly} onClick={() => { offers(); setFamilyOnly(v => !v); setPick(null); }}>Family</button>
          {TOPICS.map(([v, l]) => <button key={v} type="button" className={"pill interest" + (!layer && topic === v ? " on" : "")} aria-pressed={!layer && topic === v} onClick={() => { offers(); setTopic(topic === v ? "" : v); setPick(null); }}>{l}</button>)}
        </Row>
        {layer === "fuel" && (
          <div className="exChips" role="group" aria-label="Fuel type">
            {([["e10", "Unleaded"], ["b7", "Diesel"]] as const).map(([v, l]) => <button key={v} className={"pill" + (fuel === v ? " on" : "")} aria-pressed={fuel === v} onClick={() => { setFuel(v); setSpots([]); setSpot(null); }}>{l}</button>)}
          </div>
        )}
        {layer === "toilets" && (
          <div className="exChips" role="group" aria-label="Toilet needs">
            {([[ACCESSIBLE, "Accessible"], [BABY, "Baby change"], [FREE, "Free"]] as const).map(([bit, l]) => <button key={bit} className={"pill" + (need & bit ? " on" : "")} aria-pressed={!!(need & bit)} onClick={() => { setNeed(need ^ bit); setSpot(null); }}>{l}</button>)}
          </div>
        )}
        {layer === "sport" && (
          <div className="exChips" role="group" aria-label="Activity">
            {([[FREE, "Free"], [SWIM, "Swimming"], [GYM, "Gym"], [BALL, "Racket and ball"], [PLAY, "Soft play"]] as const).map(([bit, l]) => <button key={bit} className={"pill" + (need & bit ? " on" : "")} aria-pressed={!!(need & bit)} onClick={() => { setNeed(bit === FREE ? need ^ FREE : (need & FREE) | (need & bit ? 0 : bit)); setSpot(null); }}>{l}</button>)}
          </div>
        )}
        {moved && !busy && !layer && <button type="button" className="exArea" onClick={load}>Search this area</button>}
        {hint && <p className="exNote">{hint}{nearestJump && <button type="button" className="exJump" onClick={() => { mapRef.current?.flyTo({ center: [nearestJump.lng, nearestJump.lat], zoom: nearestJump.zoom, duration: 700 }); setNearestJump(null); setHint(""); }}>Go to nearest</button>}</p>}
        {layer && !hint && <p className="exNote">{note || (layer === "walks" || layer === "dogs" ? "From OpenStreetMap. Check access and rules on site" : layer === "fuel" ? "Green is the cheapest on screen. UK Fuel Finder" : layer === "sport" ? "OpenActive, CC BY 4.0. Check times before you go" : layer === "toilets" ? <>Data: <a href="https://www.toiletmap.org.uk/dataset" target="_blank" rel="noopener noreferrer">Toilet Map</a>, CC BY 4.0</> : layer === "foodbanks" ? <>Many need a referral, check first. Data: <a href="https://www.givefood.org.uk" target="_blank" rel="noopener noreferrer">Give Food</a>, CC BY 4.0</> : "© OpenStreetMap contributors")}</p>}
      </div>
      <div className="exCountRow">
        <span className="exCount" aria-live="polite">{busy || fetching || onMapCount === null ? "Loading…" : `${count} in view`}</span>
        {!layer && <button type="button" className={"exLegBtn" + (legend ? " on" : "")} aria-expanded={legend} onClick={() => setLegend(v => !v)}>Legend</button>}
      </div>
      {legend && !layer && (
        <div className="exLegend" role="note" aria-label="Map pin legend">
          <span><i className="legSwatch mint">£0</i> Pure free (£0)</span>
          <span><i className="legSwatch navy">£</i> Paid / deal</span>
          <span><i className="legSwatch clu">3</i> Cluster (tap to zoom)</span>
          <span><i className="legSwatch dot" /> Always-free stop</span>
        </div>
      )}
      <button className="exLocate" aria-label="Back to my location" onClick={here}>◎</button>
      {!layer && !pick && picks.length > 0 && (
        <div className="exRec" role="region" aria-label="Picked for you here">
          <div className="exRecHead"><b>Picked for you here</b><button type="button" onClick={surprise}>Surprise me</button></div>
          <div className="exRecRow">
            {picks.map(i => {
              const k = kindOf(i);
              const reason = why(i, now), hot = heatOf(i);
              return (
                <button key={i.id} type="button" className="exRecCard" onClick={() => choose(i)}>
                  {i.imageUrl ? <img src={i.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <i className="exPin" style={{ "--c": colorFor(k, i.category)[2] } as React.CSSProperties} aria-hidden="true" dangerouslySetInnerHTML={{ __html: pinSvg(pinFor(k, i)) }} />}
                  <span><b>{i.title}</b><em>{i.placeName} · {milesBetween(geo.loc, i).toFixed(1)} mi</em>{(reason || hot >= 2) && <i>{hot >= 2 ? `Hot ${hot}` : reason}</i>}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {layer === "fuel" && spot?.station && (
        <div className={"mapFuel" + (peek ? " peek" : "")} onClick={() => setPeek(false)} role="dialog" aria-label={spot.name}>
          <button type="button" className="shut" onClick={e => { e.stopPropagation(); setSpot(null); }} aria-label="Close">×</button>
          <FuelCard key={spot.id} s={{ ...spot.station, miles: Math.round(milesBetween(geo.loc, spot) * 10) / 10 }} fuel={fuel} now={now} cheapest={lowest} average={spot.average}
            best={spot.station.pence === lowest ? "Cheapest on screen" : undefined} />
        </div>
      )}
      {layer && layer !== "fuel" && spot && (() => {
        const state = layer === "toilets" ? openState(spot.hours) : null;
        const miles = milesBetween(geo.loc, spot);
        const share = () => {
          const url = `https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`;
          void shareLink({ title: spot.name, text: spot.name, url }).then(res => {
            if (res === "shared") setNote("Shared!");
            else if (res === "copied") setNote("Link copied");
            else if (res === "failed") setNote("Could not copy link");
          });
        };
        const next = (spot.sessions ?? []).filter(s => (!(need & ~FREE) || s.icon === BIT_ICON[need & ~FREE]) && (!(need & FREE) || s.price === 0));
        return (
          <div className={"exSheet place" + (peek ? " peek" : "")} onClick={() => setPeek(false)} role="dialog" aria-label={spot.name} style={{ "--ca": LAYER_COLOR[layer] } as React.CSSProperties}>
            <button type="button" className="shut" onClick={e => { e.stopPropagation(); setSpot(null); }} aria-label="Close">×</button>
            <h3>{spot.name}</h3>
            <p className="meta">{layer === "sport" ? "Sport venue" : layer === "toilets" ? "Public toilet" : layer === "foodbanks" ? "Food bank" : layer === "walks" || layer === "dogs" ? spot.label : "Playground"} · {miles.toFixed(1)} mi from {geo.loc.label}{spot.area ? ` · ${spot.area}` : ""}</p>
            {state && <p className={"plState" + (state.open === true ? " yes" : state.open === false ? " no" : "")}>{state.text}</p>}
            {layer === "sport" && <ul className="plList">{next.slice(0, 3).map(s => <li key={s.title + s.start}><b>{when(s.start)}</b><span>{s.title}</span><em>{s.price ? `£${s.price.toFixed(2)}` : "Free"}</em></li>)}</ul>}
            {layer === "sport" && next.length > 3 && <p className="meta">+{next.length - 3} more in the next few days</p>}
            {layer !== "sport" && facts(spot) && <p className="plTags">{facts(spot).split(" · ").map(f => <span key={f}>{f}</span>)}</p>}
            {spot.price && <p className="meta">Price: {spot.price}</p>}
            {spot.note && <p className="meta">{spot.note}</p>}
            {layer === "foodbanks" && <p className="meta">You may need a referral voucher. Check opening times and how to get help before you go.</p>}
            <div className="acts">
              <a className="save wide" href={`https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}`} target="_blank" rel="noopener noreferrer">Directions</a>
              {spot.url && <a className="web" href={spot.url} target="_blank" rel="noopener noreferrer nofollow">{layer === "foodbanks" ? "How to get help" : "Book or info"}</a>}
              <button type="button" className="web" onClick={share}>Share</button>
            </div>
            <p className="plSrc">{layer === "sport" ? "OpenActive open data · CC BY 4.0" : layer === "toilets" ? `Toilet Map${spot.year ? ` · last updated ${spot.year}` : ""}` : layer === "foodbanks" ? "Give Food open data · CC BY 4.0" : "OpenStreetMap"}</p>
          </div>
        );
      })()}
      {!layer && pick && (() => {
        const kind = kindOf(pick), [cb, ci, ca] = colorFor(kind, pick.category);
        const real = !!pick.imageUrl && !imgBad;
        const site = pick.website ?? (pick.sourceUrl && !/openstreetmap\.org/.test(pick.sourceUrl) ? pick.sourceUrl : null);
        const pureFree = effectiveType(pick) === "free";
        const priceLine = pureFree ? "£0 · Pure free" : (isFreeWithSpend(pick) ? `Free with spend${pick.valueLabel ? ` (${pick.valueLabel})` : ""}` : (pick.valueLabel || "Deal"));
        const hrs = itemOpenState(pick.hours, now);
        const sharePick = () => {
          const url = site ?? `${window.location.origin}/radar?q=${encodeURIComponent(pick.placeName || pick.title)}`;
          const text = `${pick.title} — ${pick.placeName} (${priceLine})`;
          void shareLink({ title: pick.title, text, url }).then(res => {
            if (res === "cancelled") return;
            setShareMsg(res === "shared" ? "Shared!" : res === "copied" ? "Link copied" : "Copy failed");
            setTimeout(() => setShareMsg(""), 2500);
          });
        };
        return (
        <div className={"exSheet item" + (peek ? " peek" : "")} onClick={() => setPeek(false)} role="dialog" aria-label={pick.title} style={{ "--cb": cb, "--ci": ci, "--ca": ca } as React.CSSProperties}>
          <button type="button" className="shut" onClick={e => { e.stopPropagation(); setPick(null); }} aria-label="Close">×</button>
          {real ? <img src={pick.imageUrl!} alt="" referrerPolicy="no-referrer" loading="lazy" onError={() => setImgBad(true)} />
            : <span className="exArt pinArt" style={{ "--c": pureFree ? "#0B7A56" : ca } as React.CSSProperties} aria-hidden="true" dangerouslySetInnerHTML={{ __html: pinSvg(pinFor(kind, pick)) }} />}
          <div className="exBody">
            <div className="exBadges">
              <span className={"exKind" + (pureFree ? " pureFree" : "")}>{pureFree ? "Pure free · £0" : kind}</span>
              <span className="exSrcTag">{sourceLabelOf(pick.source)}</span>
              {(pick.sponsored || pick.affiliate) && <span className="exPaidTag">{pick.sponsored ? "Paid" : "Ad"}</span>}
              {isFamilyItem(pick) && <span className="exFamTag">Family</span>}
            </div>
            <h3>{pick.title}</h3>
            <div className="where">{pick.placeName}, {milesBetween(geo.loc, pick).toFixed(1)} mi from {geo.loc.label}{hrs ? ` · ${hrs.open ? "Open now" : "Closed"}` : ""}</div>
            <div className="timeLeft"><b>{priceLine}</b> · {leftOf(pick, now)}</div>
            <div className="acts">
              <a className="save wide" href={mapsLink(pick)} target="_blank" rel="noopener noreferrer">Directions</a>
              {site
                ? <a className="web" href={site} target="_blank" rel="noopener noreferrer nofollow">Website</a>
                : <a className="web" href={`https://www.google.com/search?q=${encodeURIComponent(`${pick.placeName ?? pick.title} ${pick.postcode ?? ""}`.trim())}`} target="_blank" rel="noopener noreferrer nofollow">Search online</a>}
              <button type="button" className={"save" + (saved.ids.includes(pick.id) ? " on" : "")} onClick={() => saved.toggle(pick.id)}>{saved.ids.includes(pick.id) ? "Saved" : "Save"}</button>
              <button type="button" className="web" onClick={e => { e.stopPropagation(); sharePick(); }}>{shareMsg || "Share"}</button>
            </div>
            {hereToo.length > 0 && <div className="hereToo"><b>Also here</b>{hereToo.map(i => <button key={i.id} type="button" onClick={e => { e.stopPropagation(); setPick(i); }}>{i.title}</button>)}</div>}
            {real && <div className="pnote">Photo of this place</div>}
            {real && pick.imagePage && (pick.imageCredit && pick.imageLicence
              ? <div className="trust">Photo: <a href={pick.imagePage} target="_blank" rel="noopener noreferrer">{pick.imageCredit}</a>, {licenceLink(pick.imageLicence) ? <a href={licenceLink(pick.imageLicence)!} target="_blank" rel="noopener noreferrer">{pick.imageLicence}</a> : pick.imageLicence}, via Wikimedia Commons</div>
              : pick.imageCredit
              ? <div className="trust">Photo: <a href={pick.imagePage} target="_blank" rel="noopener noreferrer">{pick.imageCredit}</a>, <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 2.0</a>, via Geograph</div>
              : <div className="trust"><a href={pick.imagePage} target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></div>)}
          </div>
        </div>
        );
      })()}
    </div>
    {layer === "foodbanks" && <FridayJoin area="uk" />}
    </>
  );
}
