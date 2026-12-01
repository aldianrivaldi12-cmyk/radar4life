import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatLeft, useLocation, useNow, useRadius } from "./lib";
import { useOffers } from "./Pages";

export function MapPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const el = useRef<HTMLDivElement>(null);
  const now = useNow();
  const [radius] = useRadius();
  const { items } = useOffers({ lat: String(geo.loc.lat), lng: String(geo.loc.lng), radius: String(radius) }, `${geo.loc.lat},${geo.loc.lng},${radius}`);
  useEffect(() => {
    if (!el.current) return;
    const map = L.map(el.current).setView([geo.loc.lat, geo.loc.lng], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap contributors", maxZoom: 19 }).addTo(map);
    L.circleMarker([geo.loc.lat, geo.loc.lng], { radius: 8, color: "#ffffff", weight: 3, fillColor: "#0f1b2d", fillOpacity: 1 }).addTo(map).bindPopup("You");
    for (const i of items ?? []) {
      const col = ({ free: "#1fc98b", deals: "#4c9bff", clearance: "#ff9a3d", events: "#a67bff" } as Record<string, string>)[i.type] ?? "#1fc98b";
      const m = L.circleMarker([i.lat, i.lng], { radius: 10, color: "#ffffff", weight: 3, fillColor: col, fillOpacity: 1 }).addTo(map);
      const d = document.createElement("div");
      const b = document.createElement("b"); b.textContent = i.title;
      const s = document.createElement("div"); s.textContent = `${i.placeName} · ${formatLeft(i.endAt, now)}`;
      d.append(b, s); m.bindPopup(d);
    }
    return () => { map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, geo.loc.lat, geo.loc.lng]);
  return (<><h2>Map</h2><div ref={el} className="map" /></>);
}

