import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Baby, Compass, Fuel, Gift, Globe, GraduationCap, PiggyBank, Receipt, Search, ShoppingBasket, Shirt, Star, Ticket, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CAT6_LIST, type Cat6 } from "./categories";
import { navigate } from "./lib";

type Stats = {
  total: number;
  online: number;
  local: number;
  sources?: number;
  places?: number;
  forecourts?: number;
  byCategory?: Record<string, { local: number; online: number }>;
  byCategory6?: Record<string, { local: number; online: number }>;
};

const fmt = (n: number) => n.toLocaleString("en-GB");

const CAT6_ICONS: Record<Cat6, LucideIcon> = {
  places: Compass,
  sessions: Users,
  food: ShoppingBasket,
  shops: Shirt,
  tickets: Ticket,
  money: Receipt,
};

export function ExplorePage() {
  const [s, setS] = useState<Stats | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => {
    fetch("/api/stats").then(r => r.json()).then(d => { if (typeof d?.total === "number") setS(d); }).catch(() => {});
  }, []);

  const cats = useMemo(() => {
    return CAT6_LIST.map(c => {
      const counts = s?.byCategory6?.[c.id];
      const local = counts?.local ?? 0;
      const online = counts?.online ?? 0;
      const total = local + online;
      const to = c.id === "money" ? "/savings" : (s && local === 0 && online > 0 ? `/online?cat=${c.id}` : c.to);
      return { ...c, local, online, total, to };
    }).filter(c => !s || c.total > 0).sort((a, b) => b.total - a.total);
  }, [s]);

  const go = (e: React.FormEvent) => {
    e.preventDefault();
    const t = q.trim();
    navigate(t ? `/radar?q=${encodeURIComponent(t)}` : "/radar");
  };

  return (
    <div className="mExp">
      <section className="mExpHero" aria-labelledby="exTitle">
        <span className="mLive"><i className="mDot" aria-hidden="true" /> Live across the UK</span>
        <h2 id="exTitle"><span>{s ? fmt(s.total) : "–"}</span> checked offers and places</h2>
        <p className="mExpSub">6 clear categories, honest counts from our live feed. Empty categories are hidden.</p>
        <form className="mSearch" onSubmit={go} role="search">
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search: free kids, coffee, museum…" aria-label="Search the radar" enterKeyHint="search" />
          <button type="submit" className="mGoBtn" aria-label="Search"><Search size={16} aria-hidden="true" /> Go</button>
        </form>
        <div className="mStatsRow">
          <div className="mStat"><b>{s ? fmt(s.local) : "–"}</b><span>to visit</span></div>
          <div className="mStat"><b>{s ? fmt(s.online) : "–"}</b><span>online</span></div>
          <div className="mStat"><b>{s?.forecourts ? fmt(s.forecourts) : "–"}</b><span>fuel forecourts</span></div>
        </div>
      </section>

      <section className="mSec" aria-labelledby="exCats">
        <div className="mSecHead">
          <h3 id="exCats">6 categories</h3>
          <button type="button" className="mMore" onClick={() => navigate("/radar")}>Open Radar <ArrowRight size={14} aria-hidden="true" /></button>
        </div>
        <div className="mCatList">
          {cats.map(c => {
            const Icon = CAT6_ICONS[c.id];
            const split = !s ? "Loading…" : c.id === "money" ? `${fmt(c.online)} online · Savings` : c.local === 0 ? `${fmt(c.online)} online` : c.online === 0 ? `${fmt(c.local)} local` : `${fmt(c.local)} local · ${fmt(c.online)} online`;
            return (
              <button key={c.id} type="button" className="mCatRow" onClick={() => navigate(c.to)}>
                <span className="mCatIco"><Icon size={18} aria-hidden="true" /></span>
                <span className="mCatRowBody">
                  <b>{c.label}</b>
                  <span>{c.blurb}</span>
                </span>
                <span className="mCatCount">
                  <strong>{s ? fmt(c.total) : "–"}</strong>
                  <small>{split}</small>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="mSec" aria-labelledby="exTags">
        <div className="mSecHead">
          <h3 id="exTags">Tags and direct tools</h3>
        </div>
        <div className="mQuickRow">
          <button type="button" className="mQuickBtn" onClick={() => navigate("/radar?tag=family")}><Baby size={15} aria-hidden="true" /> Family tag</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/online?cat=students")}><GraduationCap size={15} aria-hidden="true" /> Students</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/radar?type=free")}><Gift size={15} aria-hidden="true" /> £0 free</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/savings")}><PiggyBank size={15} aria-hidden="true" /> Money help</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/online")}><Globe size={15} aria-hidden="true" /> Online offers</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/fuel")}><Fuel size={15} aria-hidden="true" /> Fuel prices</button>
          <button type="button" className="mQuickBtn" onClick={() => navigate("/best")}><Star size={15} aria-hidden="true" /> Best this week</button>
        </div>
        <p className="mNote">Money help points straight to official UK schemes and social tariffs. Paid pins are never mixed into Savings.</p>
      </section>
    </div>
  );
}
