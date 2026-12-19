import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Bookmark, Fuel, Gamepad2, Globe, LocateFixed, Map as MapIcon, PiggyBank, Baby } from "lucide-react";
import { Card, artIds } from "./Card";
import { CITIES } from "./cities";
import { CAT6_LIST, cat6Of, type Cat6 } from "./categories";
import { cleanTitle, daypart, getTaste, groupRepeats, score, spread } from "./smart";
import { useOffers } from "./Pages";
import { type Item, type useLocation, DEFAULT_LOC, effectiveType, isPastDated, leftOf, loadStats, navigate, peekStats, report, useNow, useRadius, useReported, useSaved } from "./lib";
import { openState } from "./hours";
import { HomeRail } from "./HomeRail";
import { CAT_STYLE } from "./catStyle";

type Geo = ReturnType<typeof useLocation>;
type Stats = {
  total: number;
  online: number;
  local: number;
  sources?: number;
  places?: number;
  lastChecked?: number | null;
  forecourts?: number;
  byCategory6?: Record<string, { local: number; online: number }>;
};


// Book swap boxes and phone-box libraries stay findable on Radar/Map, but should not crowd out the front page.
const SHELF = /book ?(swap|exchange|share)|little (free )?library|telephone box|phone box|book box/i;

// Group duplicate titles per area and avoid repeating the same venue in the first Home cards.
function pickHomeCards(items: Item[], now: number, excludeId?: number): Item[] {
  const ok = items.filter(i => !i.online && i.id !== excludeId && !isPastDated(i, now) && i.endAt > now + 600 && !SHELF.test(`${i.title} ${i.placeName}`));
  const grouped = groupRepeats(ok);
  const taste = getTaste(), lift = daypart(now).lift;
  const ranked = grouped.map(i => [i, score(i, now, taste, lift)] as const).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const seenTitle = new Set<string>(), seenPlace = new Set<string>();
  const unique: Item[] = [];
  for (const i of ranked) {
    const tk = cleanTitle(i.title).toLowerCase();
    const pk = (i.placeName || "").trim().toLowerCase();
    if (seenTitle.has(tk)) continue;
    if (pk && seenPlace.has(pk)) continue;
    seenTitle.add(tk);
    if (pk) seenPlace.add(pk);
    unique.push(i);
  }
  return spread(unique).slice(0, 11);
}

// One real example offer per category (nearest-first ranking), so a tile shows something concrete, not just a count.
function examplePerCategory(items: Item[], now: number): Partial<Record<Cat6, Item>> {
  const taste = getTaste(), lift = daypart(now).lift;
  const ok = items.filter(i => !isPastDated(i, now) && i.endAt > now + 600 && !SHELF.test(`${i.title} ${i.placeName}`));
  const ranked = ok.map(i => [i, score(i, now, taste, lift) + (i.online ? -1000 : 0)] as const).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const out: Partial<Record<Cat6, Item>> = {};
  for (const i of ranked) { const c = cat6Of(i); if (!out[c]) out[c] = i; }
  return out;
}

export function HomePage({ geo }: { geo: Geo }) {
  const { loc, busy, error, shareGps, lookupPostcode } = geo;
  const now = useNow();
  const [pc, setPc] = useState("");
  const [pending, setPending] = useState(false);
  const [radius] = useRadius();
  const { items } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: String(radius) }, `home,${loc.lat},${loc.lng},${radius}`);
  const local = useMemo(() => (items ?? []).filter(i => !i.online), [items]);
  // The same count the Radar page shows: inside the radius, not past-dated, repeat stops combined.
  const nearCount = useMemo(() => groupRepeats(local.filter(i => (i.distanceMiles == null || i.distanceMiles <= radius) && !isPastDated(i, now))).length, [local, radius, now]);

  // Honest UK-wide live stats from /api/stats (no placeholder counts).
  const [stats, setStats] = useState<Stats | null>(peekStats as () => Stats | null);
  useEffect(() => { void loadStats().then(d => { if (d) setStats(d as Stats); }); }, []);
  const ago = stats?.lastChecked ? Math.max(1, Math.round((now - stats.lastChecked) / 60)) : null;
  // "checked today" is only said while it is true (last check within 24 hours).
  const fresh = ago == null || ago <= 24 * 60;
  const agoText = ago == null ? "" : ago < 60 ? `${ago}m` : ago < 48 * 60 ? `${Math.round(ago / 60)}h` : `${Math.round(ago / 1440)}d`;

  // "One free thing today": strict £0 free, not past-dated, never a closed venue, near the user.
  const [freeK, setFreeK] = useState(0);
  const freePicks = useMemo(() => {
    const taste = getTaste(), lift = daypart(now).lift, seen = new Set<string>();
    const free = local.filter(i => effectiveType(i) === "free" && !isPastDated(i, now) && i.endAt - now > 7200 && openState(i.hours, now)?.open !== false && !SHELF.test(`${i.title} ${i.placeName}`));
    const near = free.filter(i => (i.distanceMiles ?? 99) <= 8);
    const pool = near.length ? near : free.filter(i => (i.distanceMiles ?? 99) <= 25);
    return pool.map(i => ({ i, s: score(i, now, taste, lift) })).sort((a, b) => b.s - a.s).map(x => x.i)
      .filter(i => { const k = (i.placeName || i.title).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 5);
  }, [local, now]);
  const oneFree = freePicks.length ? freePicks[freeK % freePicks.length] : null;
  const today = useMemo(() => pickHomeCards(items ?? [], now, oneFree?.id), [items, now, oneFree?.id]);
  const examples = useMemo(() => examplePerCategory(items ?? [], now), [items, now]);
  const [detail, setDetail] = useState<Item | null>(null);
  useEffect(() => {
    if (!detail) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setDetail(null); };
    window.addEventListener("keydown", key);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [detail]);
  const railItems = useMemo(() => today.slice(0, 5), [today]);
  const more = useMemo(() => today.slice(5), [today]);
  const arts = useMemo(() => artIds(more), [more]);

  // 6 categories ordered by real byCategory6 count (largest first); hide empty; route 0-local categories to online/savings.
  const cats = useMemo(() => {
    return CAT6_LIST.map(c => {
      const counts = stats?.byCategory6?.[c.id];
      const l = counts?.local ?? 0, o = counts?.online ?? 0, total = l + o;
      const to = c.id === "money" ? "/savings" : (stats && l === 0 && o > 0 ? `/online?cat=${c.id}` : c.to);
      return { ...c, local: l, online: o, total, to };
    }).filter(c => !stats || c.total > 0).sort((a, b) => b.total - a.total);
  }, [stats]);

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

  const auto = useRef(false);
  useEffect(() => {
    if (auto.current || loc.label !== DEFAULT_LOC.label || !navigator.permissions?.query) return;
    auto.current = true;
    navigator.permissions.query({ name: "geolocation" }).then(r => { if (r.state === "granted") shareGps(); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saved = useSaved(), reported = useReported();

  return (
    <div className="mHome">
      <section className="mHero" aria-labelledby="hTitle">
        <div className="mHeroTop">
          <span className="mLive">
            <i className="mDot" aria-hidden="true" />
            {items === null ? `Scanning ${loc.label}` : `${nearCount} near ${loc.label}${ago ? ` · ${fresh ? "checked" : "last checked"} ${agoText} ago` : ""}`}
          </span>
          <svg className="mRadarSvg" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="29" fill="none" stroke="rgba(46,230,168,0.22)" strokeWidth="1.2" />
            <circle cx="32" cy="32" r="19" fill="none" stroke="rgba(46,230,168,0.28)" strokeWidth="1.2" />
            <circle cx="32" cy="32" r="9" fill="none" stroke="rgba(46,230,168,0.38)" strokeWidth="1.2" />
            <g className="mRadarSweep">
              <path d="M32 32 L32 3 A29 29 0 0 1 57 18 Z" fill="rgba(46,230,168,0.28)" />
              <line x1="32" y1="32" x2="32" y2="3" stroke="#2EE6A8" strokeWidth="1.6" strokeLinecap="round" />
            </g>
            <circle cx="44" cy="18" r="2.4" fill="#2EE6A8" />
            <circle cx="21" cy="40" r="2" fill="#2EE6A8" opacity="0.8" />
            <circle cx="32" cy="32" r="2.8" fill="#2EE6A8" />
          </svg>
        </div>
        <h2 id="hTitle">Free and cheap, <span>{fresh ? "checked today." : "checked often."}</span></h2>
        <form className="mSearch" onSubmit={scan}>
          <input aria-label="Your postcode" autoComplete="postal-code" placeholder="Enter UK postcode" value={pc} onChange={e => setPc(e.target.value)} />
          <button type="button" className="mLocBtn" onClick={gps} disabled={busy} aria-label="Use my location"><LocateFixed size={19} aria-hidden="true" /></button>
          <button type="submit" className="mGoBtn" disabled={busy}>Find <ArrowRight size={16} aria-hidden="true" /></button>
        </form>
        {error && <p className="hErr" role="alert">{error}</p>}
      </section>
      <p className="hStats"><b>{stats ? stats.total.toLocaleString("en-GB") : "–"}</b> live · <b>{stats ? stats.local.toLocaleString("en-GB") : "–"}</b> to visit · <b>{stats ? stats.online.toLocaleString("en-GB") : "–"}</b> online · No cookies</p>

      <section className="mSec" aria-labelledby="hRail">
        <div className="mSecHead">
          <h3 id="hRail">Right now near {loc.label}</h3>
          <button type="button" className="mMore" onClick={() => navigate("/radar")}>See all <ArrowRight size={14} aria-hidden="true" /></button>
        </div>
        {items === null && <div className="hrRail hrSkel" aria-hidden="true"><i /><i /><i /></div>}
        {items !== null && railItems.length === 0 && <div className="hrEmpty"><p className="mNote">Nothing live near {loc.label} right now. Browse the categories below, or see what is available online.</p><button type="button" className="mQuickBtn" onClick={() => navigate("/online")}><Globe size={15} aria-hidden="true" /> Online offers</button></div>}
        {railItems.length > 0 && <HomeRail items={railItems} now={now} onOpen={setDetail} />}
      </section>

      <section className="mSec" aria-labelledby="hCats">
        <div className="mSecHead">
          <h3 id="hCats">Browse 6 categories</h3>
          <button type="button" className="mMore" onClick={() => navigate("/explore")}>Explore <ArrowRight size={14} aria-hidden="true" /></button>
        </div>
        <div className="mCatGrid">
          {!stats && cats.map(c => (
            <span key={c.id} className="mCatChip mCatSkel" aria-hidden="true">
              <span className="mCatIco" />
              <span className="mCatMeta"><b>&nbsp;</b><small>&nbsp;</small></span>
            </span>
          ))}
          {stats && cats.map(c => {
            const st = CAT_STYLE[c.id];
            const sub = c.id === "money" ? `${c.total.toLocaleString("en-GB")} online · Savings` : c.local === 0 ? `${c.online.toLocaleString("en-GB")} online` : `${c.total.toLocaleString("en-GB")} live`;
            return (
              <button key={c.id} type="button" className="mCatChip hcTile" data-cat={c.id} onClick={() => navigate(c.to)}>
                <span className="mCatIco"><st.Icon size={18} strokeWidth={2.3} aria-hidden="true" /></span>
                <span className="mCatMeta"><b>{st.label}</b><small>{sub}</small>{examples[c.id] && <em className="hcEx">{examples[c.id]!.title}{examples[c.id]!.online ? " · online" : examples[c.id]!.distanceMiles != null ? ` · ${examples[c.id]!.distanceMiles!.toFixed(1)} mi` : ""}</em>}</span>
              </button>
            );
          })}
        </div>
      </section>

      {oneFree && (
        <section className="mOneFree" aria-labelledby="hOneT">
          <span className="mOneTag">One free thing today · £0</span>
          <h3 id="hOneT">{oneFree.title}</h3>
          <p>{oneFree.placeName}{oneFree.distanceMiles != null ? ` · ${oneFree.distanceMiles.toFixed(1)} mi` : ""} · {leftOf(oneFree, now)}</p>
          <div className="mOneAct">
            <a className="mOneBtn" href={`https://www.google.com/maps/dir/?api=1&destination=${oneFree.lat},${oneFree.lng}`} target="_blank" rel="noopener noreferrer">Directions <ArrowRight size={14} aria-hidden="true" /></a>
            {freePicks.length > 1 && <button type="button" className="mOneGhost" onClick={() => setFreeK(x => x + 1)}>Another one</button>}
          </div>
        </section>
      )}

      {more.length > 0 && <section className="mSec" aria-labelledby="hToday">
        <div className="mSecHead">
          <h3 id="hToday">More near {loc.label}</h3>
          <button type="button" className="mMore" onClick={() => navigate("/radar")}>See all <ArrowRight size={14} aria-hidden="true" /></button>
        </div>
        <div className="cardGrid">
          {more.map((i, k) => (
            <Card key={i.id} item={i} idx={k} now={now} art={arts.has(i.id)} saved={saved.ids.includes(i.id)} reported={reported.ids.includes(i.id)}
              onSave={() => saved.toggle(i.id)} onReport={() => { reported.add(i.id); report(i.id); }} />
          ))}
        </div>
      </section>}

      <section className="mSec" aria-label="Quick links">
        <div className="mQuickRow">
          <button type="button" className="mQuickBtn" onClick={() => navigate("/savings")}><PiggyBank size={15} aria-hidden="true" /> Money help</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/kids")}><Baby size={15} aria-hidden="true" /> Kids eat free</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/fuel")}><Fuel size={15} aria-hidden="true" /> Fuel prices</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/map")}><MapIcon size={15} aria-hidden="true" /> Map</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/saved")}><Bookmark size={15} aria-hidden="true" /> Saved</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/game")}><Gamepad2 size={15} aria-hidden="true" /> Radar Catch</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/online")}><Globe size={15} aria-hidden="true" /> Online</button>
        </div>
      </section>

      {detail && (
        <div className="hsWrap" role="dialog" aria-modal="true" aria-label={`Details: ${detail.title}`}>
          <button type="button" className="hsBack" aria-label="Close details" onClick={() => setDetail(null)} />
          <div className="hsSheet">
            <div className="hsBar"><span>Details</span><button type="button" className="hsClose" onClick={() => setDetail(null)}>Close</button></div>
            <Card key={detail.id} item={detail} now={now} startOpen saved={saved.ids.includes(detail.id)} reported={reported.ids.includes(detail.id)}
              onSave={() => saved.toggle(detail.id)} onReport={() => { reported.add(detail.id); report(detail.id); }} />
          </div>
        </div>
      )}

      <section className="mCities" aria-label="Browse by city">
        <span>Browse UK cities</span>
        <div>{CITIES.map(c => <a key={c.slug} href={`/${c.slug}`}>{c.name}</a>)}</div>
      </section>
    </div>
  );
}
