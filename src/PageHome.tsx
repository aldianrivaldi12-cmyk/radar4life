import { Say } from "./Say";
// A page's own "front door": people who land on it from search or a shared link see what it is,
// real numbers, what to do first and where to go next.
import { useEffect, useState } from "react";
import { Bell, Bookmark, Compass, HandCoins, Handbag, Lightbulb, Mail, Map as MapIcon, PlusCircle, Radar, Sparkles, Trophy, Wallet, type LucideIcon } from "lucide-react";
import { PIC, bg } from "./pics";
import { loadStats, peekStats } from "./lib";
import { Tiles } from "./Tiles";
import "./pagehome.css";

export type Stats = { total: number; online?: number; places?: number; forecourts?: number };
export function useStats() {
  const [s, setS] = useState<Stats | null>(peekStats as () => Stats | null);
  useEffect(() => { void loadStats().then(d => { if (d) setS(d as Stats); }); }, []);
  return s;
}
export const num = (n: number | undefined) => (n ? n.toLocaleString("en-GB") : null);

export function PageHome({ tone, icon: Icon, eyebrow, title, accent, sub, stats, children }: {
  tone: string; icon: LucideIcon; eyebrow: string; title: string; accent?: string; sub?: React.ReactNode;
  stats?: [string | number | null, string][]; children?: React.ReactNode;
}) {
  const shown = (stats ?? []).filter(([v]) => v != null && v !== "");
  return (
    <header className={"ph ph-" + tone} style={{ ["--pic" as string]: bg(PIC[tone as keyof typeof PIC], 1200) }}>
      <span className="phEyebrow"><Icon size={14} aria-hidden="true" /> {eyebrow}</span>
      <h1><Say>{accent ? `${title} ${accent}` : title}</Say></h1>
      {sub && <p>{sub}</p>}
      {shown.length > 0 && <div className="phStats">{shown.map(([v, l]) => <span key={l}><b>{v}</b>{l}</span>)}</div>}
      {children && <div className="phActions">{children}</div>}
    </header>
  );
}

type Door = [string, string, string, LucideIcon];
const DOORS: Record<string, Door> = {
  radar: ["/radar", "Radar", "Everything live near you", Radar],
  map: ["/map", "Map", "Explore street by street", MapIcon],
  best: ["/best", "Top 10", "The best near you now", Trophy],
  day: ["/free-day", "Your £0 day", "A free day on one receipt", Sparkles],
  money: ["/money", "Money help", "Keep more of your money", Wallet],
  savings: ["/savings", "Savings Finder", "Find what you could claim", HandCoins],
  saved: ["/saved", "Saved", "Your own short list", Bookmark],
  alerts: ["/alerts", "Alerts", "A nudge for new finds", Bell],
  email: ["/newsletter", "Weekly email", "Free things, once a week", Mail],
  ideas: ["/ideas", "Ideas board", "Tell us what to add", Lightbulb],
  add: ["/submit", "Add an offer", "Know something free?", PlusCircle],
  hunt: ["/hunt", "The hunt", "Twelve offers, one bag", Handbag],
  explore: ["/explore", "Explore", "See every topic", Compass],
};
const NEXT: Record<string, string[]> = {
  "/money": ["day", "radar", "alerts"], "/best": ["day", "map", "email"], "/saved": ["hunt", "best", "alerts"],
  "/alerts": ["radar", "email", "saved"], "/ideas": ["add", "explore", "email"], "/newsletter": ["best", "day", "alerts"],
  "/submit": ["radar", "ideas", "map"], "/hunt": ["saved", "alerts", "best"], "/learn": ["money", "day", "email"], "/contact": ["add", "ideas", "explore"],
};

export function NextDoors({ path }: { path: string }) {
  const keys = NEXT[path];
  if (!keys) return null;
  return (
    <section className="next" aria-label="Where to go next">
      <h3><Say>Where next?</Say></h3>
      <Tiles wide tiles={keys.map(k => ({ to: DOORS[k][0], name: DOORS[k][1], line: DOORS[k][2], photo: PIC[k as keyof typeof PIC] ?? PIC.radar }))} />
    </section>
  );
}
