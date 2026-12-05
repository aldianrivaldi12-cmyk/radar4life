import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Bell, Clock, Compass, Globe, HandHeart, LocateFixed, Map as MapIcon, ShieldCheck, Store, Tag } from "lucide-react";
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
  return [...soon, ...rest].slice(0, 6);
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
          </div>
          <div className="hChips" aria-label="Jump to a kind of offer">
            {([["free", "Free"], ["coupons", "Coupons"], ["deals", "Deals"], ["events", "Events"]] as const).map(([t, l]) => (
              <button type="button" key={t} style={{ ["--c" as string]: COLORS[t] }} onClick={() => navigate(`/radar?type=${t}`)}><span dangerouslySetInnerHTML={{ __html: charSvg(t, 20) }} />{l}</button>
            ))}
            <button type="button" style={{ ["--c" as string]: "#8fb4ff" }} onClick={() => navigate("/online")}><Globe size={18} aria-hidden="true" />Online</button>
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
              <span className="hIco" style={{ color: COLORS[i.type] ?? "#1fc98b" }} dangerouslySetInnerHTML={{ __html: charSvg(i.type, 40) }} />
              {i.valueLabel && <span className="hVal">{i.valueLabel}</span>}
              <b>{i.title}</b>
              <small>{i.placeName}{i.distanceMiles != null ? ` · ${i.distanceMiles.toFixed(1)} mi` : ""}</small>
              <em>{i.startAt > now ? formatStart(i.startAt) : formatLeft(i.endAt, now)}</em>
            </button>
          ))}
        </div>
      </section>

      <section className="hSec" aria-labelledby="hDoors">
        <h3 id="hDoors">More ways to save</h3>
        <div className="hDoors">
          <button type="button" className="hDoor hd2" onClick={() => navigate("/online")}><Globe size={24} aria-hidden="true" /><b>Online</b><span>Freebies and coupons, checked by hand.</span></button>
          <button type="button" className="hDoor hd3" onClick={() => navigate("/free-help")}><HandHeart size={24} aria-hidden="true" /><b>Free help</b><span>{rights} UK schemes you may be owed.</span></button>
        </div>
        <div className="hMini">
          <button type="button" onClick={() => navigate("/map")}><MapIcon size={16} aria-hidden="true" /> Map</button>
          <button type="button" onClick={() => navigate("/explore")}><Compass size={16} aria-hidden="true" /> Explore</button>
          <button type="button" onClick={() => navigate("/alerts")}><Bell size={16} aria-hidden="true" /> Alerts</button>
        </div>
      </section>

      <ul className="hProof" aria-label="Why people trust it">
        <li><ShieldCheck size={18} aria-hidden="true" />No account, no cookies</li>
        <li><Clock size={18} aria-hidden="true" />Every offer shows when it was checked</li>
        <li><Tag size={18} aria-hidden="true" />Sponsored always labelled</li>
      </ul>

      <section className="hBiz">
        <Store size={26} aria-hidden="true" />
        <div><b>Run a shop, café or club?</b><span>Put your offer on the radar for people walking past.</span></div>
        <button type="button" onClick={() => navigate("/venues")}>For venues <ArrowRight size={16} aria-hidden="true" /></button>
      </section>
    </div>
  );
}
