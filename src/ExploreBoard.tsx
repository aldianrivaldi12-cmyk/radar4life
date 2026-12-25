import { gain, Scene } from "./Scene";
import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Shuffle } from "lucide-react";
import { CAT6_LIST, type Cat6, cat6Of } from "./categories";
import { Go } from "./Go";
import { type Item, cachedOnline, fetchOnline, formatCheckedDate, loadStats, navigate, peekStats, type useLocation } from "./lib";
import { useOffers } from "./Pages";
import { TagText } from "./PriceTile";
import { forSome, priceTag } from "./priceTag";
import { ADULT, QUIET, face, pull, what } from "./steals";
import { threadPath } from "./talk";
import "./rooms.css";

/*
  Explore (24 December 2026): six rooms, and in the window of each its best real offer of now. The old page listed categories with counts;
  "2,788 local" makes nobody curious. "Surprise me" draws one real, freshly checked offer for everybody, never the same one twice in a row.
*/
type Stats = { byCategory6?: Record<string, { local: number; online: number }> };
const FRESH = 10 * 86400;
const picOf = (i: Item) => (cat6Of(i) === "food" ? null : i.ogImageUrl || i.imageUrl || null); // food is never the showcase

/** Shop and offer in one line, the name said once. */
const said = (i: Item) => { const p = i.placeName.split(",")[0].trim(), w = what(i); return w.toLowerCase().includes(p.toLowerCase()) ? w : `${p}: ${w}`; };

/** The offer's own photo in a circle that runs off the page, or our radar rings when there is none. */
function Disc({ item }: { item?: Item }) {
  const [bad, setBad] = useState(false), pic = item && !bad && picOf(item);
  return pic ? <span className="bnDisc"><img src={pic} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} /></span> : <span className="bnDisc rings" />;
}
const Fig = ({ item }: { item: Item }) => <span className="bnFig"><TagText t={face(item).tag} /></span>;
export function ExploreBoard({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { loc } = geo, [s, setS] = useState<Stats | null>(peekStats as () => Stats | null), [online, setOnline] = useState<Item[] | null>(cachedOnline), [q, setQ] = useState(""), [drawn, setDrawn] = useState<Item | null>(null), last = useRef<number[]>([]);
  const { items } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: "10" }, `explore,${loc.lat},${loc.lng}`);
  useEffect(() => { void loadStats().then(d => { if (d) setS(d as Stats); }); fetchOnline().then(setOnline).catch(() => setOnline([])); }, []);
  const all = useMemo(() => { const now = Date.now() / 1000; return [...(online ?? []), ...(items ?? []).filter(i => !i.online)].filter(i => i.endAt > now + 3600 && now - i.checkedAt < FRESH && !forSome(i) && !!priceTag(i.valueLabel, i.title) && !/\b(cocktails?|wine|beer|18\+|book ?swap|little (free )?library)\b/i.test(i.title)); }, [online, items]);
  const best = useMemo(() => { const m = new Map<Cat6, Item>(); for (const i of [...all].sort((a, b) => Number(!!picOf(b)) - Number(!!picOf(a)) || pull(b) - pull(a))) { const c = cat6Of(i); if (!m.has(c)) m.set(c, i); } return m; }, [all]);
  const star = useMemo(() => [...all].filter(i => !["money", "food"].includes(cat6Of(i)) && !ADULT.test(i.title) && !QUIET.test(i.title) && !!gain(face(i).tag).big).sort((a, b) => pull(b) - pull(a))[0], [all]);
  const draw = () => { const pool = all.filter(i => cat6Of(i) !== "money" && !last.current.includes(i.id)); const i = pool[Math.floor(Math.random() * pool.length)]; if (!i) return; last.current = [...last.current, i.id].slice(-12); setDrawn(i); };
  const place = loc.label === "your location" ? "near you" : `around ${loc.label}`;
  return (
    <div className="rm">
      <Scene id="explore" title={star ? "Look what is on right now" : "Look around"} {...gain(star && face(star).tag)} seal={all.length > 20 ? { big: String(all.length), post: "offers" } : null} go={star ? { to: threadPath(`item:${star.id}`), label: "Show me" } : null}><p>{star ? <><b>{star.placeName.split(",")[0]}</b>: {what(star)}</> : "Six rooms, each with something real in the window."}</p></Scene>
      <header className="rmHead opHead">
        <form role="search" onSubmit={e => { e.preventDefault(); navigate(q.trim() ? `/radar?q=${encodeURIComponent(q.trim())}` : "/radar"); }}><Search size={20} aria-hidden="true" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search all of it" aria-label="Search the radar" enterKeyHint="search" /></form>
      </header>
      <section className="bnDraw" aria-label="Surprise me">
        {drawn ? <Go key={drawn.id} to={threadPath(`item:${drawn.id}`)} go={navigate} className="bnGot"><Disc item={drawn} /><span className="bnTxt"><Fig item={drawn} /><b>{what(drawn)}</b><small>{drawn.placeName.split(",")[0]}. {formatCheckedDate(drawn.checkedAt)}</small></span></Go>
          : <p><b>Not sure what you want?</b> We pull one out of {all.length > 0 ? <>the {all.length} offers</> : "the offers"} we checked in the last ten days.</p>}
        <button type="button" onClick={draw} disabled={!all.length}><Shuffle size={26} aria-hidden="true" />{drawn ? "Another" : "Surprise me"}</button>
      </section>
      <section className="bn" aria-label="The rooms">{CAT6_LIST.map((c, k) => {
        const i = best.get(c.id), n = s?.byCategory6?.[c.id], total = n ? n.local + n.online : 0;
        if (n && !total) return null;
        const to = c.id === "money" ? "/savings" : n && !n.local && n.online ? `/online?cat=${c.id}` : c.to;
        return <Go key={c.id} to={to} go={navigate} className={`bnRow b-${c.id}${k % 2 ? " flip" : ""}`}><Disc item={i} /><span className="bnTxt"><span className="bnName">{c.short}</span>{i ? <Fig item={i} /> : <span className="bnFig"><b data-len="l">{total && total < 20 ? "Quiet right now" : "Look inside"}</b></span>}<small>{i ? said(i) : c.blurb}</small></span></Go>;
      })}</section>
      <p className="rmFoot">Windows show offers {place} and online. Every one carries the day we checked it.</p>
    </div>
  );
}
