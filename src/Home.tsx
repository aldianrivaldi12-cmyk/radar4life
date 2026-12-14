import { useEffect, useMemo, useRef, useState } from "react";
import { Gamepad2, ArrowRight, BadgeCheck, Bell, Compass, Database, EyeOff, Fuel, Globe, HandHeart, Layers, LocateFixed, Map as MapIcon, Store, X as XIcon, Check } from "lucide-react";
import { Card, artIds } from "./Card";
import { CITIES } from "./cities";
import { daypart, forgetTaste, getTaste, groupRepeats, score, spread, tasteTotal } from "./smart";
import { useOffers } from "./Pages";
import { charSvg } from "./chars";
import { RIGHTS } from "./rights";
import { EMPTY as SV_EMPTY, answered as svAnswered, match as svMatch, totals as svTotals, type Ans as SvAns } from "./saver";
import { kindOf, photoAsk } from "./topics";
import { type Item, type useLocation, DEFAULT_LOC, leftOf, navigate, report, useNow, useRadius, useReported, useSaved } from "./lib";

const COLORS: Record<string, string> = { free: "#1fc98b", coupons: "#ffd467", deals: "#4c9bff", clearance: "#ff8a3d", events: "#c08cff" };
type Geo = ReturnType<typeof useLocation>;

// Book swap boxes and phone-box libraries are real, but they would crowd out time-limited offers on the front page.
const SHELF = /book (swap|exchange|share)|little (free )?library|telephone box|phone box|book box/i;

const useCountUp = (n: number) => n; // final number straight away, no counting up

function pickToday(items: Item[], now: number): Item[] {
  const seen = new Set<string>();
  const ok = items.filter(i => !i.online && i.endAt > now + 600 && !SHELF.test(`${i.title} ${i.placeName}`) && !seen.has(i.title + i.placeName) && !!seen.add(i.title + i.placeName));
  const taste = getTaste(), lift = daypart(now).lift;
  return spread(groupRepeats(ok).map(i => [i, score(i, now, taste, lift)] as const).sort((a, b) => b[1] - a[1]).map(x => x[0])).slice(0, 6);
}

type Slide = { id: string; photo?: string; by?: string; user?: string; video?: string; kick: string; title: string; sub: string; cta: string; to: string; chip?: string };
const ph = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1000&q=70`;
// Slides follow the season. Winter set for now; other months fall back to the all-year set below.
function seasonOf(d: Date): "xmas" | "other" { const m = d.getMonth(), day = d.getDate(); return (m === 10 && day >= 15) || m === 11 || (m === 0 && day <= 6) ? "xmas" : "other"; }

function HeroSlider({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const x0 = useRef<number | null>(null);
  const n = slides.length;
  // A short muted clip over the photo, only when the person has not asked for less motion or less data.
  const [clip] = useState(() => { const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection; return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches && !c?.saveData && !/(^|-)2g$/.test(c?.effectiveType ?? ""); });
  useEffect(() => {
    if (hold || n < 2 || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setI(k => (k + 1) % n), 5500);
    return () => clearTimeout(t);
  }, [i, hold, n]);
  const go = (k: number) => setI(((k % n) + n) % n);
  return (
    <div className="hSlider" role="region" aria-roledescription="carousel" aria-label="What is on near you"
      onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)}
      onTouchStart={e => { x0.current = e.touches[0].clientX; setHold(true); }}
      onTouchEnd={e => { const d = x0.current == null ? 0 : e.changedTouches[0].clientX - x0.current; x0.current = null; setHold(false); if (Math.abs(d) > 40) go(i + (d < 0 ? 1 : -1)); }}>
      {slides.map((s, k) => (
        <div key={s.id} className={"hSlide" + (k === i ? " on" : "")} aria-hidden={k !== i} style={s.photo ? { backgroundImage: `url(${ph(s.photo)})` } : undefined}>
          {s.video && k === i && clip && <video className="hSlideVideo" src={`/api/video?q=${encodeURIComponent(s.video)}`} muted loop playsInline autoPlay preload="none" aria-hidden="true" onCanPlay={e => e.currentTarget.classList.add("ready")} onError={e => e.currentTarget.remove()} />}
          <div className="hSlideBody">
            <span className="hSlideKick">{s.kick}</span>
            <b>{s.title}</b>
            <span className="hSlideSub">{s.sub}</span>
            {s.chip && <em className="hSlideChip">{s.chip}</em>}
            <button type="button" tabIndex={k === i ? 0 : -1} onClick={() => navigate(s.to)}>{s.cta} <ArrowRight size={16} aria-hidden="true" /></button>
          </div>
          {s.video && k === i && clip && <span className="hSlideCredit vid">Video: Pixabay</span>}
          {s.by && !(s.video && k === i && clip) && <a className="hSlideCredit" tabIndex={k === i ? 0 : -1} href={`https://unsplash.com/@${s.user}`} target="_blank" rel="noopener noreferrer">Photo: {s.by} / Unsplash</a>}
        </div>
      ))}
      <div className="hDots">{slides.map((s, k) => <button type="button" key={s.id} className={k === i ? "on" : ""} aria-label={`Slide ${k + 1}: ${s.kick}`} onClick={() => go(k)} />)}</div>
    </div>
  );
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
    const free = local.filter(i => i.type === "free" && i.endAt - now > 7200);
    const near = free.filter(i => (i.distanceMiles ?? 99) <= 8), pool = near.length ? near : free.filter(i => (i.distanceMiles ?? 99) <= 25);
    return pool.map(i => ({ i, s: score(i, now, taste, lift) })).sort((a, b) => b.s - a.s).map(x => x.i)
      .filter(i => { const k = (i.placeName || i.title).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 5);
  }, [local, now]);
  const oneFree = freePicks.length ? freePicks[freeK % freePicks.length] : null;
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
  const count = (t: string) => local.filter(i => i.type === t).length;
  // Cheapest petrol nearby, shown live on the Fuel tile. Hidden until the official data answers.
  const [fuel, setFuel] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    fetch(`/api/fuel?lat=${loc.lat}&lng=${loc.lng}&fuel=e10&radius=8`).then(r => r.ok ? r.json() : null)
      .then(d => { if (live) setFuel(d?.enabled && d.stations?.[0] ? d.stations[0].pence : null); }).catch(() => {});
    return () => { live = false; };
  }, [loc.lat, loc.lng]);
  const saved = useSaved(), reported = useReported();
  const arts = useMemo(() => artIds(today), [today]);
  const [stats, setStats] = useState<{ total: number; sources?: number; places?: number; lastChecked?: number | null; forecourts?: number } | null>(null);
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
      list: local.filter(i => i.type === type && i.endAt > now + 600 && !seenS.has(i.id) && !SHELF.test(`${i.title} ${i.placeName}`)).slice(0, 8),
    })).filter(sh => sh.list.length >= 2);
  }, [local, today, now]);
  const cnt = (t: string) => { const c = count(t); return c > 0 ? `${c} live near ${loc.label}` : undefined; };
  const slides: Slide[] = useMemo(() => {
    const L: Slide[] = seasonOf(new Date()) === "xmas" ? [
      { id: "xmas", photo: "1575627693896-218836d20576", by: "Sam Headland", user: "samjheadland", kick: "Christmas near you", title: "Markets, lights and free festive fun", sub: "Christmas events and seasonal offers close to you.", cta: "See events", to: "/radar?type=events", chip: cnt("events") },
      { id: "warm", video: "hot chocolate steam", photo: "1513427123250-82a01b806f1b", by: "orva studio", user: "orvastudio", kick: "Warm up for less", title: "Free drinks and cafe deals", sub: "Hot chocolate, coffee and two-for-one offers.", cta: "See free things", to: "/radar?type=free", chip: cnt("free") },
      { id: "sale", photo: "1768733992493-5112f33fd9d5", by: "@tanyabarrow", user: "tanyabarrow", kick: "Winter sales", title: "Clearance and coupons on your high street", sub: "Price drops and vouchers, checked and timed.", cta: "See clearance", to: "/radar?type=clearance", chip: cnt("clearance") },
      { id: "family", photo: "1768852662798-a9afcf9a06c0", by: "Jim Luo", user: "jimluo", kick: "Family days out", title: "Cheap and free things for the kids", sub: "Kids-eat-free today, free places and family sessions.", cta: "Open the guide", to: "/kids", chip: cnt("deals") },
    ] : [
      { id: "all", photo: "1763236606698-931549215a5c", kick: "Near you today", title: "Free and cheap, right now", sub: "Free things, coupons, deals, clearance and events around you.", cta: "Open the radar", to: "/radar", chip: n > 0 ? `${n} live near ${loc.label}` : undefined },
      { id: "free2", kick: "Free", title: "Free things near you", sub: "Samples, freebies and free sessions, checked and timed.", cta: "See free things", to: "/radar?type=free", chip: cnt("free") },
      { id: "deals2", kick: "Deals", title: "Deals and coupons today", sub: "Two-for-one and money off, with the time on every offer.", cta: "See deals", to: "/radar?type=deals", chip: cnt("deals") },
    ];
    if (fuel != null) L.push({ id: "fuel", kick: "Fuel", title: `Cheapest petrol nearby: ${fuel.toFixed(1)}p`, sub: "Official UK Government fuel price data.", cta: "Compare fuel", to: "/fuel" });
    return L;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fuel, loc.label, items]);

  return (
    <div className="home">
      <section className="hHero v3" aria-labelledby="hTitle">
        <div className="hSweep" aria-hidden="true" />
        <div className="hGridBg" aria-hidden="true" />
        <div className="hCopy">
          <p className="hPulse"><b /> {items === null ? "Scanning near you" : n > 0 ? <><em>{n}</em> live offers within {radius} miles of {loc.label}</> : `Scanning around ${loc.label}`}</p>
          <h2 id="hTitle">Free and cheap, <span>near you.</span> <span>Today.</span></h2>
          <p className="hLead">Free things, coupons, deals, clearance, events and fuel. No account, no cookies.</p>
          {stats && <p className="hBig"><b>{stats.total.toLocaleString("en-GB")}</b> live offers across the UK{ago ? <> · checked {ago} min ago</> : null}</p>}
          <form className="hForm" onSubmit={scan}>
            <input aria-label="Your postcode" autoComplete="postal-code" placeholder="Postcode" value={pc} onChange={e => setPc(e.target.value)} />
            <button type="button" className="hLocBtn" onClick={gps} disabled={busy} aria-label="Use my location"><LocateFixed size={20} aria-hidden="true" /></button>
            <button type="submit" className="hGo" disabled={busy}>Find <ArrowRight size={18} aria-hidden="true" /></button>
          </form>
          {loc.label === DEFAULT_LOC.label && <button type="button" className="hNear" onClick={gps} disabled={busy}><LocateFixed size={15} aria-hidden="true" /> Use my location instead of {DEFAULT_LOC.label}</button>}
          {error && <p className="hErr" role="alert">{error}</p>}
        </div>
        <HeroSlider slides={slides} />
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

      <button type="button" className="hSave hSave2" onClick={() => navigate("/savings")} aria-label="Open Savings Finder">
        <svg className="hsJar" viewBox="0 0 120 150" aria-hidden="true">
          <defs>
            <linearGradient id="hsGlass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#ffffff" stopOpacity=".34" /><stop offset=".5" stopColor="#ffffff" stopOpacity=".08" /><stop offset="1" stopColor="#ffffff" stopOpacity=".26" /></linearGradient>
            <linearGradient id="hsGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe08a" /><stop offset="1" stopColor="#e0a526" /></linearGradient>
          </defs>
          <g className="hsPile">
            <ellipse cx="60" cy="126" rx="34" ry="9" fill="url(#hsGold)" /><ellipse cx="60" cy="120" rx="34" ry="9" fill="#f4c553" /><ellipse cx="60" cy="114" rx="34" ry="9" fill="url(#hsGold)" />
            <ellipse cx="46" cy="106" rx="20" ry="6" fill="#f4c553" /><ellipse cx="74" cy="104" rx="20" ry="6" fill="url(#hsGold)" />
          </g>
          <path d="M26 44 Q26 36 34 36 H86 Q94 36 94 44 V128 Q94 142 80 142 H40 Q26 142 26 128 Z" fill="url(#hsGlass)" stroke="rgba(255,255,255,.6)" strokeWidth="2" />
          <rect x="30" y="22" width="60" height="14" rx="6" fill="#19d38e" /><rect x="30" y="22" width="60" height="5" rx="3" fill="#7bf0c4" opacity=".7" />
          <path d="M36 52 V118" stroke="#fff" strokeOpacity=".4" strokeWidth="3" strokeLinecap="round" />
          <g className="hsCoin c1"><circle cx="60" cy="8" r="11" fill="url(#hsGold)" stroke="#b9801a" strokeWidth="1.5" /><text x="60" y="13" textAnchor="middle" fontSize="13" fontWeight="800" fill="#7a4d00">£</text></g>
          <g className="hsCoin c2"><circle cx="40" cy="10" r="8" fill="url(#hsGold)" stroke="#b9801a" strokeWidth="1.5" /><text x="40" y="14" textAnchor="middle" fontSize="10" fontWeight="800" fill="#7a4d00">£</text></g>
          <g className="hsCoin c3"><circle cx="78" cy="10" r="9" fill="url(#hsGold)" stroke="#b9801a" strokeWidth="1.5" /><text x="78" y="14" textAnchor="middle" fontSize="11" fontWeight="800" fill="#7a4d00">£</text></g>
          <g className="hsSpark s1"><path d="M104 40 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2z" fill="#fff3b8" /></g>
          <g className="hsSpark s2"><path d="M12 70 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6z" fill="#fff3b8" /></g>
          <g className="hsSpark s3"><path d="M100 98 l1.4 3.6 3.6 1.4 -3.6 1.4 -1.4 3.6 -1.4 -3.6 -3.6 -1.4 3.6 -1.4z" fill="#ffe08a" /></g>
        </svg>
        <span className="hsTag">Savings Finder</span>
        <b>{hsMoney ? `You may be owed £${hsMoney.sure.toLocaleString("en-GB")}` : "Money you may be missing"}</b>
        <span className="hsSub">{hsMoney ? `${hsMoney.done} of ${hsMoney.total} done` : "Five taps. Official help that fits you."}</span>
        {!hsMoney && <span className="hsChips"><i>£100 energy payment</i><i>Up to £2,000 childcare</i><i>Free school meals</i></span>}
        <span className="hsFine">Official GOV.UK sources · stays on your phone</span>
        <span className="hSaveGo">{hsMoney ? "Continue" : "Find my savings"} <ArrowRight size={16} aria-hidden="true" /></span>
      </button>

      <button type="button" className="hGame hGame2" onClick={() => navigate("/game")} aria-label="Play Radar Catch, a free game">
        <span className="hgRadar" aria-hidden="true"><i /><i /><u /><em /><em /><em /></span>
        <span className="hgBadge"><Gamepad2 size={14} aria-hidden="true" /> FREE GAME</span>
        <b className="hgTitle"><span>RADAR</span> <span>CATCH</span></b>
        <span className="hgSub">Catch real offers near you in 45 seconds. Beat your score every day.</span>
        <span className="hgPlay">PLAY</span>
      </button>

      <section className="hCities" aria-label="Browse by city">
        <span>Looking elsewhere?</span>
        <div>{CITIES.map(c => <a key={c.slug} href={`/${c.slug}`}>{c.name}</a>)}</div>
      </section>

      {oneFree && (() => {
        const k = kindOf(oneFree), ask = photoAsk(oneFree, k);
        const src = oneFree.imageUrl ?? (ask ? `/api/photo?q=${encodeURIComponent(ask.q)}&b=${encodeURIComponent(ask.b)}&n=${ask.n}` : "");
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
        <div className="hPros">
          <div><Layers size={20} aria-hidden="true" /><b>One place, not ten apps</b><span>Free things, coupons, events, fuel, help you are owed and online deals together.</span></div>
          <div><BadgeCheck size={20} aria-hidden="true" /><b>Checked, with a time</b><span>Every offer shows its source and when it was last checked. Three reports take it down.</span></div>
          <div><EyeOff size={20} aria-hidden="true" /><b>Private by design</b><span>No account, no cookies. Your location stays on your phone.</span></div>
          <div><Database size={20} aria-hidden="true" /><b>Official data first</b><span>UK Government Fuel Finder, GOV.UK, OpenActive and OpenStreetMap.</span></div>
        </div>
        <details className="hVsWrap"><summary>Searching yourself vs Radar4Life</summary>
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

      <section className="hBiz">
        <Store size={26} aria-hidden="true" />
        <div><b>Run a shop, café or club?</b><span>Put your offer on the radar for people walking past.</span></div>
        <button type="button" onClick={() => navigate("/venues")}>For venues <ArrowRight size={16} aria-hidden="true" /></button>
      </section>
    </div>
  );
}
