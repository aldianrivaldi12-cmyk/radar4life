import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BadgeCheck, Bell, Clock, Compass, Database, EyeOff, Fuel, Globe, HandHeart, Layers, LocateFixed, Map as MapIcon, Store, X as XIcon, Check } from "lucide-react";
import { LiveLeft } from "./live";
import { daypart, forgetTaste, getTaste, groupRepeats, score, spread, tasteTotal, why } from "./smart";
import { useOffers } from "./Pages";
import { charSvg } from "./chars";
import { RIGHTS } from "./rights";
import { type Item, type useLocation, formatStart, navigate, useNow, useRadius } from "./lib";

const COLORS: Record<string, string> = { free: "#1fc98b", coupons: "#ffd467", deals: "#4c9bff", clearance: "#ff8a3d", events: "#c08cff" };
type Geo = ReturnType<typeof useLocation>;

// Book swap boxes and phone-box libraries are real, but they would crowd out time-limited offers on the front page.
const SHELF = /book (swap|exchange|share)|little (free )?library|telephone box|phone box|book box/i;
const RIBBON = ["Free", "Coupons", "Deals", "Clearance", "Events", "Fuel", "Free help"];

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
  const taste = getTaste(), lift = daypart(now).lift;
  return spread(groupRepeats(ok).map(i => [i, score(i, now, taste, lift)] as const).sort((a, b) => b[1] - a[1]).map(x => x[0])).slice(0, 6);
}

export function HomePage({ geo }: { geo: Geo }) {
  const { loc, busy, error, shareGps, lookupPostcode } = geo;
  const now = useNow();
  const [pc, setPc] = useState("");
  const [pending, setPending] = useState(false);
  const [radius] = useRadius();
  const { items } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: String(radius) }, `home,${loc.lat},${loc.lng},${radius}`);
  const local = useMemo(() => (items ?? []).filter(i => !i.online), [items]);
  const today = useMemo(() => pickToday(items ?? [], now), [items, now]);
  const n = useCountUp(local.length); // same number the Radar page shows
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
  const count = (t: string) => local.filter(i => i.type === t).length;
  // Cheapest petrol nearby, shown live on the Fuel tile. Hidden until the official data answers.
  const [fuel, setFuel] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/fuel?lat=${loc.lat}&lng=${loc.lng}&fuel=e10&radius=8`).then(r => r.ok ? r.json() : null)
      .then(d => { if (live) setFuel(d?.enabled && d.stations?.[0] ? d.stations[0].pence : null); }).catch(() => {});
    return () => { live = false; };
  }, [loc.lat, loc.lng]);
  const shown = today.slice(0, 3);
  const [stats, setStats] = useState<{ total: number; sources?: number; places?: number; lastChecked?: number | null; forecourts?: number } | null>(null);
  useEffect(() => { fetch("/api/stats").then(r => r.json()).then(setStats).catch(() => {}); }, []);
  const ago = stats?.lastChecked ? Math.max(1, Math.round((now - stats.lastChecked) / 60)) : null;
  const dp = daypart(now);
  // "For you": categories this phone opens and saves most. Stays on the device; Reset wipes it.
  const [taste, setTaste] = useState(getTaste);
  const forYou = useMemo(() => {
    if (tasteTotal(taste) < 3) return [];
    const liked = new Set(Object.entries(taste).filter(([, n]) => n >= 2).map(([c]) => c));
    const seenT = new Set(today.map(i => i.id));
    return local.filter(i => liked.has(i.category) && !seenT.has(i.id) && i.endAt > now).map(i => [i, score(i, now, taste, dp.lift)] as const).sort((a, b) => b[1] - a[1]).slice(0, 6).map(x => x[0]);
  }, [taste, local, today, now, dp.lift]);
  const soon = today.find(i => i.startAt <= now && i.endAt - now < 86400);

  return (
    <div className="home">
      <section className="hHero v3" aria-labelledby="hTitle">
        <div className="hSweep" aria-hidden="true" />
        <div className="hGridBg" aria-hidden="true" />
        <div className="hCopy">
          <p className="hPulse"><b /> {items === null ? "Scanning near you" : n > 0 ? <><em>{n}</em> live offers within {radius} miles of {loc.label}</> : `Scanning around ${loc.label}`}</p>
          <h2 id="hTitle">Free and cheap, <span>near you.</span> <span>Today.</span></h2>
          <p className="hLead">Free things, coupons, deals, clearance, events and fuel. No account, no cookies.</p>
          <form className="hForm" onSubmit={scan}>
            <input aria-label="Your postcode" autoComplete="postal-code" placeholder="Postcode" value={pc} onChange={e => setPc(e.target.value)} />
            <button type="button" className="hLocBtn" onClick={gps} disabled={busy} aria-label="Use my location"><LocateFixed size={20} aria-hidden="true" /></button>
            <button type="submit" className="hGo" disabled={busy}>Find <ArrowRight size={18} aria-hidden="true" /></button>
          </form>
          {error && <p className="hErr" role="alert">{error}</p>}
        </div>
        <div className="hStage" aria-hidden="true">
          <div className="hPhone">
            <div className="hIsland" />
            <div className="hScreen">
              <div className="hsHead"><span className="hsDot" />Live near {loc.label}</div>
              {shown.length ? shown.map((i, k) => (
                <div key={i.id} className="hsCard" style={{ ["--c" as string]: COLORS[i.type] ?? "#1fc98b", ["--k" as string]: k }}>
                  <span className="hsIco" dangerouslySetInnerHTML={{ __html: charSvg(i.type, 22) }} />
                  <span className="hsTxt"><b>{i.title}</b><small>{i.valueLabel || i.placeName}</small></span>
                </div>
              )) : [0, 1, 2].map(k => <div key={k} className="hsCard ghost" style={{ ["--k" as string]: k }}><span className="hsIco" /><span className="hsTxt"><i /><i /></span></div>)}
            </div>
          </div>
          <span className="hSticker" dangerouslySetInnerHTML={{ __html: charSvg("free", 46) }} />
          {soon && <div className="hFloat hf1"><Clock size={14} />{soon.title.length > 22 ? soon.title.slice(0, 21) + "…" : soon.title}<LiveLeft end={soon.endAt} now={now} /></div>}
          {fuel != null && <div className="hFloat hf2"><Fuel size={14} /><span>Cheapest petrol</span><b>{fuel.toFixed(1)}p</b></div>}
          <div className="hRibbon"><div className="hRibTrack">{[...RIBBON, ...RIBBON, ...RIBBON].map((t, k) => <span key={k}>{t}</span>)}</div></div>
        </div>
      </section>

      <section className="hApps" aria-label="Services">
        {([["free", "Free"], ["coupons", "Coupons"], ["deals", "Deals"], ["events", "Events"], ["clearance", "Clearance"]] as const).map(([t, l], k) => (
          <button type="button" key={t} className={"hApp" + (items !== null && count(t) === 0 ? " none" : "")} style={{ ["--c" as string]: COLORS[t], ["--k" as string]: k }} onClick={() => navigate(`/radar?type=${t}`)}>
            <span className="hAppIco" dangerouslySetInnerHTML={{ __html: charSvg(t, 30) }} />{items !== null && count(t) > 0 && <u>{count(t)}</u>}<span className="hAppL">{l}</span>
          </button>
        ))}
        <button type="button" className="hApp" style={{ ["--c" as string]: "#ffb020", ["--k" as string]: 5 }} onClick={() => navigate("/fuel")}>
          <span className="hAppIco"><Fuel size={26} aria-hidden="true" /></span>{fuel != null && <u>{Math.round(fuel)}p</u>}<span className="hAppL">Fuel</span>
        </button>
        <button type="button" className="hApp" style={{ ["--c" as string]: "#8fb4ff", ["--k" as string]: 6 }} onClick={() => navigate("/online")}>
          <span className="hAppIco"><Globe size={26} aria-hidden="true" /></span><span className="hAppL">Online</span>
        </button>
        <button type="button" className="hApp" style={{ ["--c" as string]: "#b9a3ff", ["--k" as string]: 7 }} onClick={() => navigate("/free-help")}>
          <span className="hAppIco"><HandHeart size={26} aria-hidden="true" /></span><u>{rights}</u><span className="hAppL">Free help</span>
        </button>
      </section>

      <section className="hSec" aria-labelledby="hToday">
        <div className="hHead"><h3 id="hToday">Best right now near {loc.label}</h3><button type="button" className="hMore" onClick={() => navigate("/radar")}>See all <ArrowRight size={15} aria-hidden="true" /></button></div>
        {items === null && <div className="hSkel" aria-hidden="true"><i /><i /><i /></div>}
        {items !== null && today.length === 0 && <p className="hEmpty">Nothing time-limited live near {loc.label} right now. The radar can look wider, and the Online tab has freebies and coupons for everyone.</p>}
        <div className="hList">
          {today.map((i, k) => (
            <button type="button" key={i.id} className="hCard" style={{ ["--c" as string]: COLORS[i.type] ?? "#1fc98b", ["--i" as string]: k }} onClick={() => navigate("/radar")}>
              <span className="hIco" style={{ color: COLORS[i.type] ?? "#1fc98b" }} dangerouslySetInnerHTML={{ __html: charSvg(i.type, 40) }} />
              {i.valueLabel && <span className="hVal">{i.valueLabel}</span>}
              <b>{i.title}</b>
              <small>{i.placeName}{i.distanceMiles != null ? ` · ${i.distanceMiles.toFixed(1)} mi` : ""}</small>
              {why(i, now) && <span className="hWhy">✦ {why(i, now)}</span>}
              <em>{i.startAt > now ? formatStart(i.startAt) : <LiveLeft end={i.endAt} now={now} />}</em>
            </button>
          ))}
        </div>
      </section>

      <section className="hWhy2" aria-labelledby="hWhyT">
        <div className="hGridBg" aria-hidden="true" />
        <p className="hWhyKick">Why Radar4Life</p>
        <h3 id="hWhyT">Every free and cheap thing near you. <span>One radar, checked and honest.</span></h3>
        <div className="hNums">
          <div><b>{stats ? stats.total.toLocaleString("en-GB") : "–"}</b><span>live offers in the UK</span></div>
          <div><b>{stats?.places ? stats.places.toLocaleString("en-GB") : "–"}</b><span>places and venues, checked automatically</span></div>
          <div><b>{stats?.forecourts ? stats.forecourts.toLocaleString("en-GB") : "–"}</b><span>forecourts with official fuel prices</span></div>
          <div><b>{ago == null ? "–" : ago < 60 ? `${ago} min` : `${Math.round(ago / 60)} h`}</b><span>since the newest check</span></div>
        </div>
        <div className="hPros">
          <div><Layers size={20} aria-hidden="true" /><b>One place, not ten apps</b><span>Free things, coupons, events, fuel, help you are owed and online deals together.</span></div>
          <div><BadgeCheck size={20} aria-hidden="true" /><b>Checked, with a time</b><span>Every offer shows its source and when it was last checked. Three reports take it down.</span></div>
          <div><EyeOff size={20} aria-hidden="true" /><b>Private by design</b><span>No account, no cookies. Your location stays on your phone.</span></div>
          <div><Database size={20} aria-hidden="true" /><b>Official data first</b><span>UK Government Fuel Finder, GOV.UK, OpenActive and OpenStreetMap.</span></div>
        </div>
        <div className="hVs" role="table" aria-label="Searching yourself compared with Radar4Life">
          <div role="row" className="hVsHead"><span role="columnheader" /><span role="columnheader">Searching yourself</span><span role="columnheader">Radar4Life</span></div>
          {([["Sites to check", "Ten tabs", "One radar"], ["Old deals", "Often expired", "Time on every offer"], ["Sign-ups", "Accounts and emails", "None"], ["Paid placements", "Hidden in results", "Always labelled"]] as const).map(([a, b, c]) => (
            <div role="row" key={a}><span role="cell">{a}</span><span role="cell" className="no"><XIcon size={14} aria-hidden="true" />{b}</span><span role="cell" className="yes"><Check size={14} aria-hidden="true" />{c}</span></div>
          ))}
        </div>
        <button type="button" className="hWhyGo" onClick={() => navigate("/radar")}>Open the radar <ArrowRight size={18} aria-hidden="true" /></button>
      </section>

      {forYou.length > 0 && (
        <section className="hSec" aria-labelledby="hYou">
          <div className="hHead"><h3 id="hYou">For you</h3><button type="button" className="hMore" onClick={() => { forgetTaste(); setTaste({}); }}>Reset</button></div>
          <p className="hYouSub">Picked from what you open and save. Kept on this phone only.</p>
          <div className="hList">
            {forYou.map((i, k) => (
              <button type="button" key={i.id} className="hCard" style={{ ["--c" as string]: COLORS[i.type] ?? "#1fc98b", ["--i" as string]: k }} onClick={() => navigate("/radar")}>
                <span className="hIco" style={{ color: COLORS[i.type] ?? "#1fc98b" }} dangerouslySetInnerHTML={{ __html: charSvg(i.type, 40) }} />
                {i.valueLabel && <span className="hVal">{i.valueLabel}</span>}
                <b>{i.title}</b>
                <small>{i.placeName}{i.distanceMiles != null ? ` · ${i.distanceMiles.toFixed(1)} mi` : ""}</small>
                {why(i, now) && <span className="hWhy">✦ {why(i, now)}</span>}
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="hSec" aria-labelledby="hDoors">
        <h3 id="hDoors" className="srOnly">More</h3>
        <div className="hMini">
          <button type="button" onClick={() => navigate("/map")}><MapIcon size={16} aria-hidden="true" /> Map</button>
          <button type="button" onClick={() => navigate("/explore")}><Compass size={16} aria-hidden="true" /> Explore</button>
          <button type="button" onClick={() => navigate("/alerts")}><Bell size={16} aria-hidden="true" /> Alerts</button>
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
