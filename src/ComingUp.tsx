import { ChevronRight } from "lucide-react";
import { type Item, navigate } from "./lib";
import { Go } from "./Go";
import { comingUp, countFor, dayWords, daysTo } from "./season";

/** The next days people plan for. A figure appears only when the radar really holds something for that day. */
export function ComingUp({ items, now, onAsk }: { items: Item[]; now: number; onAsk: (q: string) => void }) {
  const list = comingUp(now);
  if (!list.length) return null;
  return (
    <section className="cu" aria-labelledby="cuTitle">
      <div className="cuHead"><h2 id="cuTitle">Coming up</h2><Go to="/season" go={navigate}>All dates</Go></div>
      <ul>{list.map(m => {
        const n = countFor(m, items, now), d = daysTo(m, now);
        const line = n ? `${n} near you` : m.line;
        const inside = <><strong>{dayWords(d)}</strong><b>{m.name}</b><small>{line}</small>{(m.to || n > 0) && <ChevronRight size={18} aria-hidden="true" />}</>;
        // Within the dial's reach the radar answers here; further away the full list does.
        return <li key={m.id}>{n > 0 && m.ask ? (d <= 3 ? <button type="button" onClick={() => onAsk(m.ask!)}>{inside}</button> : <Go to={`/radar?q=${encodeURIComponent(m.ask)}`} go={navigate}>{inside}</Go>) : m.to ? <Go to={m.to} go={navigate}>{inside}</Go> : <div>{inside}</div>}</li>;
      })}</ul>
    </section>
  );
}
