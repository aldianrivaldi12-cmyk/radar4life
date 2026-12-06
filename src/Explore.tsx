import { useEffect, useState } from "react";
import { ArrowUpRight, Star } from "lucide-react";
import { TOPICS, PHOTOS } from "./topics";
import { navigate } from "./lib";

type Stats = { total: number; online: number; local: number; byCategory: Record<string, { local: number; online: number }> };
const fmt = (n: number) => n.toLocaleString("en-GB");

export function ExplorePage() {
  const [s, setS] = useState<Stats | null>(null);
  useEffect(() => { fetch("/api/stats").then(r => r.json()).then(setS).catch(() => {}); }, []);
  const n = (key: string) => { const c = s?.byCategory[key]; return c ? c.local + c.online : 0; };
  return (
    <>
      <section className="hero" aria-live="polite">
        <div className="hGridBg" aria-hidden="true" /><div className="rings" aria-hidden="true"><i /><i /><i /></div>
        <span className="heroTag">Live on the radar now</span>
        <b className="big">{s ? fmt(s.total) : "–"}</b>
        <span className="heroSub">free and cheap offers across the UK</span>
        <div className="split"><em><b>{s ? fmt(s.local) : "–"}</b> to visit</em><em><b>{s ? fmt(s.online) : "–"}</b> online</em></div>
      </section>
      <button className="best" onClick={() => navigate("/best")}>
        <Star size={22} />
        <span><b>Best near you this week</b><i>The top 10, ready to share</i></span>
        <ArrowUpRight size={22} />
      </button>
      <div className="topics">
        {TOPICS.map(({ key, tone, label, blurb, Icon, to }, i) => (
          <button key={key} className={`topic t-${tone}${i === 0 || i === 5 ? " wide" : ""}${PHOTOS[key] ? " photo" : ""}`} style={PHOTOS[key] ? { backgroundImage: `linear-gradient(180deg,rgba(6,13,24,.25) 0%,rgba(6,13,24,.86) 100%),url(${PHOTOS[key]})` } : undefined} onClick={() => navigate(to)}>
            <span className="tIcon"><Icon size={22} /></span>
            <em><b>{s ? n(key) : ""}</b>{s ? " live" : ""}</em>
            <strong>{label}</strong>
            <span className="tBlurb">{blurb}</span>
          </button>
        ))}
      </div>
      <p className="credit">Photos from Unsplash</p>
    </>
  );
}
