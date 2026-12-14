import { useState } from "react";
import { ArrowRight, CalendarPlus, Navigation } from "lucide-react";
import { type Item, navigate } from "./lib";
import { ukDate } from "./kids";
import "./season.css";

// A live "what can I actually go to" board. Every row is a real item from the radar; nothing is filled in.
const XMAS = /christmas|xmas|festive|santa|carol|grotto|nativity|winter (market|wonderland|fair|lights)|light (trail|switch)|panto/i;
const day = (s: number) => ukDate(s * 1000);
const part = (s: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", ...o }).format(new Date(s * 1000));
const dated = (i: Item) => i.endAt - i.startAt < 3 * 86400; // a real date, not an always-open place
const SHOP = /coupons|deals|clearance/;
const CHORE = /leaflet|preparation|volunteer|food ?bank|appeal|wrapping|litter|goodgym|parkrun/i; // helping out, not a day out
const run = (i: Item) => !dated(i) && i.endAt - i.startAt < 70 * 86400; // on for a while, with an end date

// The coming Saturday and Sunday (or what is left of this one), as UK calendar days.
function weekend(now: number) {
  const out: string[] = [];
  for (let d = 0; d < 7; d++) { const t = now + d * 86400, w = part(t, { weekday: "short" }); if (w === "Sat" || w === "Sun") out.push(day(t)); if (w === "Sun") break; }
  return out;
}

const icsStamp = (s: number) => new Date(s * 1000).toISOString().replace(/[-:]|\.\d{3}/g, "");
const icsText = (t: string) => t.replace(/\\/g, "\\\\").replace(/[,;]/g, m => "\\" + m).replace(/\r?\n/g, "\\n");
function addToCalendar(i: Item) {
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Radar4Life//EN", "BEGIN:VEVENT", `UID:r4l-${i.id}@radar4life.com`, `DTSTAMP:${icsStamp(Math.floor(Date.now() / 1000))}`,
    `DTSTART:${icsStamp(i.startAt)}`, `DTEND:${icsStamp(i.endAt)}`, `SUMMARY:${icsText(i.title)}`, `LOCATION:${icsText(`${i.placeName} ${i.postcode}`.trim())}`,
    `DESCRIPTION:${icsText(`Check the details before you go. ${i.website ?? i.sourceUrl ?? "https://radar4life.com"}`)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "radar4life-event.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export function SeasonBoard({ items, now, place }: { items: Item[]; now: number; place: string }) {
  const today = day(now), year = today.slice(0, 4), month = Number(today.slice(5, 7)), dom = Number(today.slice(8));
  const season = (month === 11 && dom >= 15) || month === 12;
  const toGo = season && month === 12 && dom <= 25 ? Math.round((Date.parse(`${year}-12-25`) - Date.parse(today)) / 86400000) : null;
  const live = items.filter(i => !i.online && i.endAt > now + 600 && !CHORE.test(i.title));
  const seen = new Set<string>();
  const when = (i: Item) => dated(i) ? Math.max(i.startAt, now) : run(i) ? i.endAt : now + 9e8;
  const uniq = live.filter(i => { const k = `${i.title}|${i.placeName}`.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => when(a) - when(b) || (a.distanceMiles ?? 99) - (b.distanceMiles ?? 99));
  const sats = weekend(now);
  const tabs = [
    ...(season ? [{ k: "xmas", label: "Christmas", list: uniq.filter(i => XMAS.test(i.title) && !SHOP.test(i.type)) }] : []),
    { k: "today", label: "Today", list: uniq.filter(i => dated(i) && !SHOP.test(i.type) && day(Math.max(i.startAt, now)) === today) },
    { k: "weekend", label: "Weekend", list: uniq.filter(i => (dated(i) || run(i)) && !SHOP.test(i.type) && sats.some(d => day(Math.max(i.startAt, now)) <= d && day(i.endAt) >= d)) },
    { k: "free", label: "Any day", list: uniq.filter(i => !dated(i) && !run(i) && i.type === "free") },
  ];
  const [pick, setPick] = useState<string | null>(null);
  const tab = tabs.find(t => t.k === pick) ?? tabs.find(t => t.list.length) ?? tabs[0];
  const rows = tab.list.slice(0, 3);

  return (
    <section className={"sb" + (season ? " xmas" : "")} aria-labelledby="sbTitle">
      <header className="sbHead">
        {season && <div className="sbLights" aria-hidden="true">{Array.from({ length: 11 }, (_, k) => <i key={k} />)}</div>}
        <div>
          <p>{season ? "Christmas near you" : "This week near you"}</p>
          <h3 id="sbTitle">Plan something good in {place}</h3>
        </div>
        {toGo !== null && <div className="sbCount"><b>{toGo}</b><span>{toGo === 1 ? "sleep" : toGo === 0 ? "today!" : "sleeps"}</span></div>}
      </header>
      <div className="sbTabs" role="group" aria-label="Choose what to show">
        {tabs.map(t => <button type="button" key={t.k} className={t.k === tab.k ? "on" : ""} aria-pressed={t.k === tab.k} onClick={() => setPick(t.k)}>{t.label}<u>{t.list.length}</u></button>)}
      </div>
      <ul className="sbList">
        {rows.map(i => {
          const link = i.website ?? i.sourceUrl, soon = Math.max(i.startAt, now);
          return (
            <li key={i.id}>
              <div className="sbDate">{dated(i) ? <><small>{part(soon, { weekday: "short" })}</small><b>{part(soon, { day: "numeric" })}</b></> : run(i) ? <><small>Until</small><b>{part(i.endAt - 1, { day: "numeric" })}</b></> : <><small>Any</small><b>day</b></>}</div>
              <div className="sbBody">
                {link ? <a href={link} target="_blank" rel="noopener noreferrer">{i.title}</a> : <span>{i.title}</span>}
                <p>{i.type === "free" && <em>Free</em>}{i.placeName}{i.distanceMiles != null && ` · ${i.distanceMiles.toFixed(1)} mi`}{dated(i) && i.startAt > now && ` · ${part(i.startAt, { hour: "2-digit", minute: "2-digit" })}`}</p>
              </div>
              {dated(i) && i.startAt > now && <button type="button" className="sbAct" aria-label={`Add ${i.title} to your calendar`} onClick={() => addToCalendar(i)}><CalendarPlus size={18} aria-hidden="true" /></button>}
              <a className="sbAct" aria-label={`Directions to ${i.placeName}`} href={`https://www.google.com/maps/dir/?api=1&destination=${i.lat},${i.lng}`} target="_blank" rel="noopener noreferrer"><Navigation size={18} aria-hidden="true" /></a>
            </li>
          );
        })}
      </ul>
      {!rows.length && <p className="sbEmpty">Nothing listed here yet. Try another tab, or widen your search on the radar.</p>}
      <button type="button" className="sbAll" onClick={() => navigate(tab.k === "free" ? "/radar?type=free" : "/radar?type=events")}>{tab.k === "free" ? "All free places" : "All events"} <ArrowRight size={16} aria-hidden="true" /></button>
    </section>
  );
}
