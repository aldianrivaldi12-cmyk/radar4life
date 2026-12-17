import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight, CloudRain, Coffee, Heart, PiggyBank, Search, Sparkles, Star, Sun, Baby, Compass, Users, ShoppingBasket, Shirt, Ticket, Receipt } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PHOTOS } from "./topics";
import { CAT6_LIST, type Cat6 } from "./categories";
import { navigate } from "./lib";
import { MoneyDoor, OnlineDoor } from "./Doors";

type Stats = { total: number; online: number; local: number; sources?: number; places?: number; forecourts?: number; byCategory: Record<string, { local: number; online: number }>; byCategory6?: Record<string, { local: number; online: number }> };
const CAT6_ICONS: Record<Cat6, LucideIcon> = { places: Compass, sessions: Users, food: ShoppingBasket, shops: Shirt, tickets: Ticket, money: Receipt };
const fmt = (n: number) => n.toLocaleString("en-GB");

// Ready-made searches for a mood, answered by the plain-English search on the Radar.
const MOODS: [string, string, LucideIcon, string][] = [
  ["Skint till payday", "free", PiggyBank, "#19d38e"],
  ["Rainy day", "museums open now", CloudRain, "#4c9bff"],
  ["Kids", "free for kids", Baby, "#ffb020"],
  ["Date night", "events tonight", Heart, "#ff5a8a"],
  ["This weekend", "this weekend", Sun, "#ff8a3d"],
  ["Coffee break", "coffee", Coffee, "#b08060"],
];

// Shows the final number straight away: a number that counts up looks like it is changing its mind.
function CountUp({ n }: { n: number }) {
  return <>{fmt(n)}</>;
}

export function ExplorePage() {
  const [s, setS] = useState<Stats | null>(null);
  useEffect(() => { fetch("/api/stats").then(r => r.json()).then(d => { if (typeof d?.total === "number") setS(d); }).catch(() => {}); }, []);
  const n = (key: Cat6) => {
    const c = s?.byCategory6?.[key];
    if (c) return c.local + c.online + (key === "money" ? (s?.forecourts ?? 0) : 0);
    return 0;
  };
  const visible = s ? CAT6_LIST.filter(c => n(c.id) > 0) : CAT6_LIST;
  const top = [...visible].sort((a, b) => n(b.id) - n(a.id));
  const featured = top.slice(0, 3), rest = top.slice(3);
  const [q, setQ] = useState("");
  const go = (e: React.FormEvent) => { e.preventDefault(); const t = q.trim(); navigate(t ? `/radar?q=${encodeURIComponent(t)}` : "/radar"); };
  // The poster row re-ordered when the numbers arrived and the browser kept it scrolled to the end; start at #1.
  const posters = useRef<HTMLDivElement>(null);
  useEffect(() => { posters.current?.scrollTo({ left: 0 }); }, [s]);
  return (
    <div className="ex2">
      <section className="exHero">
        <div className="hGridBg" aria-hidden="true" />
        <div className="exOrb" aria-hidden="true"><i /><i /><i /></div>
        <span className="exKick"><Sparkles size={14} aria-hidden="true" /> Live across the UK</span>
        <h2 className="exTitle"><b className="exBig" aria-live="polite">{s ? <CountUp n={s.total} /> : "–"}</b> <span className="exSub">free and cheap things on the radar right now</span></h2>
        <form className="exSearch" onSubmit={go} role="search">
          <Search size={18} aria-hidden="true" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search: free kids, coffee…" aria-label="Search the radar" enterKeyHint="search" />
          <button type="submit" aria-label="Search"><ArrowRight size={18} aria-hidden="true" /></button>
        </form>
        <div className="exStats">
          <em><b>{s ? fmt(s.local) : "–"}</b>to visit</em>
          <em><b>{s ? fmt(s.online) : "–"}</b>online</em>
          {s?.places ? <em><b>{fmt(s.places)}</b>places</em> : null}
        </div>
      </section>

      <div className="exDoors">
        <OnlineDoor count={s?.online} />
        <MoneyDoor />
      </div>

      <section aria-labelledby="exMood">
        <h3 id="exMood" className="exH">What are you in the mood for?</h3>
        <div className="exMoods">
          {MOODS.map(([label, q, Icon, c], k) => (
            <button type="button" key={label} className="exMood" style={{ ["--c" as string]: c, ["--k" as string]: k }} onClick={() => navigate(`/radar?q=${encodeURIComponent(q)}`)}>
              <span><Icon size={20} aria-hidden="true" /></span>{label}
            </button>
          ))}
        </div>
      </section>

      <button className="exBest" onClick={() => navigate("/best")}>
        <Star size={22} aria-hidden="true" />
        <span><b>Best near you this week</b><i>The top 10, ready to share</i></span>
        <ArrowUpRight size={22} aria-hidden="true" />
      </button>

      <section aria-labelledby="exWorlds">
        <h3 id="exWorlds" className="exH">Biggest right now</h3>
        <div className="exPosters" ref={posters}>
          {featured.map(({ id, label, blurb, to }, k) => {
            const Icon = CAT6_ICONS[id];
            return (
              <button key={id} type="button" className="exPoster" style={{ ["--k" as string]: k }} onClick={() => navigate(to)}>
                {PHOTOS[id] && <img className="exImg" src={PHOTOS[id]} alt="" loading="eager" decoding="async" onError={e => { e.currentTarget.style.display = "none"; }} />}
                <span className="exShade" aria-hidden="true" />
                <span className="exIco"><Icon size={22} aria-hidden="true" /></span>
                <span className="exRank">#{k + 1}</span>
                <span className="exTxt"><b className="exN">{s ? <CountUp n={n(id)} /> : "–"}<small> live</small></b><strong>{label}</strong><i>{blurb}</i></span>
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="exAll">
        <h3 id="exAll" className="exH">All 6 categories</h3>
        <div className="exGrid">
          {rest.map(({ id, tone, label, blurb, to }, k) => {
            const Icon = CAT6_ICONS[id];
            return (
              <button key={id} type="button" className={`exTile t-${tone}`} style={{ ["--k" as string]: k }} onClick={() => navigate(to)}>
                {/* tinted fallback first, photo on top: a photo that fails to load (seen on iPhone) never leaves an empty white box */}
                <span className="exPh">
                  {PHOTOS[id] && <img className="exImg" src={PHOTOS[id]} alt="" loading="eager" decoding="async" onError={e => { e.currentTarget.style.display = "none"; }} />}
                  <span className="exIco"><Icon size={18} aria-hidden="true" /></span>
                  {s && n(id) > 0 && <span className="exPill">{fmt(n(id))}</span>}
                </span>
                <span className="exTxt2"><strong>{label}</strong><i>{blurb}</i></span>
              </button>
            );
          })}
        </div>
      </section>
      <p className="credit">Photos from Unsplash</p>
    </div>
  );
}
