import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, Flame, Gift, Tag, Ticket, Gamepad2, ArrowRight, BadgeCheck, Bell, Compass, Database, EyeOff, Fuel, Globe, HandHeart, Layers, LocateFixed, Map as MapIcon, Store, X as XIcon, Check } from "lucide-react";
import { Card, artIds } from "./Card";
import { Spotlight } from "./Spotlight";
import { SeasonBoard } from "./SeasonBoard";
import { tankVerdict } from "./Fuel";
import "./doors.css";
import "./home-modern.css";
import { PIC, bg } from "./pics";
import { CITIES } from "./cities";
import { daypart, forgetTaste, getTaste, groupRepeats, score, spread, tasteTotal } from "./smart";
import { useOffers } from "./Pages";
import { RIGHTS } from "./rights";
import { EMPTY as SV_EMPTY, answered as svAnswered, match as svMatch, totals as svTotals, type Ans as SvAns } from "./saver";
import { type Item, type useLocation, DEFAULT_LOC, effectiveType, isPastDated, leftOf, navigate, report, useNow, useRadius, useReported, useSaved } from "./lib";

const COLORS: Record<string, string> = { free: "#1fc98b", coupons: "#ffd467", deals: "#4c9bff", clearance: "#ff8a3d", events: "#c08cff" };
const APP_ICONS = { free: Gift, coupons: Ticket, deals: Tag, events: CalendarDays, clearance: Flame } as const;
type Geo = ReturnType<typeof useLocation>;

// Book swap boxes and phone-box libraries are real, but they would crowd out time-limited offers on the front page.
const SHELF = /book ?(swap|exchange|share)|little (free )?library|telephone box|phone box|book box/i;

const useCountUp = (n: number) => n; // final number straight away, no counting up

function pickToday(items: Item[], now: number): Item[] {
  const seen = new Set<string>();
  const ok = items.filter(i => !i.online && !isPastDated(i, now) && i.endAt > now + 600 && !SHELF.test(`${i.title} ${i.placeName}`) && !seen.has(i.title + i.placeName) && !!seen.add(i.title + i.placeName));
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
  // "One free thing today": the best free place or event near you, with a button for another one.
  const [freeK, setFreeK] = useState(0);
  const freePicks = useMemo(() => {
    const taste = getTaste(), lift = daypart(now).lift, seen = new Set<string>();
    // Close by, and with time to get there: nothing further than 8 miles (widening to 25 if nothing is near) and nothing ending within 2 hours.
    const free = local.filter(i => effectiveType(i) === "free" && !isPastDated(i, now) && i.endAt - now > 7200);
    const near = free.filter(i => (i.distanceMiles ?? 99) <= 8), pool = near.length ? near : free.filter(i => (i.distanceMiles ?? 99) <= 25);
    return pool.map(i => ({ i, s: score(i, now, taste, lift) })).sort((a, b) => b.s - a.s).map(x => x.i)
      .filter(i => { const k = (i.placeName || i.title).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 5);
  }, [local, now]);
  const pictured = freePicks.filter(i => i.imageUrl), oneList = pictured.length ? pictured : freePicks;
  const oneFree = oneList.length ? oneList[freeK % oneList.length] : null;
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
  // If the visitor already allowed location for this site, use it straight away (no prompt).
  const auto = useRef(false);
  useEffect(() => {
    if (auto.current || loc.label !== DEFAULT_LOC.label || !navigator.permissions?.query) return;
    auto.current = true;
    navigator.permissions.query({ name: "geolocation" }).then(r => { if (r.state === "granted") shareGps(); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const rights = RIGHTS.reduce((s, g) => s + g.items.length, 0);
  // Savings Finder card: if this phone already has answers, show the real counted figure instead of the pitch.
  const hsMoney = useMemo(() => {
    try {
      const an: SvAns = { ...SV_EMPTY, ...JSON.parse(localStorage.getItem("r4l_saver") || "{}") };
      if (!svAnswered(an)) return null;
      const m = svMatch(an), t = svTotals(m), done: string[] = JSON.parse(localStorage.getItem("r4l_saver_done") || "[]");
      return t.sure > 0 ? { sure: t.sure, total: m.length - 1, done: m.filter(x => done.includes(x.id)).length } : null;
    } catch { return null; }
  }, []);
  const count = (t: string) => local.filter(i => effectiveType(i) === t).length;
  // Cheapest petrol nearby, shown live on the Fuel tile. Hidden until the official data answers.
  const [fuel, setFuel] = useState<number | null>(null);
  const [tank, setTank] = useState<string | null>(null); // what filling up there really saves, drive included
  useEffect(() => {
    let live = true;
    fetch(`/api/fuel?lat=${loc.lat}&lng=${loc.lng}&fuel=e10&radius=8`).then(r => r.ok ? r.json() : null)
      .then(d => {
        const best = d?.enabled ? d.stations?.[0] : null;
        if (!live) return;
        setFuel(best ? best.pence : null);
        const v = best && d.average ? tankVerdict(best.pence, d.average, best.miles) : null;
        setTank(v?.tone === "good" ? v.text.replace(", drive included", "") : null);
      }).catch(() => {});
    return () => { live = false; };
  }, [loc.lat, loc.lng]);
  const saved = useSaved(), reported = useReported();
  const arts = useMemo(() => artIds(today), [today]);
  const [stats, setStats] = useState<{ total: number; online?: number; sources?: number; places?: number; lastChecked?: number | null; forecourts?: number } | null>(null);
  useEffect(() => { fetch("/api/stats").then(r => r.json()).then(d => { if (typeof d?.total === "number") setStats(d); }).catch(() => {}); }, []);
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
  const artsY = useMemo(() => artIds(forYou), [forYou]);
  const shelves = useMemo(() => {
    const seenS = new Set(today.slice(0, 6).map(i => i.id));
    return ([["free", "Free near you"], ["events", "Coming up near you"], ["deals", "Deals today"]] as const).map(([type, title]) => ({
      type, title,
      list: local.filter(i => effectiveType(i) === type && !isPastDated(i, now) && i.endAt > now + 600 && !seenS.has(i.id) && !SHELF.test(`${i.title} ${i.placeName}`)).slice(0, 8),
    })).filter(sh => sh.list.length >= 2);
  }, [local, today, now]);
  return (
    <div className="home">
      <section className="hHero v3 fresh modern" aria-labelledby="hTitle" style={{ ["--pic" as string]: bg(PIC.radar, 1200) }}>
        <div className="hSweep" aria-hidden="true" />
        <div className="hGridBg" aria-hidden="true" />
        <div className="hCopy">
          <p className="hPulse"><b /> {items === null ? "Scanning near you" : n > 0 ? <><em>{n}</em> live near {loc.label}{ago ? <> · checked {ago < 60 ? `${ago} min` : `${Math.round(ago / 60)} h`} ago</> : null}</> : `Scanning around ${loc.label}`}</p>
          <h2 id="hTitle">Free and cheap, <span>near you.</span> <span>Today.</span></h2>
          <p className="hLead">Free things, coupons, deals, clearance, events and fuel. No account, no cookies.</p>
          <form className="hForm" onSubmit={scan}>
            <input aria-label="Your postcode" autoComplete="postal-code" placeholder="Postcode" value={pc} onChange={e => setPc(e.target.value)} />
            <button type="button" className="hLocBtn" onClick={gps} disabled={busy} aria-label="Use my location"><LocateFixed size={20} aria-hidden="true" /></button>
            <button type="submit" className="hGo" disabled={busy}>Find <ArrowRight size={18} aria-hidden="true" /></button>
          </form>
          {error && <p className="hErr" role="alert">{error}</p>}
        </div>
      </section>

      <Spotlight now={now} fuel={fuel} tank={tank} owed={hsMoney?.sure ?? null} online={stats?.online} place={loc.label} />

      {oneFree && (() => {
        const src = oneFree.imageUrl ?? "";
        return (
          <section className="hOne" aria-labelledby="hOneT">
            {src && <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = "none"; }} />}
            <div className="hOneIn">
              <span className="hOneTag">One free thing today</span>
              <h3 id="hOneT">{oneFree.title}</h3>
              <p>{oneFree.placeName}{oneFree.distanceMiles != null ? ` · ${oneFree.distanceMiles.toFixed(1)} mi` : ""} · {leftOf(oneFree, now)}</p>
              <div className="hOneAct">
                <a className="hOneGo" href={`https://www.google.com/maps/dir/?api=1&destination=${oneFree.lat},${oneFree.lng}`} target="_blank" rel="noopener noreferrer">Directions</a>
                {freePicks.length > 1 && <button type="button" onClick={() => setFreeK(x => x + 1)}>Another one</button>}
              </div>
            </div>
          </section>
        );
      })()}

      <section className="hApps" aria-label="Services">
        {([["free", "Free"], ["coupons", "Coupons"], ["deals", "Deals"], ["events", "Events"], ["clearance", "Clearance"]] as const).map(([t, l], k) => (
          <button type="button" key={t} className={"hApp" + (items !== null && count(t) === 0 ? " none" : "")} style={{ ["--c" as string]: COLORS[t], ["--k" as string]: k }} onClick={() => navigate(`/radar?type=${t}`)}>
            <span className="hAppIco">{(() => { const I = APP_ICONS[t]; return <I size={24} strokeWidth={1.6} aria-hidden="true" />; })()}</span>{items !== null && count(t) > 0 && <u>{count(t)}</u>}<span className="hAppL">{l}</span>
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
        <div className="cardGrid">
          {today.slice(0, 6).map((i, k) => (
            <Card key={i.id} item={i} idx={k} now={now} art={arts.has(i.id)} saved={saved.ids.includes(i.id)} reported={reported.ids.includes(i.id)}
              onSave={() => saved.toggle(i.id)} onReport={() => { reported.add(i.id); report(i.id); }} />
          ))}
        </div>
      </section>

      {items !== null && <SeasonBoard items={items} now={now} place={loc.label} />}

      {shelves.map(sh => (
        <section className="hSec" key={sh.type} aria-label={sh.title}>
          <div className="hHead"><h3>{sh.title}</h3><button type="button" className="hMore" onClick={() => navigate(`/radar?type=${sh.type}`)}>See all <ArrowRight size={15} aria-hidden="true" /></button></div>
          <div className="hShelf">
            {sh.list.map((i, k) => (
              <Card key={i.id} item={i} idx={k} now={now} art saved={saved.ids.includes(i.id)} reported={reported.ids.includes(i.id)}
                onSave={() => saved.toggle(i.id)} onReport={() => { reported.add(i.id); report(i.id); }} />
            ))}
          </div>
        </section>
      ))}

      <section className="hCities" aria-label="Browse by city">
        <span>Looking elsewhere?</span>
        <div>{CITIES.map(c => <a key={c.slug} href={`/${c.slug}`}>{c.name}</a>)}</div>
      </section>

      <button type="button" className="hGameSlim" onClick={() => navigate("/game")}>
        <Gamepad2 size={24} aria-hidden="true" /><span><b>Radar Catch</b><small>A free 45 second game with real offers</small></span><em>PLAY</em>
      </button>

      <section className="hWhy2" aria-labelledby="hWhyT">
        <div className="hGridBg" aria-hidden="true" />
        <p className="hWhyKick">Why Radar4Life</p>
        <h3 id="hWhyT">Every free and cheap thing near you. <span>One radar, checked and honest.</span></h3>
        <div className="hNums">
          <div><b>{stats ? stats.total.toLocaleString("en-GB") : "–"}</b><span>live offers in the UK</span></div>
          {stats?.places ? <div><b>{stats.places.toLocaleString("en-GB")}</b><span>places and venues, checked automatically</span></div> : null}
          <div><b>{stats?.forecourts ? stats.forecourts.toLocaleString("en-GB") : "–"}</b><span>forecourts with official fuel prices</span></div>
          <div><b>{ago == null ? "–" : ago < 60 ? `${ago} min` : `${Math.round(ago / 60)} h`}</b><span>since the newest check</span></div>
        </div>
        <details className="hVsWrap"><summary>Why trust it, and how it compares</summary>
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
        </details>
        <button type="button" className="hWhyGo" onClick={() => navigate("/radar")}>Open the radar <ArrowRight size={18} aria-hidden="true" /></button>
      </section>

      {forYou.length > 0 && (
        <section className="hSec" aria-labelledby="hYou">
          <div className="hHead"><h3 id="hYou">For you</h3><button type="button" className="hMore" onClick={() => { forgetTaste(); setTaste({}); }}>Reset</button></div>
          <p className="hYouSub">Picked from what you open and save. Kept on this phone only.</p>
          <div className="cardGrid">
          {forYou.slice(0, 4).map((i, k) => (
            <Card key={i.id} item={i} idx={k} now={now} art={artsY.has(i.id)} saved={saved.ids.includes(i.id)} reported={reported.ids.includes(i.id)}
              onSave={() => saved.toggle(i.id)} onReport={() => { reported.add(i.id); report(i.id); }} />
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

      <section className="hBiz" style={{ ["--pic" as string]: bg("1441984904996-e0b6ba687e04", 900) }}>
        <Store size={26} aria-hidden="true" />
        <div><b>Run a shop, café or club?</b><span>Put your offer on the radar for people walking past.</span></div>
        <button type="button" onClick={() => navigate("/venues")}>For venues <ArrowRight size={16} aria-hidden="true" /></button>
      </section>
    </div>
  );
}
