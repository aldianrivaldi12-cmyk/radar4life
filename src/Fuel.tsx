import { useEffect, useState } from "react";
import { Fuel as FuelIcon, LocateFixed, Navigation } from "lucide-react";
import { formatAgo, useNow, type useLocation } from "./lib";

type Station = { id: string; name: string; brand: string; postcode: string; city: string; lat: number; lng: number; pence: number; updatedAt: number | null; miles: number; motorway: boolean; supermarket: boolean };
type Res = { enabled: boolean; loading?: boolean; label?: string; count?: number; average?: number | null; stations: Station[] };
type Geo = ReturnType<typeof useLocation>;

// A neutral badge, not a logo: the brand's initials on a colour that is always the same for that brand. Official logos are trademarks and would suggest the brand is a partner.
const badgeText = (b: string) => { const w = b.replace(/[^A-Za-z0-9' ]/g, " ").trim().split(/\s+/).filter(Boolean); if (!w.length) return ""; return (w.length === 1 ? (w[0].length <= 3 ? w[0] : w[0].slice(0, 2)) : w[0][0] + w[1][0]).toUpperCase(); };
function Badge({ brand, name }: { brand: string; name: string }) {
  const label = (brand || name.split(" ")[0] || "").trim();
  const t = badgeText(label);
  let h = 0; for (const c of label.toLowerCase()) h = (h * 31 + c.charCodeAt(0)) % 360;
  return <span className="fuelBadge" style={{ background: `hsl(${h} 48% 36%)` }} aria-hidden="true">{t || <FuelIcon size={20} />}</span>;
}

export function FuelPage({ geo }: { geo: Geo }) {
  const { loc, busy, error, shareGps } = geo;
  const now = useNow();
  const [fuel, setFuel] = useState<"e10" | "b7">("e10");
  const [radius, setRadius] = useState(8);
  const [res, setRes] = useState<Res | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let live = true; setRes(null); setErr("");
    fetch(`/api/fuel?lat=${loc.lat}&lng=${loc.lng}&fuel=${fuel}&radius=${radius}`)
      .then(r => r.ok ? r.json() : Promise.reject(new Error("Could not load fuel prices")))
      .then(d => { if (live) setRes(d); })
      .catch(e => { if (live) setErr(e.message); });
    return () => { live = false; };
  }, [loc.lat, loc.lng, fuel, radius]);
  const list = res?.stations ?? [];
  const cheapest = list[0]?.pence;
  return (
    <>
      <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}><FuelIcon size={22} aria-hidden="true" /> Cheapest fuel {/^near/i.test(loc.label) ? loc.label.toLowerCase() : `near ${loc.label}`}</h2>
      <p className="sub">Petrol and diesel prices reported by UK forecourts to the government's Fuel Finder scheme. Always check the price at the pump.</p>
      <div className="chips" role="group" aria-label="Fuel type">
        <button className={"pill" + (fuel === "e10" ? " on" : "")} onClick={() => setFuel("e10")}>Petrol (E10)</button>
        <button className={"pill" + (fuel === "b7" ? " on" : "")} onClick={() => setFuel("b7")}>Diesel (B7)</button>
        {[5, 8, 15].map(r => <button key={r} className={"pill" + (radius === r ? " on" : "")} onClick={() => setRadius(r)}>{r} miles</button>)}
        <button className="pill" onClick={shareGps} disabled={busy}><LocateFixed size={14} aria-hidden="true" /> Use my location</button>
      </div>
      {error && <p className="err">{error}</p>}
      {err && <p className="err">{err}</p>}
      {!res && !err && <p className="sub">Looking for forecourts…</p>}
      {res && !res.enabled && (
        <div className="panel"><b>Fuel prices are being connected</b>
          <p className="sub" style={{ margin: "4px 0 0" }}>We are waiting for access to the official UK data. Nothing is shown until it is real.</p></div>
      )}
      {res?.enabled && res.loading && <div className="panel"><b>First load in progress</b><p className="sub" style={{ margin: "4px 0 0" }}>The national price list is being downloaded. Check back in a little while.</p></div>}
      {res?.enabled && !res.loading && list.length === 0 && <div className="panel"><b>No prices within {radius} miles</b><p className="sub" style={{ margin: "4px 0 0" }}>Try a wider distance.</p></div>}
      {list.map((s, i) => (
        <div className="card" key={s.id}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
            <div style={{ display: "flex", gap: 12, minWidth: 0, alignItems: "flex-start" }}>
            <Badge brand={s.brand} name={s.name} />
            <div style={{ minWidth: 0 }}>
              <b>{s.brand && !s.name.toLowerCase().includes(s.brand.toLowerCase()) ? `${s.brand} ${s.name}` : s.name}</b>
              <div className="sub" style={{ margin: "2px 0 0" }}>
                {s.postcode}{s.city ? `, ${s.city}` : ""} · {s.miles} mi{s.motorway ? " · motorway" : ""}{s.supermarket ? " · supermarket" : ""}
              </div>
              <div className="sub" style={{ margin: "2px 0 0" }}>Price updated {s.updatedAt ? formatAgo(s.updatedAt, now) : "recently"}</div>
            </div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <b style={{ fontSize: 22 }}>{s.pence.toFixed(1)}p</b>
              <div className="sub" style={{ margin: 0 }}>{i === 0 ? "cheapest" : cheapest !== undefined ? `+${(s.pence - cheapest).toFixed(1)}p` : ""}</div>
            </div>
          </div>
          <a className="pill" style={{ display: "inline-flex", gap: 6, alignItems: "center", marginTop: 10 }} target="_blank" rel="noopener noreferrer"
            href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`}><Navigation size={14} aria-hidden="true" /> Directions</a>
        </div>
      ))}
      {res?.enabled && !res.loading && list.length > 0 && res.average != null && <p className="sub" style={{ marginTop: 12 }}>Average of the {res.count} forecourts found within {radius} miles: {res.average.toFixed(1)}p per litre.</p>}
      <p className="sub" style={{ marginTop: 14, fontSize: 12.5 }}>Contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer">Open Government Licence v3.0</a>. Source: UK Government Fuel Finder. Prices are updated by forecourts and shown as they were reported; we are not paid by any fuel brand and do not rank by brand.</p>
    </>
  );
}
