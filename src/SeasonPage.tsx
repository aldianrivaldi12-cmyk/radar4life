import { Word } from "./Word";
import { Say } from "./Say";
import { Row } from "./Row";
import { useEffect, useMemo, useState } from "react";
import { CalendarPlus, ChevronRight } from "lucide-react";
import { Go } from "./Go";
import { Horizon } from "./Horizon";
import { MOMENTS, comingUp, countFor, dayWords, daysTo, momentIcs, vibeFor, type Moment } from "./season";
import { feedItems, seasonName, whenLine } from "./feed";
import { threadPath } from "./talk";
import { priceTag, shortTitle } from "./priceTag";
import { TagText } from "./PriceTile";
import { ukClock } from "./today";
import { useOffers } from "./Pages";
import { type Item, type useLocation, effectiveType, navigate, useNow } from "./lib";
import "./feed.css";

const CHORE = /leaflet|volunteer|food ?bank|appeal|litter/i;
const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }).format(new Date(iso + "T12:00:00Z"));
const dayOf = (t: number) => ukClock(t).date, plus = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
function save(m: Moment) {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([momentIcs(m)], { type: "text/calendar;charset=utf-8" })); a.download = `radar4life-${m.id}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
/** The season in one place: what is on for the big day ahead near you, by day, then the dates to come. */
export function SeasonPage({ geo }: { geo: ReturnType<typeof useLocation> }) {
  const { loc } = geo, now = useNow(), tick = Math.floor(now / 600) * 600, today = dayOf(tick), wd = ukClock(tick).day;
  // Turning to another day changes the whole page: the scene, the tint and the list below.
  const days = MOMENTS.filter(m => m.end >= today), [pick, setPick] = useState(""), [turn, setTurn] = useState(""), face = days.find(m => m.id === turn) ?? days[0], noon = face ? Date.parse(face.start + "T12:00:00Z") / 1000 : tick, vibe = turn ? vibeFor(noon) : vibeFor(tick);
  useEffect(() => { const root = document.documentElement; root.dataset.vibe = vibe; return () => { root.dataset.vibe = vibeFor(Date.now() / 1000); }; }, [vibe]);
  const { items, err, retry } = useOffers({ lat: String(loc.lat), lng: String(loc.lng), radius: "25" }, `season,${loc.lat},${loc.lng}`);
  const list = useMemo(() => feedItems(items ?? [], [], tick).filter(i => !CHORE.test(i.title) && (i.source !== "openactive" || /\bfree\b/i.test(i.valueLabel) || MOMENTS.some(m => m.words?.test(i.title)))), [items, tick]);
  const ahead = comingUp(tick, 9), has = (m?: Moment) => !!m?.words && list.some(i => m.words!.test(i.title)), big = has(face) ? face : turn ? undefined : ahead.find(has) ?? ahead[0], first = face;
  const dated = (i: Item) => i.endAt - i.startAt < 3 * 86400, sat = plus(today, wd === 0 ? -1 : 6 - wd);
  const onDay = (from: string, to: string) => list.filter(i => dated(i) && dayOf(Math.max(i.startAt, tick)) <= to && dayOf(i.endAt) >= from);
  const tabs = [
    ...(big?.words ? [{ id: "big", label: seasonName(big), rows: list.filter(i => big.words!.test(i.title)) }] : []),
    { id: "today", label: "Today", rows: onDay(today, today) }, { id: "tomorrow", label: "Tomorrow", rows: onDay(plus(today, 1), plus(today, 1)) },
    { id: "weekend", label: "Weekend", rows: onDay(sat < today ? today : sat, plus(sat, 1)) }, { id: "week", label: "Next 7 days", rows: onDay(today, plus(today, 7)) },
    { id: "runs", label: "Exhibitions and runs", rows: list.filter(i => !dated(i) && i.officialEndAt && i.officialEndAt - tick < 90 * 86400 && ["tickets", "entertainment", "places"].includes(i.category)) },
  ].filter(t => t.rows.length);
  const [all, setAll] = useState(false), tab = tabs.find(t => t.id === pick) ?? tabs[0];
  const rows = tab ? [...tab.rows].sort((a, b) => (tab.id === "runs" ? a.endAt - b.endAt : Math.max(a.startAt, tick) - Math.max(b.startAt, tick)) || (a.distanceMiles ?? 99) - (b.distanceMiles ?? 99)) : [];
  const later = MOMENTS.filter(m => m.end >= today), here = loc.label === "your location" ? "near you" : /\d/.test(loc.label) ? `near ${loc.label}` : `around ${loc.label}`;
  const months = [...new Set(later.map(m => m.start.slice(0, 7)))];
  return (
    <div className="fx sn">
      <header className="snHead"><Horizon key={vibe} vibe={vibe} />
        <Word id="season" /><h1>What’s coming up</h1>
        {first && <><p className="snBig"><strong>{dayWords(daysTo(first, tick))}</strong><span>{daysTo(first, tick) > 1 ? "to " : ""}{first.name.replace(/ \(expected\)$/, "")}</span></p>
        <p className="snSun">{fmt(first.start, { weekday: "long", day: "numeric", month: "long" })}. {first.line}.</p>
        <div className="snDo"><button type="button" onClick={() => save(first)}><CalendarPlus size={18} aria-hidden="true" />Add to calendar</button>{first.to && <Go to={first.to} go={navigate}>{first.to === "/sales" ? "See the sales" : first.to === "/kids" ? "Kids eat free" : "What to do"}<ChevronRight size={18} aria-hidden="true" /></Go>}</div></>}
      </header>
      <div className="snTurn" role="group" aria-label="Turn to a day">{days.map(m => <button key={m.id} type="button" aria-pressed={m === face} className={m === face ? "on" : ""} onClick={e => { setTurn(m.id); setPick(""); e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" }); }}><b>{fmt(m.start, { day: "numeric" })}</b><small>{fmt(m.start, { month: "short" })}</small><span>{m.name.replace(/ \(expected\)$/, "").replace(/ bank holiday$/, "")}</span></button>)}</div>
      <section aria-labelledby="snNear"><h2 id="snNear"><Say>What’s on {here}</Say></h2>
        {items === null && !err && <div className="fxWait" role="status" aria-label="Loading"><i /></div>}
        {items === null && err && <div className="hrEmpty" role="alert"><p className="mNote">This did not load. Check your connection and try again.</p><button type="button" className="mQuickBtn" onClick={retry}>Try again</button></div>}
        {items !== null && !tabs.length && <p className="mNote">Nothing with a date near you yet. The dates below are for the whole UK.</p>}
        {tabs.length > 0 && <Row className="pk" label="When">{tabs.map(t => <button key={t.id} type="button" className={t === tab ? "on" : ""} aria-pressed={t === tab} onClick={() => { setPick(t.id); setAll(false); }}>{t.label}</button>)}</Row>}
        {rows.length > 0 && <ul className="snRows">{rows.slice(0, all ? 60 : 6).map(i => { const at = Math.max(i.startAt, tick), d = dayOf(tab!.id === "runs" ? i.endAt : at), t = priceTag(i.valueLabel, i.title); return (
          <li key={i.id}><Go to={threadPath(`item:${i.id}`)} go={navigate}><time dateTime={d}><small>{tab!.id === "runs" ? "Until" : d === today ? "Today" : fmt(d, { weekday: "short" })}</small><b>{fmt(d, { day: "numeric" })}</b><small>{fmt(d, { month: "short" })}</small></time><span><b>{shortTitle(i)}</b><small>{i.placeName.split(",")[0]}{i.distanceMiles != null ? `, ${i.distanceMiles.toFixed(1)} mi` : ""}</small><small>{whenLine(i, tick)?.text}</small></span>{t && <span className={"fxPrice k-" + effectiveType(i)}><TagText t={t} /></span>}</Go></li>); })}</ul>}
        {rows.length > 6 && !all && <button type="button" className="snMore" onClick={() => setAll(true)}>Show all {Math.min(60, rows.length)}</button>}
      </section>
      <section aria-labelledby="snDates"><h2 id="snDates"><Say>Dates for your calendar</Say></h2>
        {months.map(k => <div className="snMonth" key={k}><h3>{fmt(k + "-01", { month: "long", year: "numeric" })}</h3><ul>{later.filter(m => m.start.startsWith(k)).map(m => { const n = countFor(m, list, tick), body = <><b>{m.name}</b><small>{fmt(m.start, { weekday: "long" })}. {n ? `${n} near you.` : `${m.line}.`}</small></>; return (
          <li key={m.id}><time dateTime={m.start}><b>{fmt(m.start, { day: "numeric" })}</b><small>{dayWords(daysTo(m, tick))}</small></time>{m.to ? <Go to={m.to} go={navigate}><span>{body}</span><ChevronRight size={18} aria-hidden="true" /></Go> : <span>{body}</span>}<button type="button" aria-label={`Add ${m.name} to my calendar`} onClick={() => save(m)}><CalendarPlus size={20} aria-hidden="true" /></button></li>); })}</ul></div>)}
      </section>
    </div>
  );
}
