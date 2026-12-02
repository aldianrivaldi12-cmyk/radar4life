import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatLeft, useLocation, useNow, useRadius, type Item } from "./lib";
import { useOffers } from "./Pages";
import { COLORS } from "./Scope";

// Nearby offers share one numbered bubble; tapping a bubble zooms in on its offers. Single offers are dots with a small card.
function popupFor(i: Item, now: number) {
  const d = document.createElement("div");
  const b = document.createElement("b"); b.textContent = i.title;
  const s = document.createElement("div"); s.textContent = `${i.placeName} · ${formatLeft(i.endAt, now)}`;
  d.append(b, s);
  if (!i.online && i.website) {
    const a = document.createElement("a");
    a.href = i.website; a.target = "_blank"; a.rel = "noopener noreferrer nofollow"; a.textContent = "Visit website";
    a.style.display = "block"; a.style.marginTop = "6px";
    d.append(a);
  }
  return d;
}

export function MapPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const el = useRef<HTMLDivElement>(null);
  const now = useNow();
  const [radius] = useRadius();
  const { items } = useOffers({ lat: String(geo.loc.lat), lng: String(geo.loc.lng), radius: String(radius) }, `${geo.loc.lat},${geo.loc.lng},${radius}`);
  useEffect(() => {
    if (!el.current) return;
    const list = (items ?? []).filter(i => !i.online);
    const map = L.map(el.current, { zoomControl: true });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap contributors", maxZoom: 19 }).addTo(map);
    const you: [number, number] = [geo.loc.lat, geo.loc.lng];
    L.circleMarker(you, { radius: 8, color: "#ffffff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }).addTo(map).bindPopup("You");
    // Show the offers and you, not a fixed zoom with empty sea around them.
    const bounds = L.latLngBounds([you, ...list.map(i => [i.lat, i.lng] as [number, number])]);
    if (list.length) map.fitBounds(bounds, { padding: [34, 34], maxZoom: 15, animate: false });
    else map.setView(you, 13, { animate: false });

    const layer = L.layerGroup().addTo(map);
    const draw = () => {
      layer.clearLayers();
      const CELL = 46, cells = new Map<string, Item[]>();
      for (const i of list) {
        const p = map.latLngToContainerPoint([i.lat, i.lng]);
        const k = `${Math.floor(p.x / CELL)}:${Math.floor(p.y / CELL)}`;
        const c = cells.get(k); if (c) c.push(i); else cells.set(k, [i]);
      }
      cells.forEach(group => {
        const first = group[0], col = COLORS[first.type] ?? "#1fc98b";
        if (group.length === 1) {
          L.circleMarker([first.lat, first.lng], { radius: 9, color: "#ffffff", weight: 3, fillColor: col, fillOpacity: 1 }).addTo(layer).bindPopup(popupFor(first, now));
          return;
        }
        const lat = group.reduce((t, x) => t + x.lat, 0) / group.length, lng = group.reduce((t, x) => t + x.lng, 0) / group.length;
        L.marker([lat, lng], {
          icon: L.divIcon({ className: "", html: `<span class="mapClu" style="--c:${col}">${group.length}</span>`, iconSize: [34, 34], iconAnchor: [17, 17] }),
          title: `${group.length} offers here`,
        }).on("click", () => map.fitBounds(L.latLngBounds(group.map(g => [g.lat, g.lng] as [number, number])), { padding: [50, 50], maxZoom: 17 })).addTo(layer);
      });
    };
    draw();
    map.on("zoomend", draw);
    return () => { map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, geo.loc.lat, geo.loc.lng]);
  return (<><h2>Map</h2><div ref={el} className="map" /></>);
}
