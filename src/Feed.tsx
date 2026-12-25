import { Word } from "./Word";
import { Say } from "./Say";
import { Row } from "./Row";
import { atPlace } from "./where";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowBigDown, ArrowBigUp, ArrowUpDown, Bookmark, Check, ChevronRight, Clock, ExternalLink, Flag, Fuel, MapPin, MessageCircle, Navigation, PiggyBank, Plus, Share, X } from "lucide-react";
import { CAT_STYLE } from "./catStyle";
import { cat6Of } from "./categories";
import { Go } from "./Go";
import { Horizon } from "./Horizon";
import { TagText } from "./PriceTile";
import { priceTag, shortTitle } from "./priceTag";
import { venueHours } from "./engine";
import { SORTS, type Sort, addedSince, decks as decksOf, feedItems, lastChance, rank, shortDate, topicsFor, whenLine } from "./feed";
import { answersOf, askOf, threadKey, threadPath, weekKey } from "./talk";
import { vibeFor } from "./season";
import { bump, getTaste } from "./smart";
import { type Item, type useLocation, cachedItems, cachedOnline, confirmValid, deviceId, effectiveType, fetchItems, fetchOnline, formatAgo, formatCheckedDate, heatOf, heatVote, isStanding, myHeat, navigate, officialEnd, report, shareLink, trackOut, useConfirmed, useNow, useReported, useSaved } from "./lib";
import { Poster } from "./Poster";
import type { LatLng } from "./radar";
import { Stories, StoryRow } from "./Stories";
import "./feed.css";

type Geo = ReturnType<typeof useLocation>;
type Talk = Record<string, number>;
const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

const FEED_MILES = 25;
const paramsOf = (geo: Geo) => ({ lat: String(geo.loc.lat), lng: String(geo.loc.lng), radius: String(FEED_MILES) });
export function prefetchFeed(lat: number, lng: number) { const p = { lat: String(lat), lng: String(lng), radius: String(FEED_MILES) }; if (!cachedItems(p)) fetchItems(p).catch(() => { /* loads again when opened */ }); if (!cachedOnline()) fetchOnline().catch(() => { /* same */ }); }
/** Everything near this place plus the online offers. What we already hold shows at once; one source failing does not empty the Feed. */
function useAll(geo: Geo) {
  const { lat, lng } = geo.loc, p = useMemo(() => paramsOf({ loc: { lat, lng } } as Geo), [lat, lng]);
  const [local, setLocal] = useState<Item[] | null>(() => cachedItems(p)), [online, setOnline] = useState<Item[] | null>(cachedOnline), [err, setErr] = useState(false), [go, setGo] = useState(0);
  useEffect(() => {
    let live = true; setLocal(cachedItems(p)); setErr(false);
    fetchItems(p).then(x => { if (live) setLocal(x); }).catch(() => { if (live) { setErr(true); setLocal(v => v ?? []); } });
    fetchOnline().then(x => { if (live) setOnline(x); }).catch(() => { if (live) setOnline(v => v ?? []); });
    return () => { live = false; };
  }, [p, go]);
  return { local, online, err, retry: () => setGo(n => n + 1) };
}
let talkHold: Talk = {}, pollHold: number[] = [0, 0, 0, 0];
function useTalk() {
  const [talk, setTalk] = useState<Talk>(talkHold);
  useEffect(() => { let live = true; fetch("/api/feed/talk").then(r => (r.ok ? r.json() : null)).then((d: { talk?: Talk; poll?: number[] } | null) => { if (d?.poll?.length === 4) { pollHold = d.poll; window.dispatchEvent(new Event("r4l-poll")); } if (d?.talk) { talkHold = d.talk; if (live) setTalk(d.talk); } }).catch(() => { /* counts are extra */ }); return () => { live = false; }; }, []);
  return talk;
}

const siteOf = (i: Item) => i.website ?? (i.sourceUrl && !/openstreetmap\.org/.test(i.sourceUrl) ? i.sourceUrl : null);
const mapsTo = (i: Item) => `https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`;
/** "British Museum" by British Museum says one thing twice: then the kind of place stands on top. */
const byOf = (i: Item) => { const p = (i.placeName || "").split(",")[0]; return shortTitle(i).toLowerCase() === p.toLowerCase() ? CAT_STYLE[cat6Of(i)].label : p; };
const whereOf = (i: Item) => (i.online ? (atPlace(i) ? "In shops, all UK" : "Online, all UK") : i.distanceMiles != null ? `${i.distanceMiles.toFixed(1)} mi` : i.postcode);
const share = async (title: string, path: string) => shareLink({ title, text: title, url: `${window.location.origin}${path}?s=share` });

/** Up, down, and the balance once somebody has voted. A post nobody voted on says "Like", not a lonely zero. */
function Votes({ item }: { item: Item }) {
  const [v, setV] = useState({ n: heatOf(item), mine: myHeat(item.id) as 0 | 1 | -1 });
  const cast = async (x: 1 | -1) => {
    const was = v, mine = (v.mine === x ? 0 : x) as 0 | 1 | -1;
    setV({ n: v.n - v.mine + mine, mine }); if (mine === 1) bump(item.category, 2);
    const r = await heatVote(item.id, x); if (r) setV({ n: r.hot - r.cold, mine: r.mine }); else setV(was);
  };
  return (
    <span className={"fxVote" + (v.mine === 1 ? " up" : v.mine === -1 ? " dn" : "")} role="group" aria-label="Your vote">
      <button type="button" aria-pressed={v.mine === 1} aria-label="Like this" onClick={() => cast(1)}><ArrowBigUp size={21} fill={v.mine === 1 ? "currentColor" : "none"} aria-hidden="true" /><b>{v.n === 0 ? "Like" : v.n}</b></button>
      <button type="button" aria-pressed={v.mine === -1} aria-label="Not for me" onClick={() => cast(-1)}><ArrowBigDown size={21} fill={v.mine === -1 ? "currentColor" : "none"} aria-hidden="true" /></button>
    </span>
  );
}
function ShareBtn({ title, path, label }: { title: string; path: string; label?: string }) {
  const [said, setSaid] = useState("");
  return <button type="button" className="fxBtn" aria-label="Share" onClick={async () => { const r = await share(title, path); if (r === "copied") { setSaid("Copied"); setTimeout(() => setSaid(""), 2000); } }}><Share size={18} aria-hidden="true" />{(said || label) && <span>{said || label}</span>}</button>;
}
function Face({ item }: { item: Item }) {
  const [bad, setBad] = useState(false), c = cat6Of(item), I = CAT_STYLE[c].Icon, src = item.logoUrl ?? (item.brandDomain ? `/api/brand/${item.brandDomain}` : null);
  return <span className="fxFace" data-c={c} aria-hidden="true">{src && !bad ? <img src={src} alt="" loading="lazy" onError={() => setBad(true)} /> : <I size={18} strokeWidth={2.2} />}</span>;
}
function Price({ item }: { item: Item }) {
  const t = priceTag(item.valueLabel, item.title);
  return t ? <span className={"fxPrice k-" + effectiveType(item)}><TagText t={t} /></span> : null;
}
const hasPic = (i: Item) => !!(i.ogImageUrl || i.imageUrl);
function Pic({ item, end, big, me, poster, bad, onBad }: { item: Item; end: string | null; big?: boolean; me: LatLng; poster?: boolean; bad: boolean; onBad: () => void }) {
  const src = item.ogImageUrl || item.imageUrl;
  if (!src || bad) return poster || bad ? <Poster item={item} me={me} end={end} big={big} /> : null;
  return <span className={"fxPic" + (big ? " big" : "")}><img src={src} alt="" loading={big ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" onError={onBad} />{end && <i>{end}</i>}</span>;
}
const endOf = (i: Item, w: string | undefined) => { const e = i.officialEndAt; return e && !isStanding(i) && e - i.startAt > 14 * 3600 && !/^(Until|Last day|Ends)/.test(w ?? "") && e - Date.now() / 1000 < 60 * 86400 ? `Until ${shortDate(e)}` : null; };

function Post({ item, me, poster, now, vh, fresh, talk, saved, onSave }: { item: Item; me: LatLng; /** no photo: draw the price large */ poster?: boolean; now: number; vh: Map<string, string>; fresh: boolean; talk: number; saved: boolean; onSave: () => void }) {
  const [bad, setBad] = useState(false), when = whenLine(item, now, vh), key = `item:${item.id}`, path = threadPath(key), open = () => { keep(); navigate(path); };
  return (
    <article className="fxPost" data-key={key}>
      <a className="fxMain" href={path} onClick={e => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); open(); }}>
        <span className="fxBy"><Face item={item} /><span><b>{byOf(item)}</b><small>{whereOf(item)}{item.affiliate || item.sponsored ? <em>Ad</em> : null}</small></span>{fresh && <i className="fxNew">New</i>}</span>
        <span className="fxLine"><span><strong>{shortTitle(item)}</strong>{when && <span className={"fxWhen t-" + when.tone}><Clock size={14} aria-hidden="true" />{when.text}</span>}</span>{!poster && !bad && <Price item={item} />}</span>
        <Pic item={item} end={endOf(item, when?.text)} me={me} poster={poster} bad={bad} onBad={() => setBad(true)} />
      </a>
      <footer>
        <Votes item={item} />
        <button type="button" className="fxBtn" aria-label={talk ? `${talk} comments` : "Comment"} onClick={open}><MessageCircle size={18} aria-hidden="true" /><span>{talk || "Comment"}</span></button>
        <ShareBtn title={`${item.title}, ${(item.placeName || "").split(",")[0]}`} path={path} />
        <button type="button" className={"fxBtn" + (saved ? " on" : "")} aria-pressed={saved} aria-label={saved ? "Remove from saved" : "Save"} onClick={onSave}><Bookmark size={18} fill={saved ? "currentColor" : "none"} aria-hidden="true" /></button>
      </footer>
    </article>
  );
}

// ---------- posts we write from our own data ----------
/** The weekly question in one tap. What others said shows after you have answered, so nobody is steered. */
function Poll({ week }: { week: string }) {
  const [mine, setMine] = useState(() => read<Record<string, number>>("r4l_poll", {})[week] ?? 0), [n, setN] = useState(pollHold), [bad, setBad] = useState(false), all = n.reduce((x, y) => x + y, 0);
  useEffect(() => { const on = () => setN(pollHold); window.addEventListener("r4l-poll", on); return () => window.removeEventListener("r4l-poll", on); }, []);
  const pick = async (v: number) => {
    const was = mine; if (was === v) return; setBad(false); setMine(v);
    try {
      const r = await fetch("/api/feed/poll", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ week, v, deviceId: deviceId() }) }), d = (await r.json()) as { poll?: number[] };
      if (!r.ok || !d.poll) throw new Error(); pollHold = d.poll; write("r4l_poll", { ...read<Record<string, number>>("r4l_poll", {}), [week]: v }); window.dispatchEvent(new Event("r4l-poll"));
    } catch { setMine(was); setBad(true); }
  };
  return (
    <div className={"fxPoll" + (mine ? " done" : "")} role="group" aria-label={askOf(week)}>
      {answersOf(week).map((t, k) => { const pc = all ? Math.round((n[k] / all) * 100) : 0; return <button key={t} type="button" aria-pressed={mine === k + 1} onClick={() => pick(k + 1)}>{mine > 0 && all > 0 && <i style={{ width: `${pc}%` }} />}<span>{t}{mine === k + 1 && <Check size={17} aria-hidden="true" />}</span>{mine > 0 && all > 0 && <b>{pc}%</b>}</button>; })}
      <small role="status">{bad ? "That did not count. Tap again." : mine && all ? `${all} ${all === 1 ? "answer" : "answers"} so far. Tap another to change yours.` : "One tap. No sign-up."}</small>
    </div>
  );
}
function TalkPost({ now, n }: { now: number; n: number }) {
  const key = weekKey(now), path = threadPath("talk:" + key);
  return (
    <section className="fxTalk">
      <span className="fxTag"><MessageCircle size={16} aria-hidden="true" />This week’s question</span>
      <strong>{askOf(key)}</strong>
      <Poll week={key} />
      <Go to={path} go={p => { keep(); navigate(p); }} className="fxSay">{n ? `Read ${n} ${n === 1 ? "comment" : "comments"}` : "Tell us more in a comment"}<ChevronRight size={18} aria-hidden="true" /></Go>
    </section>
  );
}
type Pump = { pence: number; brand?: string; name: string; miles?: number };
function PumpPost({ geo }: { geo: Geo }) {
  const { lat, lng } = geo.loc, [s, setS] = useState<Pump[]>([]);
  useEffect(() => { let live = true; setS([]); fetch(`/api/fuel?lat=${lat}&lng=${lng}&fuel=e10&radius=8`).then(r => (r.ok ? r.json() : null)).then((d: { stations?: Pump[] } | null) => { if (live && d?.stations) setS(d.stations.filter(x => !/costco/i.test(`${x.brand ?? ""} ${x.name}`)).slice(0, 3)); }).catch(() => { /* the post stays away */ }); return () => { live = false; }; }, [lat, lng]);
  if (s.length < 3) return null;
  return (
    <Go to="/fuel" go={p => { keep(); navigate(p); }} className="fxList">
      <span className="fxTag"><Fuel size={16} aria-hidden="true" />Cheapest petrol near you</span>
      <ul>{s.map((x, k) => <li key={k}><b>{x.pence.toFixed(1)}p</b><span>{(x.brand || x.name).toLowerCase().replace(/(^|[\s-])\w/g, c => c.toUpperCase()).replace(/^Bp\b/, "BP")}</span><small>{x.miles != null ? `${x.miles.toFixed(1)} mi` : ""}</small></li>)}</ul>
      <span className="fxSay">All prices<ChevronRight size={18} aria-hidden="true" /></span>
    </Go>
  );
}
function GoingPost({ items, now }: { items: Item[]; now: number }) {
  return (
    <div className="fxList">
      <span className="fxTag"><Clock size={16} aria-hidden="true" />Gone after tomorrow</span>
      <ul>{items.slice(0, 4).map(i => <li key={i.id}><Go to={threadPath(`item:${i.id}`)} go={p => { keep(); navigate(p); }}><span><b>{i.title}</b><small>{i.placeName.split(",")[0]}, {whenLine(i, now)?.text.toLowerCase()}</small></span><ChevronRight size={18} aria-hidden="true" /></Go></li>)}</ul>
    </div>
  );
}
const AddPost = () => (
  <div className="fxAdd"><span><strong>Seen something free or cheap?</strong><small>Send it in. We check it, then it joins the Feed.</small></span><Go to="/submit" go={navigate}><Plus size={18} aria-hidden="true" />Add a find</Go></div>
);
const MoneyPost = () => (
  <div className="fxAdd"><span><strong>Pay less on your bills</strong><small>Broadband, water, council tax and grants, from the official pages.</small></span><Go to="/savings" go={navigate}><PiggyBank size={18} aria-hidden="true" />See what fits</Go></div>
);
// Where you were in the Feed is kept while the page lives, so Back returns to the same post.
const spot = { key: "", top: 0, n: 0, back: false, topic: "all" };
let order: { k: string; at: Map<number, number> } = { k: "", at: new Map() };
let shownN = 0;
const slots = () => [...document.querySelectorAll<HTMLElement>(".fxCol [data-key]")];
const keep = () => { const el = slots().find(e => e.getBoundingClientRect().bottom > 90); if (!el) return; Object.assign(spot, { key: el.dataset.key, top: el.getBoundingClientRect().top, n: shownN, back: true }); };
/** Puts the same post back at the same height. Asked a few times, because cards above it may still be filling in. */
const putBack = (key: string, top: number) => { const el = slots().find(e => e.dataset.key === key); if (el) window.scrollBy(0, el.getBoundingClientRect().top - top); };
let firstSeen: number | null = null;
/** When this phone last looked at the Feed. Read once per visit, then moved on. */
const lastLook = (now: number) => { if (firstSeen === null) { firstSeen = read<number>("r4l_feed_seen", 0); write("r4l_feed_seen", Math.floor(now)); } return firstSeen; };

export function FeedPage({ geo }: { geo: Geo }) {
  const now = useNow(), tick = Math.floor(now / 600) * 600, saved = useSaved(), talk = useTalk();
  const { local, online, err, retry } = useAll(geo);
  const [sort, setSort] = useState<Sort>(() => read<Sort>("r4l_feed_sort", "best")), [menu, setMenu] = useState(false);
  const [topic, setTopic] = useState(() => new URLSearchParams(window.location.search).get("t") ?? (spot.back ? spot.topic : "all")), came = useRef(spot.back);
  const [n, setN] = useState(() => (spot.back ? Math.max(8, spot.n) : 8));
  const seen = useMemo(() => lastLook(Date.now() / 1000), []);
  const ready = local !== null && online !== null;
  const items = useMemo(() => (ready ? feedItems(local, online, tick) : []), [ready, local, online, tick]);
  const topics = useMemo(() => topicsFor(items, tick), [items, tick]), pick = topics.find(t => t.id === topic) ?? topics[0];
  // The order is worked out when the list, the topic or the sort changes, never under your finger because of a vote.
  // Coming back from a post finds the same order, even though that visit may have taught the Feed something.
  const list = useMemo(() => {
    const k = `${geo.loc.lat},${geo.loc.lng},${pick?.id},${sort}`; let l = rank(pick ? items.filter(pick.test) : items, { now: tick, taste: getTaste(), talk: talkHold, sort });
    if (came.current && order.k === k) { const at = order.at; l = [...l].sort((a, b) => (at.get(a.id) ?? 1e6) - (at.get(b.id) ?? 1e6)); }
    if (l.length) order = { k, at: new Map(l.map((i, n) => [i.id, n])) };
    return l;
  }, [items, pick, sort, tick, geo.loc.lat, geo.loc.lng]);
  const vh = useMemo(() => venueHours(items), [items]), going = useMemo(() => lastChance(items, tick), [items, tick]);
  const news = useMemo(() => (seen ? items.filter(i => addedSince(i, seen)).length : 0), [items, seen]);
  const sorts = SORTS.filter(s => s[0] !== "top" || items.some(i => heatOf(i) > 0));
  const plain = sort === "best" && pick?.id === "all", vibe = vibeFor(tick);
  // Every second post without a photo gets its price as a picture, so the Feed has a rhythm and is never a wall of words.
  const posters = useMemo(() => { const out = new Set<number>(); let last = true; for (const i of list) { const p: boolean = !hasPic(i) && !last && !!priceTag(i.valueLabel, i.title); if (p) out.add(i.id); last = p || hasPic(i); } return out; }, [list]);
  const stories = useMemo(() => (ready ? decksOf(items, tick, seen) : []), [ready, items, tick, seen]), [story, setStory] = useState<number | null>(null);
  const keepIt = (i: Item) => { if (!saved.ids.includes(i.id)) bump(i.category, 3); saved.toggle(i.id); };
  shownN = n; spot.topic = pick?.id ?? "all";
  useLayoutEffect(() => { if (!spot.back || !ready) return;
    spot.back = false; const { key, top } = spot; let hands = false; const mine = () => { hands = true; };
    window.addEventListener("wheel", mine, { once: true, passive: true }); window.addEventListener("touchstart", mine, { once: true, passive: true });
    const go = () => { if (!hands) putBack(key, top); };
    go(); requestAnimationFrame(go); const t = [80, 250, 600].map(ms => window.setTimeout(go, ms));
    return () => { t.forEach(clearTimeout); window.removeEventListener("wheel", mine); window.removeEventListener("touchstart", mine); };
  }, [ready]);
  const end = useRef<HTMLDivElement>(null), more = n < list.length;
  useEffect(() => {
    const el = end.current; if (!el || !more) return;
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) setN(k => k + 10); }, { rootMargin: "900px 0px" });
    io.observe(el); return () => io.disconnect();
  }, [more, n]);
  const choose = (id: string) => { came.current = false; setTopic(id); setN(8); };
  const place = geo.loc.label === "your location" ? "near you" : /\d/.test(geo.loc.label) ? `near ${geo.loc.label}` : `around ${geo.loc.label}`;
  // What stood as a post of its own just above is not told again in the list of what goes tomorrow.
  const left = going.filter(i => !list.slice(0, 9).some(x => x.id === i.id));
  // Our own posts stand at fixed places in the mixed Feed only; a chosen topic or sort shows just what was asked for.
  const extra = (k: number) => !plain ? null : k === 2 ? <TalkPost now={tick} n={talk["talk:" + weekKey(tick)] ?? 0} /> : k === 5 ? <PumpPost geo={geo} /> : k === 9 && left.length >= 2 ? <GoingPost items={left} now={tick} /> : k === 13 ? <AddPost /> : k === 17 ? <MoneyPost /> : null;
  return (
    <div className="fx">
      <header className="fxHead">
        <Horizon vibe={vibe} />
        <div><Word id="feed" /><h1>Feed</h1><p>{news > 0 ? <><b>{news} new</b> since you last looked</> : <>Free and cheap {place}</>}</p></div>
        <Go to="/submit" go={navigate} className="fxPlus"><Plus size={18} aria-hidden="true" />Add a find</Go>
      </header>
      {ready ? <StoryRow decks={stories} now={tick} onOpen={setStory} /> : <ul className="stRow wait" aria-hidden="true">{[0, 1, 2, 3].map(k => <li key={k}><span className="stDisc" /></li>)}</ul>}
      {story !== null && stories[story] && <Stories decks={stories} start={story} me={geo.loc} now={tick} isSaved={id => saved.ids.includes(id)} onSave={keepIt} onClose={() => setStory(null)}><div className="stAsk"><b>{askOf(weekKey(tick))}</b><Poll week={weekKey(tick)} /></div></Stories>}
      <div className="fxGrid">
        <div className="fxCol">
          <div className="fxBar">
            <Row className="pk" label="Topic">{topics.map(t => <button key={t.id} type="button" className={t.id === pick?.id ? "on" : ""} aria-pressed={t.id === pick?.id} onClick={() => choose(t.id)}>{t.label}</button>)}</Row>
            <div className="fxSort"><button type="button" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(m => !m)}><ArrowUpDown size={16} aria-hidden="true" />{SORTS.find(s => s[0] === sort)![1]}</button>
              {menu && <><button type="button" className="fxAway" aria-label="Close" tabIndex={-1} onClick={() => setMenu(false)} /><div role="menu" onKeyDown={e => { if (e.key === "Escape") setMenu(false); }}>{sorts.map(([id, name, line]) => <button key={id} type="button" role="menuitemradio" aria-checked={sort === id} onClick={() => { setSort(id); write("r4l_feed_sort", id); setN(8); setMenu(false); }}><span><b>{name}</b><small>{line}</small></span>{sort === id && <Check size={18} aria-hidden="true" />}</button>)}</div></>}
            </div>
          </div>
          {!ready && <div className="fxWait" role="status" aria-label="Loading the Feed"><i /><i /><i /></div>}
          {ready && err && <div className="hrEmpty" role="alert"><p className="mNote">Some offers near you did not load.</p><button type="button" className="mQuickBtn" onClick={retry}>Try again</button></div>}
          {ready && !err && list.length === 0 && <div className="hrEmpty"><p className="mNote">{sort === "ending" ? "Nothing here ends in the next three weeks." : sort === "new" ? "Nothing new on this topic yet." : "Nothing on this topic near you today."}</p><button type="button" className="mQuickBtn" onClick={() => { choose("all"); setSort("best"); }}>Show everything</button></div>}
          {list.slice(0, n).map((i, k) => <div className="fxSlot" key={i.id}>{extra(k)}<Post item={i} me={geo.loc} poster={posters.has(i.id)} now={tick} vh={vh} fresh={addedSince(i, seen || tick - 3 * 86400)} talk={talk[`item:${i.id}`] ?? 0} saved={saved.ids.includes(i.id)} onSave={() => keepIt(i)} /></div>)}
          {ready && list.length > 0 && !more && <p className="fxEnd"><Check size={18} aria-hidden="true" />You have seen it all. New finds arrive every day.</p>}
          <div ref={end} />
        </div>
        <aside className="fxRail"><TalkPost now={tick} n={talk["talk:" + weekKey(tick)] ?? 0} /><AddPost /><div className="fxAbout"><b>How this Feed works</b><p>Near, new and ending soon come first. Your likes shape it on this device only. Nobody can pay for a higher place.</p></div></aside>
      </div>
    </div>
  );
}

// ---------- one post, with the talk under it ----------
type Said = { id: number; body: string; nick: string; createdAt: number };
type Mine = { id: number; key: string; body: string; at: number };
function Comments({ k, ask }: { k: string; ask: string }) {
  const now = useNow(), [list, setList] = useState<Said[] | null>(null), [mine, setMine] = useState<Mine[]>(() => read<Mine[]>("r4l_said", []).filter(m => m.key === k && m.at > Date.now() / 1000 - 4 * 86400));
  const [body, setBody] = useState(""), [nick, setNick] = useState(() => read("r4l_nick", "")), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [told, setTold] = useState<number[]>([]);
  useEffect(() => { let live = true; fetch(`/api/feed/comments?postKey=${encodeURIComponent(k)}`).then(r => r.json()).then((d: { comments?: Said[] }) => { if (live) setList(d.comments ?? []); }).catch(() => { if (live) setList([]); }); return () => { live = false; }; }, [k]);
  const wait = mine.filter(m => !list?.some(c => c.id === m.id));
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (body.trim().length < 3) return; setBusy(true); setMsg("");
    try {
      const r = await fetch("/api/feed/comments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ postKey: k, body: body.trim(), nick: nick.trim(), deviceId: deviceId() }) });
      const d = (await r.json()) as { id?: number; error?: string; note?: string };
      if (!r.ok) setMsg(d.error ?? "That did not send. Try again.");
      else { const m: Mine = { id: d.id ?? 0, key: k, body: body.trim(), at: Math.floor(Date.now() / 1000) }; write("r4l_said", [m, ...read<Mine[]>("r4l_said", [])].slice(0, 40)); write("r4l_nick", nick.trim()); setMine(x => [m, ...x]); setBody(""); setMsg(d.note ?? ""); }
    } catch { setMsg("No connection. Your words are still here, try again."); }
    setBusy(false);
  };
  const tell = (id: number) => { setTold(t => [...t, id]); fetch("/api/feed/comment/report", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ commentId: id, deviceId: deviceId() }) }).catch(() => { /* one report less */ }); };
  return (
    <section className="fxCom" aria-labelledby="fxComT">
      <h2 id="fxComT"><Say>{list?.length ? `${list.length} ${list.length === 1 ? "comment" : "comments"}` : "Comments"}</Say></h2>
      <form onSubmit={send}>
        <textarea aria-label="Your comment" placeholder={ask} maxLength={400} rows={3} value={body} onChange={e => setBody(e.target.value)} />
        <div><input aria-label="Nickname, if you like" placeholder="Nickname, if you like" maxLength={24} value={nick} onChange={e => setNick(e.target.value)} /><button type="submit" disabled={busy || body.trim().length < 3}>{busy ? "Sending…" : "Post comment"}</button></div>
        <small role="status">{msg || "No sign-up. No links or phone numbers. We read each comment before it shows."}</small>
      </form>
      {list?.length === 0 && !wait.length && <p className="fxNone">No comments yet. Yours can be the first.</p>}
      <ul>
        {wait.map(m => <li key={"w" + m.id} className="wait"><span><b>You</b><small>Waiting for our check</small></span><p>{m.body}</p></li>)}
        {list?.map(c => <li key={c.id}><span><b>{c.nick || "Someone"}</b><small>{formatAgo(c.createdAt, now)}</small><button type="button" disabled={told.includes(c.id)} onClick={() => tell(c.id)}><Flag size={13} aria-hidden="true" />{told.includes(c.id) ? "Reported" : "Report"}</button></span><p>{c.body}</p></li>)}
      </ul>
    </section>
  );
}
/** Did it work? One tap from people who went is worth more than any rating. */
function StillOn({ item }: { item: Item }) {
  const conf = useConfirmed(), rep = useReported(), [n, setN] = useState(item.confirmed ?? 0), yes = conf.ids.includes(item.id), no = rep.ids.includes(item.id);
  return (
    <div className="fxStill"><p><b>{no ? "Thank you. We will check it." : yes ? "Thank you for confirming." : "Did you go? Is it still on?"}</b>{n > 0 && <small>{n} {n === 1 ? "person says" : "people say"} it works</small>}</p>
      {!yes && !no && <div><button type="button" onClick={async () => { conf.add(item.id); const r = await confirmValid(item.id); if (r !== null) setN(r); }}><Check size={18} aria-hidden="true" />Yes, it works</button><button type="button" onClick={() => { rep.add(item.id); void report(item.id); }}><X size={18} aria-hidden="true" />No, it has gone</button></div>}
    </div>
  );
}
export function ThreadPage({ geo, path }: { geo: Geo; path: string }) {
  const key = threadKey(path), now = useNow(), talk = useTalk(), saved = useSaved(), isTalk = !!key?.startsWith("talk:"), id = key && !isTalk ? Number(key.slice(5)) : 0;
  const { local, online } = useAll(geo), pool = useMemo(() => feedItems(local ?? [], online ?? [], Math.floor(now / 600) * 600), [local, online, now]);
  const held = [...(local ?? []), ...(online ?? [])].find(i => i.id === id);
  const [bad, setBad] = useState(false);
  const [got, setGot] = useState<Item | null | undefined>(undefined);
  useEffect(() => { if (!id) return; let live = true; fetch(`/api/items?ids=${id}&lat=${geo.loc.lat}&lng=${geo.loc.lng}`).then(r => r.json()).then((d: { items?: Item[] }) => { if (live) setGot(d.items?.find(i => i.id === id) ?? null); }).catch(() => { if (live) setGot(null); }); return () => { live = false; }; }, [id, geo.loc.lat, geo.loc.lng]);
  const item = held ?? got, title = isTalk ? askOf(key!.slice(5)) : item?.title;
  useEffect(() => { document.title = title ? `${title} | Radar4Life` : "Feed | Radar4Life"; }, [title]);
  const next = useMemo(() => (item ? rank(pool.filter(i => i.id !== item.id && cat6Of(i) === cat6Of(item)), { now, taste: {} }).slice(0, 4) : pool.length && isTalk ? rank(pool, { now }).slice(0, 4) : []), [pool, item, isTalk]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!key || (!isTalk && item === null)) return <div className="fx fxOne"><div className="hrEmpty"><h1><Say>This one has ended</Say></h1><p className="mNote">Offers leave by themselves when they are over. There is more in the Feed.</p><button type="button" className="mQuickBtn" onClick={() => navigate("/feed")}>Open the Feed</button></div></div>;
  if (!isTalk && !item) return <div className="fx fxOne"><div className="fxWait" role="status" aria-label="Loading"><i /></div></div>;
  const when = item ? whenLine(item, now, venueHours(pool)) : null, site = item ? siteOf(item) : null, on = !!item && saved.ids.includes(item.id);
  return (
    <div className="fx fxOne">
      {isTalk ? <div className="fxTop talk"><span className="fxTag"><MessageCircle size={16} aria-hidden="true" />This week’s question</span><h1>{title}</h1><p>Say what it is, where, and what it costs. Good finds are checked and added to the radar.</p>{key === "talk:" + weekKey(now) && <Poll week={weekKey(now)} />}<div className="fxRow"><ShareBtn title={title!} path={path} label="Share this question" /></div></div> : item && (
        <article className="fxTop">
          <Pic item={item} end={endOf(item, when?.text)} big me={geo.loc} poster bad={bad} onBad={() => setBad(true)} />
          <span className="fxBy"><Face item={item} /><span><b>{byOf(item)}</b><small>{whereOf(item)}{item.affiliate || item.sponsored ? <em>Ad</em> : null}</small></span></span>
          <div className="fxLine"><h1>{shortTitle(item)}</h1>{hasPic(item) && !bad && <Price item={item} />}</div>
          <ul className="fxFacts">
            {when && <li><Clock size={17} aria-hidden="true" />{when.text}</li>}
            {!item.online && <li><MapPin size={17} aria-hidden="true" />{item.placeName}{item.postcode && item.postcode !== "-" ? `, ${item.postcode}` : ""}</li>}
            {item.online && officialEnd(item) == null && <li><Clock size={17} aria-hidden="true" />The shop gives no end date</li>}
            <li><Check size={17} aria-hidden="true" />{formatCheckedDate(item.checkedAt)}</li>
          </ul>
          <div className="fxGo">
            {!item.online && <a href={mapsTo(item)} target="_blank" rel="noopener noreferrer" onClick={() => trackOut("feed-go")}><Navigation size={18} aria-hidden="true" />Take me there</a>}
            {site && <a className={item.online ? "" : "alt"} href={site} target="_blank" rel={item.affiliate || item.sponsored ? "sponsored noopener noreferrer" : "noopener noreferrer nofollow"} onClick={() => trackOut(item.source)}><ExternalLink size={18} aria-hidden="true" />{item.online ? "Open the offer" : "Official page"}</a>}
          </div>
          <footer><Votes item={item} /><ShareBtn title={`${item.title}, ${(item.placeName || "").split(",")[0]}`} path={path} /><button type="button" className={"fxBtn" + (on ? " on" : "")} aria-pressed={on} onClick={() => saved.toggle(item.id)}><Bookmark size={18} fill={on ? "currentColor" : "none"} aria-hidden="true" /><span>{on ? "Saved" : "Save"}</span></button></footer>
          <StillOn item={item} />
        </article>
      )}
      <Comments key={key} k={key} ask={isTalk ? "I found…" : "Been there? Tell others what to expect."} />
      {next.length > 0 && <section className="fxNext" aria-labelledby="fxNextT"><h2 id="fxNextT"><Say>{isTalk ? "From the Feed" : "More like this"}</Say></h2>{next.map(i => <Post key={i.id} item={i} me={geo.loc} now={now} vh={venueHours(pool)} fresh={false} talk={talk[`item:${i.id}`] ?? 0} saved={saved.ids.includes(i.id)} onSave={() => saved.toggle(i.id)} />)}</section>}
    </div>
  );
}
