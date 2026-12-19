import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BadgePercent, Baby, Bookmark, CalendarHeart, ChevronRight, Fuel, Globe, LayoutList, LocateFixed, PiggyBank, Search, SlidersHorizontal, Star, Store, Ticket, Utensils, MapPin, Gift } from "lucide-react";
import { Card, artIds } from "./Card";
import { CITIES } from "./cities";
import { CAT6_LIST, cat6Of, isFamilyItem, type Cat6 } from "./categories";
import { cleanTitle, daypart, getTaste, groupRepeats, score, spread } from "./smart";
import { useOffers } from "./Pages";
import { type Item, type useLocation, DEFAULT_LOC, effectiveType, isPastDated, loadStats, navigate, peekStats, report, useNow, useRadius, useReported, useSaved } from "./lib";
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


const XMAS = /christmas|xmas|festive|santa|carol|grotto|nativity|winter (market|wonderland|fair|lights)|light (trail|switch)|panto/i;

// Footer pages, grouped the same way as the footer, so every page is one tap from Home.
const ALL_PAGES: ReadonlyArray<readonly [string, ReadonlyArray<readonly [string, string, string]>]> = [
  ["Save money", [["/savings", "Money help", "Official help, checker first"], ["/money", "All money guides", "Plain-English guides"], ["/social-tariffs", "Social tariffs", "Cheaper bills, check first"], ["/free-help", "Free help", "Advice in person, free"], ["/january", "January Shield", "Beat the January squeeze"], ["/learn", "Learn and borrow", "Borrow, learn, repair"]]],
  ["Out and about", [["/free-day", "Your £0 day", "A whole day for £0"], ["/kids", "Kids eat free", "Conditions shown up front"], ["/map?layer=walks", "Walks", "Free routes near you"], ["/map?layer=dogs", "Dog friendly", "Places dogs are welcome"], ["/map?layer=foodbanks", "Food banks", "Food support, with dignity"], ["/game", "Radar Catch", "The game, points just for fun"]]],
  ["Stay in touch", [["/newsletter", "Weekly email", "One email, Fridays"], ["/alerts", "Alerts", "Only what you choose"], ["/ideas", "Ideas", "Tell us what to build"], ["/post", "Post a business offer", "Free to post, moderated"], ["/submit", "Add an offer", "Spotted something? Share it"]]],
  ["About", [["/about", "About", "Why Radar4Life exists"], ["/how-we-are-paid", "How we are paid", "Plain and honest"], ["/venues", "For venues", "Free, featured and spotlight"], ["/contact", "Contact", "Talk to a human"], ["/privacy", "Privacy", "No account, no tracking profile"], ["/terms", "Terms", "The short, fair version"]]],
];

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
  const freeK = 0;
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
  const [pure, setPure] = useState(false);
  const [q, setQ] = useState("");
  const [allOpen, setAllOpen] = useState(false);
  useEffect(() => {
    if (!detail) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setDetail(null); };
    window.addEventListener("keydown", key);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [detail]);
  const isPure = (i: Item) => effectiveType(i) === "free";
  const railItems = useMemo(() => (pure ? today.filter(isPure) : today).slice(0, 5), [today, pure]);
  const more = useMemo(() => (pure ? [] : today.slice(5)), [today, pure]);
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

  // Shortcut counts use the same list as the Radar: inside the radius, not past-dated, repeat stops combined. Nothing is filled in.
  const near = useMemo(() => groupRepeats((items ?? []).filter(i => !i.online && (i.distanceMiles == null || i.distanceMiles <= radius) && !isPastDated(i, now))), [items, radius, now]);
  const count = (f: (i: Item) => boolean) => near.filter(f).length;
  const season = useMemo(() => { const d = new Date(now * 1000), m = d.getUTCMonth() + 1, day = d.getUTCDate(); return (m === 11 && day >= 15) || m === 12; }, [now]);
  const shortcuts = useMemo(() => {
    const n = (c: Cat6) => count(i => cat6Of(i) === c);
    const mk = (id: string, label: string, Icon: typeof Star, to: string, nn: number | null, sub?: string) => ({ id, label, Icon, to, sub: sub ?? (nn == null ? "" : nn === 0 ? "none near you" : `${nn} near you`) });
    const money = stats?.byCategory6?.money; const moneyN = money ? money.local + money.online : null;
    return [
      mk("deals", "Deals", BadgePercent, "/radar?type=deals", count(i => i.type === "deals")),
      mk("family", "Family", Baby, "/radar?tag=family", count(isFamilyItem)),
      ...(season ? [mk("seasonal", "Seasonal", CalendarHeart, "/radar?q=christmas", count(i => XMAS.test(i.title)))] : [mk("shops", "Shops", Store, "/online?cat=shops", null, stats?.byCategory6?.shops ? `${stats.byCategory6.shops.online + stats.byCategory6.shops.local} online` : "")]),
      mk("tickets", "Tickets", Ticket, "/radar?cat=tickets", n("tickets")),
      mk("petrol", "Petrol", Fuel, "/fuel", null, stats?.forecourts ? `${stats.forecourts.toLocaleString("en-GB")} stations` : "cheapest nearby"),
      mk("places", "Places", MapPin, "/radar?cat=places", n("places")),
      mk("food", "Food", Utensils, "/radar?cat=food", n("food")),
      mk("money", "Money help", PiggyBank, "/savings", null, moneyN == null ? "" : `${moneyN.toLocaleString("en-GB")} online`),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [near, stats, season]);
  const savedCount = useSaved().ids.length;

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
            {items === null ? `Scanning ${loc.label}` : `${loc.label}${ago ? ` · ${fresh ? "checked" : "last checked"} ${agoText} ago` : ""}`}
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
        <h2 id="hTitle">{items === null || nearCount === 0 ? <>Free and cheap, <span>{fresh ? "checked today." : "checked often."}</span></> : <><span>{nearCount}</span> free &amp; cheap near you</>}</h2>
        {oneFree && (
          <button type="button" className="hv8One" onClick={() => setDetail(oneFree)}>
            <Star size={16} aria-hidden="true" />
            <span><b>One free thing today</b> · {oneFree.title}{oneFree.distanceMiles != null ? ` · ${oneFree.distanceMiles.toFixed(1)} mi` : ""}</span>
          </button>
        )}
        <form className="mSearch" onSubmit={scan}>
          <input id="hPc" aria-label="Your postcode" autoComplete="postal-code" placeholder="Enter UK postcode" value={pc} onChange={e => setPc(e.target.value)} />
          <button type="button" className="mLocBtn" onClick={gps} disabled={busy} aria-label="Use my location"><LocateFixed size={19} aria-hidden="true" /></button>
          <button type="submit" className="mGoBtn" disabled={busy}>Find <ArrowRight size={16} aria-hidden="true" /></button>
        </form>
        {error && <p className="hErr" role="alert">{error}</p>}
      </section>
      <p className="hStats"><b>{stats ? stats.total.toLocaleString("en-GB") : "–"}</b> live · <b>{stats ? stats.local.toLocaleString("en-GB") : "–"}</b> to visit · <b>{stats ? stats.online.toLocaleString("en-GB") : "–"}</b> online · No cookies</p>

      <form className="hv8Find" role="search" onSubmit={e => { e.preventDefault(); const sp = new URLSearchParams(); if (q.trim()) sp.set("q", q.trim()); if (pure) sp.set("free", "1"); const qs = sp.toString(); navigate(qs ? `/radar?${qs}` : "/radar"); }}>
        <label className="hv8Q"><Search size={17} aria-hidden="true" /><input aria-label="Search offers" placeholder="Search “free yoga”…" value={q} onChange={e => setQ(e.target.value)} /></label>
        <button type="submit" className="hv8FilterBtn"><SlidersHorizontal size={15} aria-hidden="true" /> Filter</button>
        <label className="hv8Pure"><input type="checkbox" role="switch" checked={pure} onChange={e => setPure(e.target.checked)} /><span className="hv8Sw" aria-hidden="true" /> £0 Pure free</label>
        <span className="hv8Chk">{fresh && ago ? `Checked ${agoText} ago` : "Checked often"} · no account needed</span>
      </form>

      <section className="mSec" aria-labelledby="hShort">
        <div className="mSecHead"><h3 id="hShort">Today’s shortcuts</h3></div>
        <div className="hv8Short">
          {shortcuts.map(c => (
            <button key={c.id} type="button" className="hv8Sc" data-sc={c.id} onClick={() => navigate(c.to)}>
              <span className="hv8ScIc"><c.Icon size={20} strokeWidth={2.2} aria-hidden="true" /></span>
              <b>{c.label}</b><small>{c.sub}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="mSec" aria-labelledby="hRail">
        <div className="mSecHead">
          <h3 id="hRail">Right now near {loc.label}</h3>
          <button type="button" className="mMore" onClick={() => navigate("/radar")}>See all <ArrowRight size={14} aria-hidden="true" /></button>
        </div>
        {items === null && <div className="hrRail hrSkel" aria-hidden="true"><i /><i /><i /></div>}
        {items !== null && railItems.length === 0 && <div className="hrEmpty"><p className="mNote">{pure ? `No £0 offers in the first picks near ${loc.label}. Switch off Pure free to see everything.` : `Nothing live near ${loc.label} right now. Browse the categories below, or see what is available online.`}</p><button type="button" className="mQuickBtn" onClick={() => navigate("/online")}><Globe size={15} aria-hidden="true" /> Online offers</button></div>}
        {railItems.length > 0 && <HomeRail items={railItems} now={now} onOpen={setDetail} />}
      </section>

      <section className="mSec" aria-labelledby="hCats">
        <div className="mSecHead">
          <h3 id="hCats">Browse all six categories</h3>
          <span className="hv8Basis">{nearCount} within {radius} mi</span>
        </div>
        <div className="hv8List">
          {!stats && CAT6_LIST.map(c => <span key={c.id} className="hv8Row hv8Skel" aria-hidden="true"><i /><b>&nbsp;</b></span>)}
          {stats && cats.map(c => {
            const st = CAT_STYLE[c.id];
            const sub = c.id === "money" ? `${c.total.toLocaleString("en-GB")} online` : c.local === 0 ? `${c.online.toLocaleString("en-GB")} online` : `${c.total.toLocaleString("en-GB")} live`;
            const ex = examples[c.id];
            return (
              <button key={c.id} type="button" className="hv8Row hcTile" data-cat={c.id} onClick={() => navigate(c.to)}>
                <span className="mCatIco"><st.Icon size={18} strokeWidth={2.3} aria-hidden="true" /></span>
                <span className="hv8Txt"><b>{st.label}</b>{ex && <em className="hcEx">{ex.title}{ex.online ? " · online" : ex.distanceMiles != null ? ` · ${ex.distanceMiles.toFixed(1)} mi` : ""}</em>}</span>
                <span className="hv8Count">{sub}</span><ChevronRight size={16} aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </section>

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

      <div className="hv8Duo">
        <button type="button" className="hv8Card" onClick={() => navigate("/saved")}><span className="hv8CIc"><Bookmark size={18} aria-hidden="true" /></span><b>Saved</b><small>{savedCount === 0 ? "Nothing saved yet" : `${savedCount} saved offer${savedCount === 1 ? "" : "s"}`}</small></button>
        <button type="button" className="hv8Card biz" onClick={() => navigate("/post")}><span className="hv8CIc"><Gift size={18} aria-hidden="true" /></span><b>For businesses</b><small>Post free, moderated</small></button>
      </div>
      <p className="hv8Trust"><b>Free means really free</b>: £0, no spend condition. Every card carries its checked date.</p>

      <section className="mSec" aria-labelledby="hAll">
        <div className="mSecHead"><h3 id="hAll">All pages</h3><span className="hv8Basis">Save money · Out and about · About</span></div>
        <button type="button" className="hv8AllBtn" aria-expanded={allOpen} aria-controls="hAllPanel" onClick={() => setAllOpen(o => !o)}>
          <span className="hv8CIc"><LayoutList size={18} aria-hidden="true" /></span>
          <span><b>Every page on Radar4Life</b><small>Guides, £0 day, kids eat free, weekly email, venues, privacy, grouped like the footer</small></span>
          <ChevronRight size={16} className={allOpen ? "hv8Open" : ""} aria-hidden="true" />
        </button>
        {allOpen && (
          <div id="hAllPanel" className="hv8AllPanel">
            {ALL_PAGES.map(([group, links]) => (
              <div key={group} className="hv8Grp"><h4>{group}</h4>
                {links.map(([to, name, sub]) => <button key={to} type="button" onClick={() => navigate(to)}><span><b>{name}</b><small>{sub}</small></span><ChevronRight size={15} aria-hidden="true" /></button>)}
              </div>
            ))}
          </div>
        )}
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
