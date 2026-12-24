import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Search, Shuffle } from "lucide-react";
import { AppIcon } from "./AppDock";
import type { App } from "./apps";
import { CAT6_LIST, type Cat6, cat6Of } from "./categories";
import { CAT_STYLE } from "./catStyle";
import { Go } from "./Go";
import { type Item, cachedOnline, fetchOnline, formatCheckedDate, loadStats, navigate, peekStats, type useLocation } from "./lib";
import { useOffers } from "./Pages";
import { TagText } from "./PriceTile";
import { forSome, priceTag } from "./priceTag";
import { face, pull, what } from "./steals";
import { threadPath } from "./talk";
import "./rooms.css";

/*
  Explore (24 December 2026): six rooms, and in the window of each its best real offer of now. The old page listed categories with counts;
  "2,788 local" makes nobody curious. "Surprise me" draws one real, freshly checked offer for everybody, never the same one twice in a row.
*/
type Stats = { byCategory6?: Record<string, { local: number; online: number }> };
const ROOM: Record<Cat6, { c: string; on: string }> = { places: { c: "#006c4d", on: "#fff" }, sessions: { c: "#44388a", on: "#fff" }, food: { c: "#c69a3f", on: "#0b1626" }, shops: { c: "#a8391f", on: "#fff" }, tickets: { c: "#17566b", on: "#fff" }, money: { c: "#7c5714", on: "#fff" } };
const FRESH = 10 * 86400;
const picOf = (i: Item) => (cat6Of(i) === "food" ? null : i.ogImageUrl || i.imageUrl || null); // food is never the showcase

/** Shop and offer in one line, the name said once. */
const said = (i: Item) => { const p = i.placeName.split(",")[0].trim(), w = what(i); return w.toLowerCase().includes(p.toLowerCase()) ? w : `${p}: ${w}`; };

function Window_({ item }: { item: Item }) {
  const [bad, setBad] = useState(false), pic = !bad && picOf(item), t = face(item).tag;
  return <span className={"rmWin" + (pic ? " pic" : "")}>{pic && <img src={pic} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBad(true)} />}<span className="rmFig"><TagText t={t} /></span></span>;
}
export function ExploreBoard({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { loc } = geo, [s, setS] = useState<Stats | null>(peekStats as () => Stats | null), [online, setOnline] = useState<Item[] | null>(cachedOnline), [q, setQ] = useState(""), [drawn, setDrawn] = useState<Item | null>(null), last = useRef<number[]>([]);
  const { items } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: "10" }, `explore,${loc.lat},${loc.lng}`);
  useEffect(() => { void loadStats().then(d => { if (d) setS(d as Stats); }); fetchOnline().then(setOnline).catch(() => setOnline([])); }, []);
  const all = useMemo(() => { const now = Date.now() / 1000; return [...(online ?? []), ...(items ?? []).filter(i => !i.online)].filter(i => i.endAt > now + 3600 && now - i.checkedAt < FRESH && !forSome(i) && !!priceTag(i.valueLabel, i.title) && !/\b(cocktails?|wine|beer|18\+|book ?swap|little (free )?library)\b/i.test(i.title)); }, [online, items]);
  const best = useMemo(() => { const m = new Map<Cat6, Item>(); for (const i of [...all].sort((a, b) => Number(!!picOf(b)) - Number(!!picOf(a)) || pull(b) - pull(a))) { const c = cat6Of(i); if (!m.has(c)) m.set(c, i); } return m; }, [all]);
  const draw = () => { const pool = all.filter(i => cat6Of(i) !== "money" && !last.current.includes(i.id)); const i = pool[Math.floor(Math.random() * pool.length)]; if (!i) return; last.current = [...last.current, i.id].slice(-12); setDrawn(i); };
  const place = loc.label === "your location" ? "near you" : `around ${loc.label}`;
  return (
    <div className="rm">
      <header className="rmHead"><h1>Look around</h1><p>Six rooms, each with something real in the window.</p>
        <form role="search" onSubmit={e => { e.preventDefault(); navigate(q.trim() ? `/radar?q=${encodeURIComponent(q.trim())}` : "/radar"); }}><Search size={20} aria-hidden="true" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search all of it" aria-label="Search the radar" enterKeyHint="search" /></form>
      </header>
      <section className="rmDraw" aria-label="Surprise me">
        {drawn ? <Go key={drawn.id} to={threadPath(`item:${drawn.id}`)} go={navigate} className="rmCard"><Window_ item={drawn} /><span className="rmSay"><small>{drawn.placeName.split(",")[0]}</small><b>{what(drawn)}</b><small>{drawn.distanceMiles != null && !drawn.online ? `${drawn.distanceMiles.toFixed(1)} miles away. ` : ""}{formatCheckedDate(drawn.checkedAt)}</small></span></Go>
          : <p><b>Not sure what you want?</b> We pull one offer out of {all.length > 0 ? <>the {all.length} that</> : "those"} we checked in the last ten days.</p>}
        <button type="button" onClick={draw} disabled={!all.length}><Shuffle size={20} aria-hidden="true" />{drawn ? "Another one" : "Surprise me"}</button>
      </section>
      <section className="rmGrid" aria-label="The rooms">{CAT6_LIST.map((c, k) => {
        const i = best.get(c.id), n = s?.byCategory6?.[c.id], total = n ? n.local + n.online : 0, app = { id: c.id, Icon: CAT_STYLE[c.id].Icon, ...ROOM[c.id] } as unknown as App;
        if (n && !total) return null;
        const to = c.id === "money" ? "/savings" : n && !n.local && n.online ? `/online?cat=${c.id}` : c.to;
        return <Go key={c.id} to={to} go={navigate} className="rmRoom" style={{ "--c": app.c, "--on": app.on, "--k": k } as CSSProperties}>
          {i ? <Window_ item={i} /> : <span className={"rmWin" + (total ? "" : " wait")}>{total > 0 && <span className="rmFig">{total < 20 ? <b data-len="l">Quiet right now</b> : <><b data-len="m">{total.toLocaleString("en-GB")}</b><i>across the UK</i></>}</span>}</span>}
          <span className="rmSay"><span className="rmName"><AppIcon app={app} size={20} /><b>{c.short}</b><ChevronRight size={18} aria-hidden="true" /></span><small className="rmWhat">{i ? said(i) : c.blurb}</small></span></Go>;
      })}</section>
      <p className="rmFoot">Windows show offers {place} and online. Every one carries the day we checked it.</p>
    </div>
  );
}
