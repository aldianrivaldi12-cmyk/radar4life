import { useMemo, useState } from "react";
import { ExternalLink } from "lucide-react";
import { MAX_ROWS, buildWeek, cleanTitle, defaultDay, priceText, showStrip, startText, type WeekSession } from "./sessionsWeek";
import { navigate } from "./lib";

// One calm strip between posts: seven days, tap a day, at most three sessions. Official open data only; shown only when there is something to show.
export function FeedSessions({ sessions, now }: { sessions: WeekSession[]; now: number }) {
  const days = useMemo(() => buildWeek(sessions, now), [sessions, now]);
  const [pick, setPick] = useState<number | null>(null);
  if (!showStrip(days)) return null;
  const idx = pick != null && days[pick]?.sessions.length ? pick : defaultDay(days);
  const day = days[idx];
  const rows = day.sessions.slice(0, MAX_ROWS);
  const more = day.sessions.length - rows.length;
  return (
    <section className="fdWeek" aria-label="Sessions this week near you">
      <div className="fdWeekHead"><b>Sessions this week near you</b><span>Official open data · within 15 mi</span></div>
      <div className="fdWeekDays" role="tablist" aria-label="Pick a day">
        {days.map((d, i) => (
          <button key={d.key} type="button" role="tab" aria-selected={i === idx} disabled={d.sessions.length === 0}
            className={"fdWeekDay" + (i === idx ? " on" : "")} onClick={() => setPick(i)}
            aria-label={`${d.label} ${d.date}: ${d.sessions.length} sessions`}>
            <i>{d.label}</i><b>{d.date}</b><u>{d.sessions.length || "–"}</u>
          </button>
        ))}
      </div>
      <ul className="fdWeekList">
        {rows.map(s => {
          const inner = (
            <>
              <time>{startText(s.startAt)}</time>
              <span><b>{cleanTitle(s.title, s.startAt)}</b><small>{s.placeName} · {priceText(s.valueLabel)} · {s.miles.toFixed(1)} mi</small></span>
              {s.url && <ExternalLink size={14} aria-hidden="true" />}
            </>
          );
          return <li key={s.id}>{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{inner}</a> : <div>{inner}</div>}</li>;
        })}
      </ul>
      {more > 0 && <button type="button" className="fdWeekMore" onClick={() => navigate("/radar?cat=sessions")}>{more} more on {day.label === "Today" ? "today" : day.label} · see the Radar</button>}
    </section>
  );
}
