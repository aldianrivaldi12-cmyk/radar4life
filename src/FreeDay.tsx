import { Scene } from "./Scene";
// "Your £0 day": a few free things close by, printed as a shop receipt that people can share.
// Only things that cost nothing go on the receipt. Offers that need a purchase stay on the Kids page.
import { useEffect, useState } from "react";
import { LocateFixed, Navigation, RefreshCw, Share2 } from "lucide-react";
import { fetchItems, navigate, trackOut, type useLocation } from "./lib";
import { milesBetween, openState, playgroundsAt, toiletIndex, toiletsIn, FREE, TILE } from "./mapLayers";
import { CITIES } from "./cities";
import { FridayJoin } from "./FridayJoin";
import "./freeday.css";

type Geo = ReturnType<typeof useLocation>;
type Stop = { name: string; lat: number; lng: number; miles: number };
type Line = { key: string; label: string; options: Stop[] };
const MAX_MILES = 4;
const away = (m: number) => (m < 0.1 ? "right here" : `${m.toFixed(1)} mi away`);

async function load(lat: number, lng: number): Promise<Line[]> {
  const here = { lat, lng };
  const near = (rows: { name: string; lat: number; lng: number }[]): Stop[] => {
    const seen = new Set<string>();
    return rows.map(r => ({ name: r.name, lat: r.lat, lng: r.lng, miles: milesBetween(here, r) }))
      .filter(r => r.miles <= MAX_MILES).sort((a, b) => a.miles - b.miles)
      .filter(r => { const k = r.name === "Playground" ? `${r.lat},${r.lng}` : r.name.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
      .slice(0, 3);
  };
  const [items, play, loos] = await Promise.all([
    fetchItems({ lat: String(lat), lng: String(lng), radius: "5" }).catch(() => []),
    playgroundsAt(lat, lng).then(r => r.spots).catch(() => []),
    toiletIndex().then(t => toiletsIn({ south: lat - TILE / 4, north: lat + TILE / 4, west: lng - TILE / 4, east: lng + TILE / 4 }, t)).catch(() => []),
  ]);
  const osm = (re: RegExp) => items.filter(i => i.source === "osm" && re.test(i.title)).map(i => ({ name: i.placeName, lat: i.lat, lng: i.lng }));
  return [
    { key: "play", label: "Play outside", options: near(play) },
    { key: "see", label: "See something", options: near(osm(/: free entry$/)) },
    { key: "read", label: "Read and rest", options: near(osm(/: free to use$/)) },
    { key: "book", label: "Take a book home", options: near(items.filter(i => /book ?(swap|exchange|share)|phone box library|little (free )?library/i.test(i.title)).map(i => ({ name: i.placeName, lat: i.lat, lng: i.lng }))) },
    { key: "loo", label: "Free toilet", options: near(loos.filter(t => t.flags & FREE && openState(t.hours).open !== false)) },
  ].filter(l => l.options.length);
}

// The receipt as a picture, so it can be sent on WhatsApp.
function picture(rows: [string, Stop][], place: string, date: string): Promise<Blob | null> {
  const W = 1080, H = 590 + rows.length * 150, c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  if (!g) return Promise.resolve(null);
  const mono = "ui-monospace, Menlo, Consolas, monospace";
  g.fillStyle = "#0b1a2e"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#fffdf7"; g.fillRect(60, 60, W - 120, H - 120);
  const text = (s: string, x: number, y: number, size: number, align: CanvasTextAlign = "left", colour = "#111827", bold = true) => {
    g.font = `${bold ? "700" : "400"} ${size}px ${mono}`; g.textAlign = align; g.fillStyle = colour; g.fillText(s, x, y);
  };
  const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
  const rule = (y: number) => { g.setLineDash([12, 10]); g.strokeStyle = "#9ca3af"; g.lineWidth = 3; g.beginPath(); g.moveTo(110, y); g.lineTo(W - 110, y); g.stroke(); };
  text("RADAR4LIFE", W / 2, 165, 58, "center");
  text(cut(`YOUR £0 DAY · ${place.toUpperCase()}`, 36), W / 2, 225, 34, "center");
  text(date, W / 2, 270, 28, "center", "#6b7280", false);
  rule(310);
  rows.forEach(([label, s], i) => {
    const y = 380 + i * 150;
    text(label.toUpperCase(), 110, y, 36); text("£0.00", W - 110, y, 36, "right");
    text(cut(s.name, 40), 110, y + 48, 32, "left", "#374151", false);
    text(away(s.miles), 110, y + 90, 26, "left", "#6b7280", false);
  });
  const end = 360 + rows.length * 150;
  rule(end);
  text("TO PAY", 110, end + 80, 56); text("£0.00", W - 110, end + 80, 56, "right", "#08724f");
  text("radar4life.com/free-day", W / 2, end + 145, 30, "center", "#374151");
  return new Promise(done => c.toBlob(done, "image/png"));
}

export function FreeDayPage({ geo }: { geo: Geo }) {
  const { lat, lng, label } = geo.loc;
  const [lines, setLines] = useState<Line[] | null>(null);
  const [turn, setTurn] = useState(0);
  const [note, setNote] = useState("");
  useEffect(() => { document.title = "Your £0 day: free things near you | Radar4Life"; }, []);
  useEffect(() => {
    let off = false;
    setLines(null); setTurn(0); setNote("");
    void load(lat, lng).then(l => { if (!off) setLines(l); }).catch(() => { if (!off) setLines([]); });
    return () => { off = true; };
  }, [lat, lng]);

  const named = (s: Stop) => (s.name === "Playground" ? { ...s, name: "Local playground" } : s);
  const rows: [string, Stop][] = (lines ?? []).map(l => [l.label, named(l.options[turn % l.options.length])]);
  const place = label === "your location" ? "near you" : label;
  const date = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const point = (s: Stop) => `${s.lat},${s.lng}`;
  // The toilet is for when you need it, so it is not a stop on the route.
  const route = (lines ?? []).filter(l => l.key !== "loo").map(l => l.options[turn % l.options.length]);
  const routeUrl = route.length ? `https://www.google.com/maps/dir/?api=1&destination=${point(route[route.length - 1])}${route.length > 1 ? `&waypoints=${route.slice(0, -1).map(point).join("%7C")}` : ""}` : "";

  const share = async () => {
    trackOut("free-day-share");
    const png = await picture(rows, place, date);
    const words = "Our £0 day, from Radar4Life. Make yours: https://radar4life.com/free-day";
    if (!png) return;
    const file = new File([png], "radar4life-0-pound-day.png", { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: words }); return; }
    } catch { return; /* closed by the person */ }
    const a = document.createElement("a"); a.href = URL.createObjectURL(png); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    setNote("Receipt saved as a picture");
  };

  return (
    <div className="fd">
      <Scene id="freeday" title={`A whole day out ${/^near/i.test(label) ? label.toLowerCase() : place === "near you" ? place : `around ${place}`}`} big="£0" unit="for everyone" seal={rows.length ? { big: String(rows.length), post: rows.length === 1 ? "free stop" : "free stops" } : null}>
        <p>{rows.length > 1 ? <><b>{rows[0][1].name}</b>, {rows[1][1].name}{rows.length > 2 ? ` and ${rows.length - 2} more, close together` : ""}.</> : "Free things close to each other, on one receipt."}</p>
      </Scene>
      <button type="button" className="pill fdLoc" onClick={geo.shareGps}><LocateFixed size={15} aria-hidden="true" />Use my location</button>
      {lines === null && <p className="sub" role="status">Printing your receipt…</p>}
      {lines !== null && !rows.length && <p className="sub">Nothing free found within {MAX_MILES} miles yet. <a href="/map" onClick={e => { e.preventDefault(); navigate("/map"); }}>Look on the map</a></p>}
      {rows.length > 0 && (
        <>
          <section className="fdSlip" key={`${turn}-${lat}`} aria-label="Your free day receipt">
            <h3>RADAR4LIFE</h3>
            <p className="fdSub">{place} · {date}</p>
            <ul>
              {rows.map(([what, s], i) => (
                <li key={what} style={{ ["--n" as string]: i }}>
                  <span className="fdRow"><b>{what}</b><b>£0.00</b></span>
                  <a href={`https://www.google.com/maps/dir/?api=1&destination=${point(s)}`} target="_blank" rel="noopener noreferrer">{s.name}</a>
                  <small>{away(s.miles)}</small>
                </li>
              ))}
            </ul>
            <p className="fdTotal"><b>TO PAY</b><b>£0.00</b></p>
            <p className="fdFine">Check opening times before you go. Data: OpenStreetMap, Toilet Map.</p>
          </section>
          <div className="fdActs">
            <button type="button" className="fdMain" onClick={() => void share()}><Share2 size={17} aria-hidden="true" />Share my receipt</button>
            {(lines ?? []).some(l => l.options.length > 1) && <button type="button" onClick={() => { setTurn(turn + 1); setNote(""); }}><RefreshCw size={16} aria-hidden="true" />Another day</button>}
            {routeUrl && <a href={routeUrl} target="_blank" rel="noopener noreferrer" onClick={() => trackOut("free-day-route")}><Navigation size={16} aria-hidden="true" />Directions</a>}
          </div>
          {note && <p className="sub" role="status">{note}</p>}
          <FridayJoin area={CITIES.find(c => milesBetween({ lat, lng }, c) < 15)?.slug ?? "uk"} />
          <p className="fdMore">Hungry? <a href="/kids" onClick={e => { e.preventDefault(); navigate("/kids"); }}>See where children eat free or cheap today</a></p>
        </>
      )}
    </div>
  );
}
