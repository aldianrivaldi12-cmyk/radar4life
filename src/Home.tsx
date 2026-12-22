import { useEffect, useMemo, useRef, useState } from "react";
import { Baby, ChevronRight, Fuel, Globe, LocateFixed, PiggyBank, Search, Tag, CalendarHeart } from "lucide-react";
import { Card } from "./Card";
import { CITIES } from "./cities";
import { cat6Of, type Cat6 } from "./categories";
import { daypart, getTaste, groupRepeats, score, spread } from "./smart";
import { useOffers } from "./Pages";
import { type Item, type useLocation, isPastDated, isStanding, runsToday, loadStats, navigate, peekStats, report, useNow, useRadius, useReported, useSaved } from "./lib";
import { openState } from "./hours";
import { Go } from "./Go";
import { BigFind } from "./BigFind";
import { PICKS, pickHref, takeTurns } from "./choices";
import { freeForAll, priceTag } from "./priceTag";
import { KID_DEALS, onDay, ukDate } from "./kids";
import { STRIP_OVER, gap, split, startOf } from "./sales";

type Geo = ReturnType<typeof useLocation>;
type Stats = { total: number; online: number; local: number; lastChecked?: number | null; byCategory6?: Record<string, { local: number; online: number }> };
const placeChosen = () => { try { return !!localStorage.getItem("r4l_loc"); } catch { return false; } };

// Book swap boxes and phone-box libraries stay findable on Radar/Map, but should not crowd out the front page.
const SHELF = /book ?(swap|exchange|share)|little (free )?library|telephone box|phone box|book box|phone ?books?|book transformer|\bexchange$|'s library$/i;

// Group duplicate titles per area and avoid repeating the same venue in the first Home cards.
function pickHomeCards(items: Item[], now: number): Item[] {
  const ok = items.filter(i => !i.online && !isPastDated(i, now) && runsToday(i, now) && i.endAt > now + 600 && !SHELF.test(`${i.title} ${i.placeName}`));
  const grouped = groupRepeats(ok);
  const taste = getTaste(), lift = daypart(now).lift;
  const ranked = grouped.map(i => [i, score(i, now, taste, lift)] as const).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const seenTitle = new Set<string>(), seenPlace = new Set<string>();
  const unique: Item[] = [];
  for (const i of ranked) {
    const tk = i.title.toLowerCase();
    const pk = (i.placeName || "").trim().toLowerCase();
    if (seenTitle.has(tk)) continue;
    if (pk && seenPlace.has(pk)) continue;
    seenTitle.add(tk);
    if (pk) seenPlace.add(pk);
    unique.push(i);
  }
  const wide = spread(unique), group = (i: Item) => /\bgroups?\b/i.test(i.title); // group bookings suit few people, so they come last
  return takeTurns([...wide.filter(i => !group(i)), ...wide.filter(group)]).slice(0, 8);
}

// A shelf of swapped books is a nice find, not a headline: only real venues are shown big.
const VENUE = /museum|galler|librar|garden|castle|abbey|cathedral|centre|palace|\bhall\b|\bhouse\b/i;

// The five finds shown big: one per category, never led by food, places with a real photo first.
function pickSpotlight(items: Item[], now: number): Item[] {
  const taste = getTaste(), lift = daypart(now).lift;
  const ok = groupRepeats(items.filter(i => !i.online && !isPastDated(i, now) && runsToday(i, now) && i.endAt > now + 3600 && (i.distanceMiles ?? 99) <= 10
    && openState(i.hours, now)?.open !== false && !SHELF.test(`${i.title} ${i.placeName}`) && !!priceTag(i.valueLabel, i.title) && freeForAll(i) && (!isStanding(i) || VENUE.test(i.placeName || i.title))))
    .map(i => [i, score(i, now, taste, lift)] as const).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const by = new Map<Cat6, Item[]>();
  for (const i of ok) { const c = cat6Of(i), l = by.get(c) ?? []; if (l.length < 10) { l.push(i); by.set(c, l); } }
  const pic = (i: Item) => (i.ogImageUrl || i.imageUrl ? 1 : 0);
  const out: Item[] = [], used = new Set<string>();
  for (let round = 0; round < 3 && out.length < 5; round++) for (const [c, l] of by) {
    if (out.length >= 5 || (c === "food" && round > 0)) continue;
    const next = [...l].sort((a, b) => pic(b) - pic(a)).find(i => !out.includes(i) && !used.has(i.placeName || i.title));
    if (next) { out.push(next); used.add(next.placeName || next.title); }
  }
  const last = (i: Item) => (cat6Of(i) === "food" ? 2 : 0) + (isStanding(i) ? 0.5 : 0) - pic(i);
  return out.sort((a, b) => last(a) - last(b));
}

type Pump = { pence: number; brand?: string; name: string; miles?: number };
const CHAINS = /\b(asda|tesco|sainsbury'?s?|morrisons|shell|bp|esso|texaco|jet|gulf|costco|murco|applegreen|harvest energy|co-?op)\b/i;
const pumpName = (p: Pump) => { const m = CHAINS.exec(`${p.brand ?? ""} ${p.name}`)?.[0]; const s = (m ?? p.brand ?? p.name).toLowerCase(); return s === "bp" ? "BP" : s.replace(/(^|\s)\w/g, c => c.toUpperCase()); };

/** Six doors that already hold an answer: today's cheapest pump open to everyone (Costco needs a membership), how many sales are on. A door without a figure says what is behind it. */
function Doors({ geo, stats, now }: { geo: Geo; stats: Stats | null; now: number }) {
  const { loc } = geo;
  const [pump, setPump] = useState<Pump | null>(null);
  useEffect(() => {
    let live = true; setPump(null);
    fetch(`/api/fuel?lat=${loc.lat}&lng=${loc.lng}&fuel=e10&radius=8`).then(r => (r.ok ? r.json() : null)).then((d: { stations?: Pump[] } | null) => { const s = d?.stations?.find(x => !/costco/i.test(`${x.brand ?? ""} ${x.name}`)); if (live && s) setPump(s); }).catch(() => { /* the door then opens the full page */ });
    return () => { live = false; };
  }, [loc.lat, loc.lng]);
  const today = ukDate(now * 1000), kidsN = new Set(KID_DEALS.filter(d => onDay(d, today)).map(d => d.place)).size;
  const sale = split(now), nx = sale.next.find(s => !s.dayOnly), g = nx ? gap(startOf(nx) - now) : null;
  const money = stats?.byCategory6?.money, moneyN = money ? money.local + money.online : 0;
  const rows: [string, typeof Fuel, string, string, string, string][] = [
    ["/fuel", Fuel, "fuel", "Cheap petrol", pump ? `${pump.pence.toFixed(1)}p` : "", pump ? `${pumpName(pump)}${pump.miles != null ? `, ${pump.miles.toFixed(1)} miles` : ""}` : "Official prices near you"],
    ...(now < STRIP_OVER ? [["/sales", Tag, "sale", "Winter sales", `${sale.live.length} on now`, nx && g ? `${nx.shop} in ${g[0][0]} ${g[0][1]}` : "Shop by shop"] as [string, typeof Fuel, string, string, string, string]] : []),
    ["/kids", Baby, "kids", "Kids eat free", kidsN ? `${kidsN} chains` : "", kidsN ? "Taking part today" : "Which places, which days"],
    ["/free-day", CalendarHeart, "day", "A day out for", "£0", "We plan it for you"],
    ["/savings", PiggyBank, "money", "Money help", moneyN ? `${moneyN} ways` : "", "Bills, grants, discounts"],
    ["/online", Globe, "net", "Online offers", stats ? String(stats.online) : "", "Codes, samples, sales"],
  ];
  return <div className="hoDoors">{rows.map(([to, Icon, id, name, big, line]) => (
    <Go key={to} to={to} go={navigate} data-d={id}><Icon size={22} aria-hidden="true" /><b>{name}</b>{big && <strong>{big}</strong>}<small>{line}</small></Go>
  ))}</div>;
}

export function HomePage({ geo }: { geo: Geo }) {
  const { loc, shareGps, lookupPostcode, setPlace, busy, error } = geo;
  const now = useNow();
  const [radius] = useRadius();
  const { items, err, retry } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: String(radius) }, `home,${loc.lat},${loc.lng},${radius}`);
  const [stats, setStats] = useState<Stats | null>(peekStats as () => Stats | null);
  useEffect(() => { void loadStats().then(d => { if (d) setStats(d as Stats); }); }, []);
  const saved = useSaved(), reported = useReported();
  const [detail, setDetail] = useState<Item | null>(null);
  const [q, setQ] = useState(""), [pc, setPc] = useState(""), [pick, setPick] = useState("all");
  // A first visit has no place yet: we ask for it before anything else and say which city is shown meanwhile.
  const [chosen, setChosen] = useState(placeChosen);
  useEffect(() => { setChosen(placeChosen()); }, [loc.lat, loc.lng]);

  // The same list the "Near you" page counts: inside the distance, not over, repeat stops combined.
  const near = useMemo(() => groupRepeats((items ?? []).filter(i => !i.online && (i.distanceMiles == null || i.distanceMiles <= radius) && !isPastDated(i, now))), [items, radius, now]);
  const spot = useMemo(() => pickSpotlight(items ?? [], now), [items, now]);
  const spotKey = spot.map(i => i.id).join();
  // The clock ticks every 30 seconds; the big card only changes when its offers do.
  const shown = useRef<{ key: string; list: Item[] }>({ key: "", list: [] });
  if (shown.current.key !== spotKey) shown.current = { key: spotKey, list: spot };
  const options = useMemo(() => PICKS.filter(p => p.id === "all" || near.some(p.test)), [near]);
  const choice = options.find(p => p.id === pick) ?? PICKS[0];
  const found = useMemo(() => near.filter(choice.test), [near, choice]);
  const list = useMemo(() => {
    // The big card already shows its five, so they are taken out before the eight are chosen, not after.
    const l = pickHomeCards(choice.id === "all" ? found.filter(i => !spot.some(s => s.id === i.id)) : found, now);
    // Whatever stands under "Today" must be usable today, so an empty day stays empty and says so.
    return l.length ? l : found.filter(i => runsToday(i, now)).slice(0, 8);
  }, [found, choice, now, spot]);

  useEffect(() => {
    if (!detail) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setDetail(null); };
    window.addEventListener("keydown", key);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [detail]);
  const auto = useRef(false);
  useEffect(() => { // someone who already allowed location is not asked again
    if (auto.current || chosen || !navigator.permissions?.query) return;
    auto.current = true;
    navigator.permissions.query({ name: "geolocation" }).then(r => { if (r.state === "granted") shareGps(); }).catch(() => {});
  }, [chosen, shareGps]);

  const here = loc.label === "your location" ? "near you" : /\d/.test(loc.label) ? `near ${loc.label}` : `in ${loc.label}`;
  const mins = stats?.lastChecked ? Math.max(1, Math.round((now - stats.lastChecked) / 60)) : null;
  const card = (i: Item, k: number, open = false) => <Card key={i.id} item={i} idx={k} now={now} startOpen={open} saved={saved.ids.includes(i.id)} reported={reported.ids.includes(i.id)} onSave={() => saved.toggle(i.id)} onReport={() => { reported.add(i.id); report(i.id); }} />;

  return (
    <div className="ho">
      <section className="hoTop">
        <div className="hoAsk">
          <h1>{chosen ? <>Free and cheap {here} today</> : <>Find what’s free and cheap near you</>}</h1>
          {chosen ? (
            <form className="hoFind" role="search" onSubmit={e => { e.preventDefault(); navigate(q.trim() ? `/radar?q=${encodeURIComponent(q.trim())}` : "/radar"); }}>
              <Search size={20} aria-hidden="true" /><input aria-label="Search offers" placeholder="Try swimming or museum" enterKeyHint="search" value={q} onChange={e => setQ(e.target.value)} /><button type="submit">Search</button>
            </form>
          ) : <>
            <form className="hoFind" onSubmit={e => { e.preventDefault(); if (pc.trim()) void lookupPostcode(pc.trim()); }}>
              <input aria-label="Your postcode" placeholder="Your postcode" autoComplete="postal-code" enterKeyHint="go" value={pc} onChange={e => setPc(e.target.value)} /><button type="submit" disabled={busy || !pc.trim()}>{busy ? "Looking…" : "Show me"}</button>
            </form>
            <div className="hoPlaces"><button type="button" className="gps" onClick={shareGps} disabled={busy}><LocateFixed size={16} aria-hidden="true" /> Use my location</button>
              {CITIES.map(c => <button key={c.slug} type="button" onClick={() => setPlace(c.lat, c.lng, c.name)}>{c.name}</button>)}</div>
            <p className="hoMean">Showing {loc.label} until you choose.</p>
          </>}
          {error && <p className="err" role="alert">{error}</p>}
        </div>
        {items === null && !err ? <div className="bfind spWait" role="status" aria-label="Loading"><i /></div> : <BigFind key={spotKey} items={shown.current.list} now={now} onOpen={setDetail} />}
      </section>

      <Doors geo={geo} stats={stats} now={now} />

      <section aria-labelledby="hoNear">
        <div className="hoHead"><h2 id="hoNear">Today {here}</h2>{items !== null && <span>{near.length} within {radius} miles</span>}</div>
        {items === null && err && <div className="hrEmpty" role="alert"><p className="mNote">The offers did not load. Check your connection and try again.</p><button type="button" className="mQuickBtn" onClick={retry}>Try again</button></div>}
        {items !== null && near.length > 0 && <div className="pk" role="group" aria-label="What are you looking for?">
          {options.map(p => <button key={p.id} type="button" className={p.id === choice.id ? "on" : ""} aria-pressed={p.id === choice.id} onClick={() => setPick(p.id)}>{p.label}</button>)}
        </div>}
        {items !== null && near.length === 0 && <div className="hrEmpty"><p className="mNote">Nothing on the radar within {radius} miles yet. These work anywhere in the UK.</p><button type="button" className="mQuickBtn" onClick={() => navigate("/online")}><Globe size={15} aria-hidden="true" /> See online offers</button></div>}
        {items !== null && near.length > 0 && list.length === 0 && <div className="hrEmpty"><p className="mNote">Nothing here is on today. Online offers still work.</p><button type="button" className="mQuickBtn" onClick={() => navigate("/online")}><Globe size={15} aria-hidden="true" /> See online offers</button></div>}
        <div className="cardGrid" key={choice.id}>{list.map((i, k) => card(i, k))}</div>
        {found.length > 0 && <Go to={pickHref(choice.id)} go={navigate} className="hoAll">See all {found.length}<ChevronRight size={18} aria-hidden="true" /></Go>}
      </section>

      <p className="hoTrust"><b>Free means £0.</b> If you have to buy something first, the card says so. {mins != null && mins < 1440 ? `Last checked ${mins < 60 ? `${mins} min` : `${Math.round(mins / 60)} h`} ago.` : "Every card shows when we checked it."}</p>

      <section className="mCities" aria-label="Browse by city">
        <span>Other cities</span>
        <div>{CITIES.map(c => <a key={c.slug} href={`/${c.slug}`}>{c.name}</a>)}</div>
      </section>

      {detail && (
        <div className="hsWrap" role="dialog" aria-modal="true" aria-label={`Details: ${detail.title}`}>
          <button type="button" className="hsBack" aria-label="Close details" onClick={() => setDetail(null)} />
          <div className="hsSheet">
            <div className="hsBar"><span>Details</span><button type="button" className="hsClose" onClick={() => setDetail(null)}>Close</button></div>
            {card(detail, 0, true)}
          </div>
        </div>
      )}
    </div>
  );
}
