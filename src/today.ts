// "Free" must be true today: reads the days and dates a title itself names, so a Thursday class is never offered on a Tuesday.
export const startOfToday = (now: number) => now - (now % 86400);
/** An announcement that something does NOT run, entered by an organiser as if it were a session. */
export const NOTICE = /\b(christmas|xmas|festive|holiday|winter|summer|easter|half[- ]term) (break|closure|shutdown)\b|\bno (sessions?|class(es)?|training|club) (today|this|on|over|until|between)\b|\b(cancelled|canceled|postponed|not running|closed for)\b/i;
const WD_MAP: Record<string, number> = { sun: 0, mon: 1, tue: 2, tues: 2, wed: 3, thu: 4, thur: 4, thurs: 4, fri: 5, sat: 6 };
const parseAmPm = (h: string, m: string | undefined, ap: string) => {
  let hr = Number(h) % 12;
  if (ap.toLowerCase() === "pm") hr += 12;
  return hr * 60 + Number(m || 0);
};
const MON = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec";
const DAY_ROOT = "mon|tue|wed|thu|fri|sat|sun", DAY_WORD = `(${DAY_ROOT})(?:s|rs|urs|nes|ur)?(?:day)?s?`;
/** The weekdays a title names ("Thursdays 10am", "Sunday to Thursday", "Mon-Fri"), or null when it names none. 0 is Sunday. */
const daysOf = new Map<string, number[] | null>();
export function titleDays(title: string): number[] | null {
  let d = daysOf.get(title);
  if (d === undefined) { d = readDays(title); if (daysOf.size > 4000) daysOf.clear(); daysOf.set(title, d); }
  return d;
}
function readDays(title: string): number[] | null {
  const t = title.replace(/\(not [^)]*\)/gi, " ").replace(/(?<!(?:to|[-–&,/])\s*)\bsun\b(?!\s*(?:\d|to\b|[-–&,/]))/gi, " "); // the sun in the sky is not a Sunday; // "(not Tuesdays)" is an exception, not the day it runs
  if (/\b(every\s*day|daily|7\s*days)\b/i.test(t)) return null;
  const out = new Set<number>();
  const rest = t.replace(new RegExp(`\\b${DAY_WORD}\\s*(?:to|[-–])\\s*${DAY_WORD}\\b`, "gi"), (_m, a: string, b: string) => {
    const from = WD_MAP[a.toLowerCase()], to = WD_MAP[b.toLowerCase()];
    for (let d = from, n = 0; n < 7; d = (d + 1) % 7, n++) { out.add(d); if (d === to) break; }
    return " ";
  });
  for (const m of rest.matchAll(new RegExp(`\\b${DAY_WORD}\\b`, "gi"))) out.add(WD_MAP[m[1].toLowerCase()]);
  return out.size ? [...out].sort() : null;
}
/** First day named in a title ("28-31 Dec", ", 30 Dec"). "to 29 Dec" and "until 4 Jan" are end dates and are left out. */
export function titleStart(title: string, now: number): number | null {
  const m = new RegExp(`(\\b(?:to|until|till|by|before|ends?|from)\\s+)?\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s*[-–]\\s*\\d{1,2})?\\s+(${MON})[a-z]*\\b`, "i").exec(title);
  if (!m || (m[1] && !/^from/i.test(m[1]))) return null;
  const y = new Date(now * 1000).getUTCFullYear(), mon = MON.split("|").indexOf(m[3].toLowerCase());
  const at = Date.UTC(y, mon, Number(m[2])) / 1000;
  return at < now - 180 * 86400 ? Date.UTC(y + 1, mon, Number(m[2])) / 1000 : at; // "3 Jan" read in December is next year
}
const UK = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
export type UkClock = { day: number; min: number; date: string };
const clocks = new Map<number, UkClock>();
/** UK weekday (0 is Sunday), minutes since midnight and date. Kept per minute, because the radar asks for the same few hours thousands of times. */
export function ukClock(now: number): UkClock {
  const k = Math.floor(now / 60); let c = clocks.get(k);
  if (!c) {
    const p = UK.formatToParts(new Date(now * 1000)), v = (t: string) => p.find(x => x.type === t)?.value ?? "0";
    c = { day: WD_MAP[v("weekday").toLowerCase().slice(0, 3)], min: (Number(v("hour")) % 24) * 60 + Number(v("minute")), date: `${v("year")}-${v("month")}-${v("day")}` };
    if (clocks.size > 4000) clocks.clear();
    clocks.set(k, c);
  }
  return c;
}
const ukNow = ukClock;
/** The UK calendar day as "12-25". */
export const ukMonthDay = (now: number) => ukClock(now).date.slice(5);
/** Shops, cafes, museums and libraries are shut on Christmas Day. Dated events and things on the street (book swaps) are not touched. */
const shutForChristmas = (i: { title: string; source?: string; online?: boolean }, now: number) =>
  !i.online && ukMonthDay(now) === "12-25" && (i.source === "curated" || (i.source === "osm" && /: free (entry|to use)$/.test(i.title))
    || (i.source !== "osm" && ((i as { startAt?: number }).startAt ?? now) < startOfToday(now) && !/christmas|xmas|lights/i.test(i.title))); // an exhibition that runs for weeks is shut that day too
/*
  A timetable feed repeats "every Friday" and does not know that it is Christmas: on 25 December 2026 it gave 1,102 sessions at 290 places, and a pool that was shut led the radar with "On until 13:00".
  So on these three days a session counts only when somebody wrote it for that very day (GoodGym, parkrun) or its name says the day.
*/
export const feedGuess = (i: { title: string; source?: string; sourceUrl?: string | null; startAt: number }) =>
  i.source === "openactive" && ["12-25", "12-26", "01-01"].includes(ukMonthDay(i.startAt)) && !/goodgym\.org/.test(i.sourceUrl ?? "") && !/\b(parkrun|christmas|xmas|boxing day|new year)/i.test(i.title);
/** Chains that keep their shops shut on Boxing Day (read for 2026, sources in HOURS_26 of sales.ts; look again next December). */
const shutBoxing = (i: { source?: string; online?: boolean }, now: number) => !i.online && ukMonthDay(now) === "12-26" && /^(aldi|lidl|m&s|waitrose|next)\b/i.test((i as { placeName?: string }).placeName ?? "");
/** One honest line for the days when opening hours are not the usual ones, or null. */
export function holidayNote(now: number): { day: string; text: string } | null {
  const N: Record<string, [string, string]> = {
    "12-24": ["Christmas Eve", "Many places close early today."], "12-25": ["Christmas Day", "Most places are closed today. Shop offers still work online."],
    "12-26": ["Boxing Day", "Shorter hours today, and some places stay closed."], "12-28": ["Bank holiday", "Opening hours may differ today."],
    "12-31": ["New Year's Eve", "Many places close early today."], "01-01": ["New Year's Day", "Many places are closed today."],
  };
  const k = ukMonthDay(now), n = N[k];
  if (!n || (k === "12-28" && ukNow(now).day !== 1)) return null; // a Monday 28 December is the moved Boxing Day holiday
  return { day: n[0], text: n[1] };
}
/** Does this run today? False for a Thursday class on a Tuesday, for one that has already finished today, and for dates still to come. */
export function runsToday(i: { title: string; startAt: number; source?: string; sourceUrl?: string | null; online?: boolean }, now: number): boolean {
  if (feedGuess(i) || shutBoxing(i, now)) return false;
  if (shutForChristmas(i, now)) return false;
  if (/not bank holidays/i.test(i.title) && /^(Bank holiday|Christmas Day|New Year's Day)$/.test(holidayNote(now)?.day ?? "")) return false;
  if (i.startAt >= startOfToday(now) + 86400) return false;
  const from = titleStart(i.title, now);
  if (from !== null && from >= startOfToday(now) + 86400) return false;
  const days = titleDays(i.title);
  if (!days) return true;
  const uk = ukNow(now);
  if (!days.includes(uk.day)) return false;
  const tm = CLOCK.exec(i.title);
  return !tm || uk.min <= parseAmPm(tm[4], tm[5], tm[6]);
}
const CLOCK = /\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*[-–to]+\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i;
/** For a class with its own hours in the title: has it started yet today? */
export const startedToday = (i: { title: string }, now: number) => { const tm = titleDays(i.title) ? CLOCK.exec(i.title) : null; return !tm || ukNow(now).min >= parseAmPm(tm[1], tm[2], tm[3]); };
