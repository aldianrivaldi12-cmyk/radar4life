import { Say } from "./Say";
import { useEffect, useRef, useState } from "react";
import { LocateFixed, X } from "lucide-react";
import { CITIES } from "./cities";
import { useLocation, useRadius } from "./lib";

type Geo = ReturnType<typeof useLocation>;
const RADII = [2, 5, 10, 25];

// "Where should the radar look?": the place picker from the Muse V8 design. Postcode lookup is real (postcodes only), the
// cities are the ones that already have a page, and "Use my location once" asks the phone once and stores nothing on a server.
export function LocationSheet({ geo, onClose }: { geo: Geo; onClose: () => void }) {
  const [radius, setRadius] = useRadius();
  const [pc, setPc] = useState("");
  const [pending, setPending] = useState(false);
  const start = useRef(`${geo.loc.lat},${geo.loc.lng}`);
  const now = `${geo.loc.lat},${geo.loc.lng}`;
  useEffect(() => { if (pending && now !== start.current) { setPending(false); onClose(); } }, [now, pending, onClose]);
  useEffect(() => { if (geo.error) setPending(false); }, [geo.error]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", key);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [onClose]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = pc.trim();
    if (!v || geo.loc.label === v.toUpperCase()) { onClose(); return; }
    start.current = now; setPending(true); void geo.lookupPostcode(v);
  };
  const gps = () => { start.current = now; setPending(true); geo.shareGps(); };

  return (
    <div className="locSheet" role="dialog" aria-modal="true" aria-label="Where should the radar look?">
      <div className="locSheetIn">
        <button type="button" className="locX" onClick={onClose} aria-label="Close"><X size={18} aria-hidden="true" /></button>
        <section className="locHero">
          <span className="muKick">Location · yours to change</span>
          <h2><Say>Where should the radar look?</Say></h2>
          <p>Now showing <b>{geo.loc.label} · within {radius} mi</b>. Distances always say where they are measured from.</p>
        </section>
        <form onSubmit={submit}>
          <label className="muKick dark" htmlFor="locPc">Postcode</label>
          <input id="locPc" className="locInput" autoComplete="postal-code" placeholder="e.g. BN1 1AA" value={pc} onChange={e => setPc(e.target.value)} />
          {geo.error && <p className="hErr" role="alert">{geo.error}</p>}
          <span className="muKick dark">Radius</span>
          <div className="locChips" role="radiogroup" aria-label="Radius in miles">
            {RADII.map(r => <button key={r} type="button" role="radio" aria-checked={radius === r} className={radius === r ? "on" : ""} onClick={() => setRadius(r)}>{r} mi</button>)}
          </div>
          <button type="submit" className="locBig" disabled={geo.busy}>Show offers here</button>
          <button type="button" className="locBig alt" onClick={gps} disabled={geo.busy}><LocateFixed size={18} aria-hidden="true" /> Use my location once</button>
        </form>
        <span className="muKick dark">Popular cities</span>
        <div className="locChips cities">
          {CITIES.map(c => <button key={c.slug} type="button" onClick={() => { geo.setPlace(c.lat, c.lng, c.name); onClose(); }}>{c.name}</button>)}
        </div>
      </div>
    </div>
  );
}
