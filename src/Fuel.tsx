import { useEffect, useState } from "react";
import { Fuel as FuelIcon, LocateFixed, Navigation } from "lucide-react";
import { formatAgo, useNow, type useLocation } from "./lib";
import { RollNum } from "./live";
import { Scene } from "./Scene";

export type Station = { id: string; name: string; brand: string; postcode: string; city: string; lat: number; lng: number; pence: number; updatedAt: number | null; miles: number; motorway: boolean; supermarket: boolean };
type Res = { enabled: boolean; loading?: boolean; label?: string; count?: number; average?: number | null; stations: Station[] };
type Geo = ReturnType<typeof useLocation>;

// Not the logo (logos are trademarks): the brand's initials in the colours people know it by.
const BRANDS: [RegExp, string, string, string, string?][] = [ // match, initials, background, text, ring
  [/^esso/, "ES", "#fff", "#ee1c2e", "#003a8c"], [/^bp/, "BP", "#009639", "#ffd903"], [/^shell/, "SH", "#ffcd00", "#da291c"], [/^jet\b/, "JET", "#f7c801", "#244c8f"],
  [/^texaco/, "TX", "#111", "#fff", "#e21737"], [/^valero/, "VA", "#006c87", "#ffb900"], [/^gulf/, "GU", "#f36f21", "#002d72"], [/^tesco/, "TE", "#00539f", "#fff", "#ee1c2e"],
  [/^sainsbury/, "SB", "#f06c00", "#fff"], [/^morrisons/, "MO", "#00563f", "#ffd100"], [/^asda/, "AS", "#68a51c", "#fff"], [/co-?op/, "CO", "#00a0d6", "#fff"], [/^circle k/, "CK", "#da291c", "#fff"],
];
const badgeText = (b: string) => { const w = b.replace(/[^A-Za-z0-9' ]/g, " ").trim().split(/\s+/).filter(Boolean); if (!w.length) return ""; return (w.length === 1 ? (w[0].length <= 3 ? w[0] : w[0].slice(0, 2)) : w[0][0] + w[1][0]).toUpperCase(); };
export function brandLook(brand: string, name: string): { text: string; style: { background: string; color: string; borderColor: string } } {
  const label = (brand || name.split(" ")[0] || "").trim(), low = label.toLowerCase();
  const hit = BRANDS.find(b => b[0].test(low));
  if (hit) return { text: hit[1], style: { background: hit[2], color: hit[3], borderColor: hit[4] ?? hit[2] } };
  let h = 0; for (const c of low) h = (h * 31 + c.charCodeAt(0)) % 360;
  return { text: badgeText(label), style: { background: `hsl(${h} 48% 36%)`, color: "#fff", borderColor: `hsl(${h} 48% 36%)` } };
}
function Badge({ brand, name }: { brand: string; name: string }) {
  const b = brandLook(brand, name);
  return <span className="fuelBadge" style={b.style} aria-hidden="true">{b.text || <FuelIcon size={20} />}</span>;
}

// Is this price worth it? A 50 litre fill against the local average, less the fuel burnt driving there and back
// (straight-line miles plus 30% for the road, at 40 mpg). A rough guide, and the card says what it assumes.
export function tankVerdict(pence: number, average: number, milesAway: number) {
  const gain = (average - pence) / 2; // pounds on 50 litres
  const drive = (2 * milesAway * 1.3 / 40) * 4.546 * pence / 100;
  const gbp = (n: number) => `£${Math.abs(n).toFixed(2)}`;
  if (gain <= -0.5) return { tone: "over", text: `${gbp(gain)} more a tank than the local average` };
  if (gain < 0.5) return { tone: "flat", text: "About the average price round here" };
  if (gain - drive >= 0.5) return { tone: "good", text: `Saves about ${gbp(gain - drive)} a tank, drive included` };
  return { tone: "flat", text: `${gbp(gain)} cheaper a tank, but the drive eats it. Best if you're passing` };
}

// The feed writes most names in capitals; in a sentence they read better in ordinary letters.
const tidyName = (s: Station) => (s.name === s.name.toUpperCase() ? s.name.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()).replace(/\b(Mfg|Bp|Eg|Pfs)\b/g, w => w.toUpperCase()) : s.name);

// One card for the Fuel page and the map, so a station looks the same in both places.
export function FuelCard({ s, fuel, now, cheapest, average, best, n = 0 }: { s: Station; fuel: "e10" | "b7"; now: number; cheapest?: number; average?: number | null; best?: string; n?: number }) {
  const worth = average ? tankVerdict(s.pence, average, s.miles) : null;
  const name = s.brand && !s.name.toLowerCase().includes(s.brand.toLowerCase()) ? `${s.brand} ${s.name}` : s.name;
  return (
    <article className={"fuelCard" + (best ? " fcFirst" : "")} style={{ "--n": n } as React.CSSProperties}>
      <div className="fcMain">
        <div className="fcTop">
          <span className="fcTag"><FuelIcon size={13} aria-hidden="true" />{s.motorway ? "Motorway" : s.supermarket ? "Supermarket" : "Forecourt"}</span>
          {best && <span className="fcBest">{best}</span>}
          {/costco/i.test(name) && <span className="fcTag">Costco members only</span>}
        </div>
        <h3><Badge brand={s.brand} name={s.name} /> {name}</h3>
        <div className="fcWhere">{s.postcode}{s.city ? `, ${s.city}` : ""} · {s.miles} mi · updated {s.updatedAt ? formatAgo(s.updatedAt, now) : "recently"}</div>
      </div>
      <div className="fcLed" aria-label={`${s.pence.toFixed(1)} pence per litre`}>
        <small>{fuel === "e10" ? "E10 petrol" : "B7 diesel"}</small>
        <b><RollNum value={s.pence} /></b>
        <small>{best || cheapest === undefined ? "pence / litre" : `+${(s.pence - cheapest).toFixed(1)}p`}</small>
      </div>
      {worth && <p className={"fcWorth " + worth.tone}><b>{worth.text}</b><small>50 L tank, local average {average!.toFixed(1)}p, 40 mpg</small></p>}
      <a className="fcGo" target="_blank" rel="noopener noreferrer" href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`}><Navigation size={15} aria-hidden="true" /> Directions</a>
    </article>
  );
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
  // The price in the header is one that everybody can use: Costco pumps are for members.
  const hero = list.find(s => !/costco/i.test(`${s.brand} ${s.name}`)), gain = hero && res?.average ? (res.average - hero.pence) / 2 : 0;
  return (
    <>
      <Scene id="fuel" title={`Cheapest ${fuel === "e10" ? "petrol" : "diesel"} ${/^near/i.test(loc.label) ? loc.label.toLowerCase() : loc.label === "your location" ? "near you" : `near ${loc.label}`}`} big={hero ? `${hero.pence.toFixed(1)}p` : null} unit="a litre"
        seal={hero ? (gain >= 0.5 ? { big: `£${gain.toFixed(2)}`, post: "less a tank" } : { big: hero.miles.toFixed(1), post: hero.miles === 1 ? "mile away" : "miles away" }) : null}
        go={hero ? { to: `https://www.google.com/maps/dir/?api=1&destination=${hero.lat},${hero.lng}`, label: "Take me there" } : null}>
        {hero ? <p><b>{tidyName(hero)}</b>, {hero.miles} miles</p> : <p>Official pump prices, close to you.</p>}
      </Scene>
      <p className="scnFine">Official UK Fuel Finder prices. Check at the pump.{hero && gain >= 0.5 ? ` “Less a tank” is 50 litres against the average of ${res!.average!.toFixed(1)}p here, before the drive.` : ""}</p>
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
      <div className="cardGrid">
      {list.map((s, i) => <FuelCard key={s.id} s={s} fuel={fuel} now={now} cheapest={cheapest} average={res?.average} best={i === 0 ? "Cheapest nearby" : undefined} n={i} />)}
      </div>
      {res?.enabled && !res.loading && (res.count ?? 0) > list.length && <p className="sub" style={{ marginTop: 10 }}>Showing the {list.length} cheapest of {res.count} forecourts within {radius} miles.</p>}
      {res?.enabled && !res.loading && list.length > 0 && res.average != null && <p className="sub" style={{ marginTop: 12 }}>Average of the {res.count} forecourts found within {radius} miles: {res.average.toFixed(1)}p per litre.</p>}
      <p className="sub" style={{ marginTop: 14, fontSize: 12.5 }}>Contains public sector information licensed under the <a href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/" target="_blank" rel="noopener noreferrer">Open Government Licence v3.0</a>. Source: UK Government Fuel Finder. Prices are updated by forecourts and shown as they were reported; we are not paid by any fuel brand and do not rank by brand.</p>
    </>
  );
}
