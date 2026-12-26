import { Say } from "./Say";
import { Row } from "./Row";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Globe, LocateFixed, Search, MessageCircle } from "lucide-react";
import { WHATSAPP } from "./channel";
import { Card } from "./Card";
import { Stop } from "./Slip";
import { CITIES } from "./cities";
import { type Parsed, daypart, getTaste, groupRepeats, matches, relax, score, spread } from "./smart";
import { Asked } from "./Asked";
import { doorOnly } from "./mind";
import { isShelf, type Hit, type SkyHour, answer, dayText, isWet, momentText, moments, nextGood, perHour, readAsk, scan, skyAt, skyText } from "./engine";
import { holidayNote } from "./today";
import { Deck } from "./Deck";
import { dayLine, lightAt, vibeFor } from "./season";
import { Horizon } from "./Horizon";
import { Leap } from "./Leap";
import { TimeDial } from "./TimeDial";
import { kindOf } from "./topics";
import { useOffers } from "./Pages";
import { type Item, type useLocation, cachedOnline, fetchOnline, isPastDated, isStanding, runsToday, loadStats, navigate, peekStats, report, useNow, useRadius, useReported, useSaved } from "./lib";
import { Go } from "./Go";
import { Dial, PriceRadar, SceneLayer, type Scene } from "./PriceRadar";
import { PICKS, pickHref, takeTurns } from "./choices";
import { forSome, freeForAll, priceTag } from "./priceTag";
import { codesOf, shelves, type Shelves } from "./steals";
import { street } from "./street";
import { Shelf, ShelfWait } from "./ShopWindow";
import { Newest } from "./Newest";
import { ShopRow } from "./ShopRow";

type Geo = ReturnType<typeof useLocation>;
type Stats = { total: number; online: number; local: number; lastChecked?: number | null; byCategory6?: Record<string, { local: number; online: number }> };
const placeChosen = () => { try { return !!localStorage.getItem("r4l_loc"); } catch { return false; } };

// Group duplicate titles per area and avoid repeating the same venue in the first Home cards.
function pickHomeCards(items: Item[], now: number): Item[] {
  const ok = items.filter(i => !i.online && !isPastDated(i, now) && runsToday(i, now) && i.endAt > now + 600 && !isShelf(i));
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
  const few = (i: Item) => group(i) || forSome(i); // under-2s, students and groups are few people: they never open the list
  return [...takeTurns(wide.filter(i => !few(i))), ...takeTurns(wide.filter(few))].slice(0, 8);
}

/** One shelf on Home, not three: the best as they always were, then what ends soon, nothing twice. Codes have their own topic, and their ticket would make the row taller. */
const oneShelf = (s: Shelves) => { const seen = new Set<number>(); return [...s.best, ...s.last.slice(0, 4)].filter(i => !seen.has(i.id) && !!seen.add(i.id)); };

// A shelf of swapped books is a nice find, not a headline: only real venues go on the radar.
const VENUE = /museum|galler|librar|garden|castle|abbey|cathedral|centre|palace|\bhall\b|\bhouse\b/i;

// What may stand on the radar: usable at that hour, for everybody, with a price that can be read at a glance. Best first, categories in turn.
function radarPicks(hits: Hit[], strict: boolean): Item[] {
  const first = pickBlips(hits, strict, !strict);
  // A quiet hour: offers with a condition may stand there too, the strip below says which.
  return strict && first.length < 6 ? [...first, ...pickBlips(hits, false, false).filter(i => !first.some(f => f.id === i.id))] : first;
}
function pickBlips(hits: Hit[], strict: boolean, asked: boolean): Item[] {
  const pic = (i: Item) => (i.ogImageUrl || i.imageUrl ? 1.5 : 0);
  const ok = hits.filter(({ item: i }) => (i.distanceMiles ?? 99) <= 25 && !isShelf(i) && !/\b(cocktails?|18\+)/i.test(i.title) && (asked || !forSome(i)) && !!priceTag(i.valueLabel, i.title)
    && (!strict || (freeForAll(i) && (!isStanding(i) || VENUE.test(i.placeName || i.title)))));
  return takeTurns(groupRepeats(ok.map(h => ({ h, s: h.score + pic(h.item) + (h.sure ? 2 : 0) })).sort((a, b) => b.s - a.s).map(x => x.h.item))).slice(0, 120);
}
/** Cards for an hour or a question: best first, one per place, kinds in turn. */
function hitCards(hits: Hit[], max: number): Item[] {
  const seen = new Set<string>(), out: Item[] = [];
  for (const i of groupRepeats(hits.map(h => h.item).filter(i => !isShelf(i)))) { const k = `${i.placeName}|${i.type === "events" ? i.title : ""}`.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(i); } }
  return takeTurns(out.slice(0, 60)).slice(0, max);
}
/** The hourly forecast for this area. Without it the radar works the same and says nothing about the weather. */
function useSky(lat: number, lng: number): SkyHour[] | null {
  const [sky, setSky] = useState<SkyHour[] | null>(null);
  useEffect(() => {
    let live = true; setSky(null);
    fetch(`/api/sky?lat=${lat.toFixed(1)}&lng=${lng.toFixed(1)}`).then(r => (r.ok ? (r.json() as Promise<{ hours?: SkyHour[] }>) : null)).then(d => { if (live && d?.hours?.length) setSky(d.hours); }).catch(() => { /* no forecast */ });
    return () => { live = false; };
  }, [lat, lng]);
  return sky;
}
const EXAMPLES = ["Kids tomorrow", "Indoors", "Museums this weekend", "Under £5 tonight", "Swimming", "Cinema", "Free outdoors", "Food tonight"];

export function HomePage({ geo, onMore }: { geo: Geo; onMore: () => void }) {
  const { loc, shareGps, lookupPostcode, setPlace, busy, error } = geo;
  const now = useNow();
  const [radius] = useRadius();
  const { items, err, retry } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: String(radius) }, `home,${loc.lat},${loc.lng},${radius}`);
  const [stats, setStats] = useState<Stats | null>(peekStats as () => Stats | null);
  useEffect(() => { void loadStats().then(d => { if (d) setStats(d as Stats); }); }, []);
  // The shop window: online offers and the shops around you, chosen again every five minutes at most.
  const [online, setOnline] = useState<Item[] | null>(cachedOnline), [noOnline, setNoOnline] = useState(false);
  useEffect(() => { fetchOnline().then(setOnline).catch(() => setNoOnline(true)); }, []);
  const saved = useSaved(), reported = useReported();
  const [detail, setDetail] = useState<Item | null>(null);
  // The guide says what this website is and how to use it. Whoever knows can put it away; "Guide" in More keeps it.
  const [intro, setIntro] = useState(() => { try { return localStorage.getItem("r4l_guide") !== "off"; } catch { return true; } });
  const [q, setQ] = useState(""), [turned, setTurned] = useState(0), [pc, setPc] = useState(""), [pick, setPick] = useState("all");
  // A first visit has no place yet: we ask for it before anything else and say which city is shown meanwhile.
  const [chosen, setChosen] = useState(placeChosen);
  useEffect(() => { setChosen(placeChosen()); }, [loc.lat, loc.lng]);

  // The same list the "Near you" page counts: inside the distance, not over, repeat stops combined.
  const near = useMemo(() => groupRepeats((items ?? []).filter(i => !i.online && (i.distanceMiles == null || i.distanceMiles <= radius) && !isPastDated(i, now))), [items, radius, now]);
  // The radar looks at one hour at a time. A question can turn the dial ("kids tomorrow"); the hand on the dial always wins afterwards.
  const tick = Math.floor(now / 300) * 300; // a fresh look every five minutes
  const sky = useSky(loc.lat, loc.lng);
  const ms = useMemo(() => moments(tick), [tick]);
  // Half a word is not a question yet: the radar answers when the typing pauses.
  const [slowQ, setSlowQ] = useState("");
  useEffect(() => { if (!q.trim()) { setSlowQ(""); return; } const t = setTimeout(() => setSlowQ(q), 380); return () => clearTimeout(t); }, [q]);
  const ask = useMemo(() => readAsk(slowQ, ms), [slowQ, ms]);
  const step = Math.min(turned, ms.length - 1);
  // While the dial is moving only the sky follows; the prices are read again when it rests, so they never flicker away.
  const [rest, setRest] = useState(0);
  useEffect(() => { if (rest === step) return; const t = setTimeout(() => setRest(step), 200); return () => clearTimeout(t); }, [step, rest]);
  const m = ms[Math.min(rest, ms.length - 1)], live = ms[step];
  const local = useMemo(() => (items ?? []).filter(i => !i.online), [items]);
  // The same figures as on the pages behind them: the codes for everybody, and the biggest cut read on a shop's own page.
  const codesN = useMemo(() => codesOf(online ?? [], tick).length, [online, tick]);
  const sales = useMemo(() => { const on = online ? street(online, tick).on : []; return { n: on.length, top: Math.max(0, ...on.filter(w => w.proof === "shop").map(w => w.pct ?? 0)) }; }, [online, tick]);
  const shelf = useMemo(() => (online ? shelves(online, local, tick) : null), [online, local, tick]);
  const typed = (v: string) => { setQ(v); if (!v.trim()) setTurned(0); };
  const lastQ = useRef("");
  useEffect(() => { if (slowQ === lastQ.current) return; lastQ.current = slowQ; const a = readAsk(slowQ, ms, local, kindOf); if (a?.step != null) setTurned(a.step); }, [slowQ, ms, local]);
  const counts = useMemo(() => (items ? perHour(local, ms, ask?.parsed, kindOf) : null), [items, local, ms, ask]);
  const light = lightAt(m.at, loc.lat, loc.lng), hour = skyAt(sky, live.at);
  const scene: Scene = { light: lightAt(live.at, loc.lat, loc.lng), fall: isWet(hour) ? (hour!.s ? "snow" : "rain") : null, lights: vibeFor(live.at) };
  const found0 = useMemo(() => answer(local.filter(i => (i.distanceMiles ?? 0) <= Math.max(radius, 10)), { at: m.at, now: tick, sky, taste: getTaste(), ask: ask?.parsed, kindText: kindOf, light }), [local, m, tick, sky, ask, radius, light]);
  const { hits, dropped } = found0, why = useMemo(() => new Map(hits.map(h => [h.item.id, h.why])), [hits]), unsure = useMemo(() => new Set(hits.filter(h => !h.sure).map(h => h.item.id)), [hits]);
  // The tile always speaks of this very hour, whatever the dial says.
  const money = stats?.byCategory6?.money, moneyN = money ? money.local + money.online : 0;
  const looking = !!ask || !m.now, soon = !looking && counts ? nextGood(counts) : null;
  const blips = useMemo(() => radarPicks(hits, !ask), [hits, ask]);
  const blipKey = `${loc.lat},${loc.lng},${blips.slice(0, 40).map(i => i.id).join()}`;
  // Late in the evening the radar would open on an empty dial. It then turns itself, once, to the next hour with something on, and the headline says which day that is.
  const helped = useRef(false);
  useEffect(() => { if (helped.current || !items || !counts) return; helped.current = true; if (!ask && turned === 0 && soon !== null && blips.length === 0) setTurned(soon); }, [items, counts, ask, turned, soon, blips]);
  // The clock ticks every 30 seconds; the radar is only drawn again when its offers or your place change.
  const shown = useRef<{ key: string; list: Item[] }>({ key: "", list: [] });
  if (shown.current.key !== blipKey) shown.current = { key: blipKey, list: blips };
  const options = useMemo(() => PICKS.filter(p => p.id === "all" || near.some(p.test)), [near]);
  const choice = options.find(p => p.id === pick) ?? PICKS[0];
  const found = useMemo(() => near.filter(choice.test), [near, choice]);
  const then = useMemo(() => (looking ? hitCards(hits, 8) : []), [looking, hits]), thenN = useMemo(() => (looking ? groupRepeats(hits.map(h => h.item)).length : 0), [looking, hits]);
  // Everything that fits the question, whatever the hour.
  const total = useMemo(() => (ask ? groupRepeats(local.filter(i => (i.distanceMiles ?? 0) <= Math.max(radius, 10) && !isPastDated(i, tick) && matches(i, ask.parsed, tick, kindOf(i)))).length : 0), [ask, local, radius, tick]);
  // The same question to everything that works from home or in any branch: "perfume" used to end in "no match near you" with four shops on the list.
  const wide = useMemo(() => { if (!ask || !online) return 0; const n = (p: Parsed) => online.filter(i => i.endAt > tick && matches(i, p, tick, kindOf(i))).length; return n(ask.asked) || relax(ask.asked).map(r => n(r.p)).find(x => x > 0) || 0; }, [ask, online, tick]);
  const ideas = useMemo(() => (items && chosen ? EXAMPLES.filter(e => { const a = readAsk(e, ms, local, kindOf)!; return scan(local, { at: ms[a.step ?? 0].at, now: tick, ask: a.parsed, kindText: kindOf }).length > 0; }).slice(0, 3) : []), [items, chosen, local, ms, tick]);
  const list = useMemo(() => {
    const l = pickHomeCards(found, now);
    // Whatever stands under "Today" must be usable today, so an empty day stays empty and says so.
    return l.length ? l : found.filter(i => runsToday(i, now)).slice(0, 8);
  }, [found, now]);

  useEffect(() => {
    if (!detail) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setDetail(null); };
    window.addEventListener("keydown", key);
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [detail]);
  const disc = useRef<HTMLDivElement>(null);
  const auto = useRef(false);
  useEffect(() => { // someone who already allowed location is not asked again
    if (auto.current || chosen || !navigator.permissions?.query) return;
    auto.current = true;
    navigator.permissions.query({ name: "geolocation" }).then(r => { if (r.state === "granted") shareGps(); }).catch(() => {});
  }, [chosen, shareGps]);

  const here = loc.label === "your location" ? "near you" : /\d/.test(loc.label) ? `near ${loc.label.replace(/ /g, "\u00a0")}` : `in ${loc.label}`;
  const mins = stats?.lastChecked ? Math.max(1, Math.round((now - stats.lastChecked) / 60)) : null;
  const card = (i: Item, k: number, open = false) => (open ? <Card key={i.id} item={i} idx={k} now={now} at={m.now ? undefined : m.at} reason={looking ? why.get(i.id)?.find(w => !/^(Open until|Check)/.test(w)) : undefined} startOpen={open} saved={saved.ids.includes(i.id)} reported={reported.ids.includes(i.id)} onSave={() => saved.toggle(i.id)} onReport={() => { reported.add(i.id); report(i.id); }} /> : <Stop key={i.id} item={i} now={now} from={loc} loose at={m.now ? undefined : m.at} reason={looking ? why.get(i.id)?.find(w => !/^(Open until|Check)/.test(w)) : undefined} saved={saved.ids.includes(i.id)} onSave={() => saved.toggle(i.id)} />);

  return (
    <div className="ho">
      {intro && <Leap onClose={() => { setIntro(false); try { localStorage.setItem("r4l_guide", "off"); } catch { /* private mode */ } }} />}
      <section className="hoTop">
        <Horizon vibe={scene.lights} fall={scene.fall} />
        <div className="hoAsk">
          <h1><Say>{chosen ? <>Free and cheap {here} {ms[step].day === 0 ? "today" : ms[step].day === 1 ? "tomorrow" : `on ${dayText(ms[step])}`}</> : <>Find what’s free and cheap near you</>}</Say></h1>
          {chosen && <p className="hoDay">{dayLine(tick, loc.lat, loc.lng)}</p>}
          {chosen ? (
<>
            <form className="hoFind" role="search" onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); disc.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }}>
              <Search size={20} aria-hidden="true" /><input aria-label="Ask the radar" placeholder="Ask: kids tomorrow, indoors" enterKeyHint="search" value={q} onChange={e => typed(e.target.value)} />
              {q ? <button type="button" onClick={() => typed("")}>Clear</button> : null}
            </form>
            {ask && <Asked p={ask.parsed} more={[hits.length > 0 && { to: `/radar?q=${encodeURIComponent(q.trim())}`, text: "All of them near you" }, wide > 0 && { to: `/online?q=${encodeURIComponent(q.trim())}`, text: `${wide} online or across the UK` }]} />}
            {ask ? <p className="hoRead" role="status">{ask.labels.length > 0 && <span>{ask.labels.map(l => <i key={l}>{l}</i>)}</span>}{hits.length === 0 ? counts?.some(n => n > 0) ? `Nothing at this hour. The bars below show when.` : doorOnly(ask.parsed) ? "" : wide ? "Nothing near you, but there is more above." : "We have nothing for this right now." : total > thenN && !dropped ? `${thenN} at this hour, ${total} in all` : `${thenN} found${dropped ? `, without “${dropped}”` : ""}`}</p>
              : ideas.length > 0 && <p className="hoIdeas">{ideas.map(e => <button key={e} type="button" onClick={() => typed(e)}>{e}</button>)}</p>}
          </>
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
        <div className="twHero">{online && <Newest items={online} mins={mins} now={tick} onOpen={setDetail} />}{shelf ? <Shelf id="twBest" title="Best offers right now" note="Each one checked on the shop’s own page." side={{ to: "/online", text: "See all" }} items={oneShelf(shelf)} now={now} onOpen={setDetail} /> : !noOnline && <ShelfWait title="Best offers right now" />}{online && <ShopRow items={online} now={tick} />}</div>
        <div className="hoScope" ref={disc}>
          {items === null && !err ? <div className="rx rxWait" role="status" aria-label="Looking around you"><div className="rxDisc"><span className="rxFace"><span className="rxBeam" /><Dial rings={[]} /></span></div></div> : shown.current.list.length === 0 ? <div className="rx rxNone"><div className={"rxDisc s-" + scene.light}><span className="rxFace"><SceneLayer s={scene} /><Dial rings={[]} /><i className="rxWave" /></span><p>{ask ? "Nothing for this at this hour" : "Little is open at this hour"}</p></div></div> : <PriceRadar key={blipKey} items={shown.current.list} why={why} scene={scene} unsure={unsure} asked={!!ask} lat={loc.lat} lng={loc.lng} me={loc.label === "your location" ? "You" : loc.label} now={now} onOpen={setDetail} />}
          {items !== null && <TimeDial ms={ms} counts={counts} step={step} sky={sky} onStep={setTurned} />}
          {soon !== null && counts && <button type="button" className="hoSoon" onClick={() => setTurned(soon)}><b>{counts[0] ? "It is quiet now." : "Nothing is open now."}</b> {momentText(ms[soon])}: {counts[soon]} to choose from<ChevronRight size={18} aria-hidden="true" /></button>}
        </div>
      </section>




      <section aria-labelledby="hoNear">
        <div className="hoHead"><h2 id="hoNear"><Say>{!looking ? `Today ${here}` : ask ? `Best match, ${momentText(m).toLowerCase()}` : `Near you, ${momentText(m).replace(/^(Today|Tomorrow|Tonight|Now)/, w => w.toLowerCase())}`}</Say></h2>{items !== null && <span>{looking ? `${thenN} to choose from${skyAt(sky, m.at) ? `, ${skyText(skyAt(sky, m.at))}` : ""}` : `${near.length} within ${radius} miles`}</span>}</div>
        {items === null && err && <div className="hrEmpty" role="alert"><p className="mNote">The offers did not load. Check your connection and try again.</p><button type="button" className="mQuickBtn" onClick={retry}>Try again</button></div>}
        {!m.now && holidayNote(m.at) && <p className="mNote">{holidayNote(m.at)!.day}. {holidayNote(m.at)!.text.replace("today", "that day")}</p>}
        {items !== null && near.length > 0 && !looking && <Row className="pk" label="What are you looking for?">
          {options.map(p => <button key={p.id} type="button" className={p.id === choice.id ? "on" : ""} aria-pressed={p.id === choice.id} onClick={() => setPick(p.id)}>{p.label}</button>)}
        </Row>}
        {items !== null && near.length === 0 && <div className="hrEmpty"><p className="mNote">Nothing on the radar within {radius} miles yet. These work anywhere in the UK.</p><button type="button" className="mQuickBtn" onClick={() => navigate("/online")}><Globe size={15} aria-hidden="true" /> See online offers</button></div>}
        {items !== null && near.length > 0 && !looking && list.length === 0 && <div className="hrEmpty"><p className="mNote">Nothing here is on today. Online offers still work.</p><button type="button" className="mQuickBtn" onClick={() => navigate("/online")}><Globe size={15} aria-hidden="true" /> See online offers</button></div>}
        <div className="cardGrid" key={looking ? "then" : choice.id}>{(ask ? then : looking ? then.slice(0, 4) : list.slice(0, 4)).map((i, k) => card(i, k))}</div>
        {looking && !ask && then.length > 4 && <Go to="/radar" go={navigate} className="hoAll">See everything near you<ChevronRight size={18} aria-hidden="true" /></Go>}
        {looking ? ask && hits.length > 0 && <Go to={`/radar?q=${encodeURIComponent(q.trim())}`} go={navigate} className="hoAll">Open the full list<ChevronRight size={18} aria-hidden="true" /></Go> : found.length > 0 && <Go to={pickHref(choice.id)} go={navigate} className="hoAll">See all {found.length}<ChevronRight size={18} aria-hidden="true" /></Go>}
      </section>

      <Deck loc={loc} now={tick} moneyN={moneyN} codesN={codesN} sales={sales} onMore={onMore} />
      {shelf && <a className="hoWa" href={WHATSAPP} target="_blank" rel="noopener noreferrer"><MessageCircle size={24} aria-hidden="true" /><span><b>Our best finds, on WhatsApp</b><small>Follow the channel with one tap. Leave any time.</small></span><ChevronRight size={18} aria-hidden="true" /></a>}

      <p className="hoTrust"><b>Free means £0.</b> If you have to buy something first, the card says so. Every offer shows the day it was last checked.</p>

      <nav className="hoCities" aria-label="Browse by city">{CITIES.map(c => <a key={c.slug} href={`/${c.slug}`}>{c.name}</a>)}</nav>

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
