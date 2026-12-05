import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Bell, Compass, Globe, HandHeart, LocateFixed, Map as MapIcon, Radar, ShieldCheck, Store } from "lucide-react";
import { useOffers } from "./Pages";
import { charSvg } from "./chars";
import { RIGHTS } from "./rights";
import { type Item, type useLocation, formatLeft, formatStart, navigate, useNow } from "./lib";

const COLORS: Record<string, string> = { free: "#1fc98b", coupons: "#ffd467", deals: "#4c9bff", clearance: "#ff8a3d", events: "#c08cff" };
type Geo = ReturnType<typeof useLocation>;

// Book swap boxes and phone-box libraries are real, but they would crowd out time-limited offers on the front page.
const SHELF = /book (swap|exchange|share)|little (free )?library|telephone box|phone box|book box/i;
const BLIPS: [string, string, string][] = [
  ["free", "8%", "26px"], ["coupons", "72%", "16px"], ["deals", "85%", "104px"], ["events", "6%", "112px"], ["clearance", "42%", "58px"],
];

function useCountUp(n: number) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setV(n); from.current = n; return; }
    const a = from.current, t0 = performance.now(), dur = 900;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      setV(Math.round(a + (n - a) * e));
      if (p < 1) raf = requestAnimationFrame(tick); else from.current = n;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [n]);
  return v;
}

function pickToday(items: Item[], now: number): Item[] {
  const seen = new Set<string>();
  const ok = items.filter(i => !i.online && i.endAt > now + 600 && !SHELF.test(`${i.title} ${i.placeName}`) && !seen.has(i.title + i.placeName) && !!seen.add(i.title + i.placeName));
  const soon = ok.filter(i => i.endAt < now + 86400 * 1.5).sort((a, b) => a.endAt - b.endAt);
  const rest = ok.filter(i => i.endAt >= now + 86400 * 1.5).sort((a, b) => (a.distanceMiles ?? 99) - (b.distanceMiles ?? 99));
  return [...soon, ...rest].slice(0, 4);
}

export function HomePage({ geo }: { geo: Geo }) {
  const { loc, busy, error, shareGps, lookupPostcode } = geo;
  const now = useNow();
  const [pc, setPc] = useState("");
  const [pending, setPending] = useState(false);
  const { items } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: "10" }, `home,${loc.lat},${loc.lng}`);
  const real = useMemo(() => (items ?? []).filter(i => !i.online && !SHELF.test(`${i.title} ${i.placeName}`)), [items]);
  const today = useMemo(() => pickToday(items ?? [], now), [items, now]);
  const n = useCountUp(real.length);
  const locKey = `${loc.lat},${loc.lng}`;
  const first = useRef(locKey);
  useEffect(() => { if (pending && locKey !== first.current) { setPending(false); navigate("/radar"); } }, [locKey, pending]);
  useEffect(() => { if (error) setPending(false); }, [error]);
  const scan = (e: React.FormEvent) => {
    e.preventDefault();
    const v = pc.trim(); if (!v) { navigate("/radar"); return; }
    if (loc.label === v.toUpperCase()) { navigate("/radar"); return; }
    first.current = locKey; setPending(true); lookupPostcode(v);
  };
  const gps = () => { first.current = locKey; setPending(true); shareGps(); };
  const rights = RIGHTS.reduce((s, g) => s + g.items.length, 0);

  return (
    <div className="home">
      <section className="hHero" aria-labelledby="hTitle">
        <div className="hSweep" aria-hidden="true" />
        <div className="hRings" aria-hidden="true"><i /><i /><i /></div>
        {BLIPS.map(([t, x, y], k) => (
          <span key={t} className="hBlip" aria-hidden="true" style={{ left: x, top: y, color: COLORS[t], ["--d" as string]: `${k * 0.7}s` }} dangerouslySetInnerHTML={{ __html: charSvg(t, 38) }} />
        ))}
        <div className="hCopy">
          <p className="hPulse"><b /> {items === null ? "Scanning near you" : n > 0 ? <><em>{n}</em> live offers within 10 miles of {loc.label}</> : `Scanning around ${loc.label}`}</p>
          <h2 id="hTitle">Free and cheap, <span>near you.</span> <span>Today.</span></h2>
          <p className="hLead">A live UK radar for free things, coupons, deals, clearance and events. No account. No cookies.</p>
          <form className="hForm" onSubmit={scan}>
            <input aria-label="Your postcode" autoComplete="postal-code" placeholder="Your postcode" value={pc} onChange={e => setPc(e.target.value)} />
            <button type="submit" className="hGo" disabled={busy}>Scan <ArrowRight size={18} aria-hidden="true" /></button>
          </form>
          <div className="hRow">
            <button type="button" className="hGps" onClick={gps} disabled={busy}><LocateFixed size={16} aria-hidden="true" /> Use my location</button>
            <button type="button" className="hSkip" onClick={() => navigate("/radar")}>Open the radar</button>
          </div>
          {error && <p className="hErr" role="alert">{error}</p>}
        </div>
      </section>

      <section className="hSec" aria-labelledby="hToday">
        <div className="hHead"><h3 id="hToday">Today near {loc.label}</h3><button type="button" className="hMore" onClick={() => navigate("/radar")}>See all <ArrowRight size={15} aria-hidden="true" /></button></div>
        {items === null && <div className="hSkel" aria-hidden="true"><i /><i /><i /></div>}
        {items !== null && today.length === 0 && <p className="hEmpty">Nothing time-limited live near {loc.label} right now. The radar can look wider, and the Online tab has freebies and coupons for everyone.</p>}
        <div className="hList">
          {today.map((i, k) => (
            <button type="button" key={i.id} className="hCard" style={{ ["--c" as string]: COLORS[i.type] ?? "#1fc98b", ["--i" as string]: k }} onClick={() => navigate("/radar")}>
              <span className="hIco" style={{ color: COLORS[i.type] ?? "#1fc98b" }} dangerouslySetInnerHTML={{ __html: charSvg(i.type, 34) }} />
              <span className="hTxt">
                <b>{i.title}</b>
                <small>{i.placeName}{i.distanceMiles != null ? ` · ${i.distanceMiles.toFixed(1)} mi` : ""}</small>
                <em>{i.valueLabel ? `${i.valueLabel} · ` : ""}{i.startAt > now ? formatStart(i.startAt) : formatLeft(i.endAt, now)}</em>
              </span>
            </button>
          ))}
        </div>
      </section>

      <section className="hSec" aria-labelledby="hDoors">
        <h3 id="hDoors">Three ways in</h3>
        <div className="hDoors">
          <button type="button" className="hDoor hd1" onClick={() => navigate("/radar")}><Radar size={26} aria-hidden="true" /><b>The radar</b><span>Everything live near you, on a map or a list.</span></button>
          <button type="button" className="hDoor hd2" onClick={() => navigate("/online")}><Globe size={26} aria-hidden="true" /><b>Online</b><span>Freebies and coupons checked by hand, with the date we checked.</span></button>
          <button type="button" className="hDoor hd3" onClick={() => navigate("/free-help")}><HandHeart size={26} aria-hidden="true" /><b>Free help</b><span>{rights} official UK schemes you may be owed, linked to the source.</span></button>
        </div>
        <div className="hMini">
          <button type="button" onClick={() => navigate("/map")}><MapIcon size={16} aria-hidden="true" /> Map</button>
          <button type="button" onClick={() => navigate("/explore")}><Compass size={16} aria-hidden="true" /> Explore</button>
          <button type="button" onClick={() => navigate("/alerts")}><Bell size={16} aria-hidden="true" /> Alerts</button>
        </div>
      </section>

      <section className="hSec" aria-labelledby="hHow">
        <h3 id="hHow">How it works</h3>
        <ol className="hSteps">
          <li><b>Tell it where</b><span>Type a postcode or share your location. It stays on your phone.</span></li>
          <li><b>See what is live</b><span>Each offer shows its source and when it was last checked.</span></li>
          <li><b>Save it or get a nudge</b><span>Save offers, or turn on alerts for new ones near you.</span></li>
        </ol>
      </section>

      <section className="hSec hTrust" aria-labelledby="hTrust">
        <ShieldCheck size={28} aria-hidden="true" />
        <div>
          <h3 id="hTrust">Straight about how it works</h3>
          <ul>
            <li>Sponsored and affiliate links are always labelled.</li>
            <li>Every offer shows where it came from and when it was last checked.</li>
            <li>Not valid? One tap reports it, and three reports hide it.</li>
            <li>Session data comes from open UK sources, credited in the footer.</li>
          </ul>
        </div>
      </section>

      <section className="hBiz">
        <Store size={26} aria-hidden="true" />
        <div><b>Run a shop, café or club?</b><span>Put your offer on the radar for people walking past.</span></div>
        <button type="button" onClick={() => navigate("/venues")}>For venues <ArrowRight size={16} aria-hidden="true" /></button>
      </section>
    </div>
  );
}
