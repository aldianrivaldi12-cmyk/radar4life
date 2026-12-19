// Weekly sessions strip for the Feed: groups official open-data sessions by London day. Pure functions: scripts/test-sessions-week.ts.
import { londonClock } from "./countdown";

export type WeekSession = { id: number; title: string; placeName: string; startAt: number; endAt: number; valueLabel: string; url: string | null; miles: number };
export type WeekDay = { key: string; label: string; date: string; sessions: WeekSession[] };

export const WEEK_DAYS = 7;
export const MIN_SESSIONS_TO_SHOW = 3;   // below this the strip stays away: three sessions is the least that makes a week worth showing
export const MAX_ROWS = 3;               // never a long list inside the Feed

const LONDON = "Europe/London";
const keyOf = (t: number) => new Date(t * 1000).toLocaleDateString("en-CA", { timeZone: LONDON });
const numOf = (key: string) => { const [y, m, d] = key.split("-").map(Number); return Date.UTC(y, m - 1, d) / 86400000; };
const keyFromNum = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);

export function buildWeek(sessions: WeekSession[], now: number): WeekDay[] {
  const today = numOf(keyOf(now));
  const days: WeekDay[] = [];
  for (let k = 0; k < WEEK_DAYS; k++) {
    const key = keyFromNum(today + k);
    const dt = new Date((today + k) * 86400000); // UTC midnight of that London date: weekday and day number are the London ones
    days.push({
      key,
      label: k === 0 ? "Today" : dt.toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short" }),
      date: String(dt.getUTCDate()),
      sessions: [],
    });
  }
  const byKey = new Map(days.map(d => [d.key, d]));
  for (const s of [...sessions].sort((a, b) => a.startAt - b.startAt || a.miles - b.miles)) {
    if (s.endAt <= now) continue;               // already over
    byKey.get(keyOf(s.startAt))?.sessions.push(s);
  }
  return days;
}

export const totalSessions = (days: WeekDay[]) => days.reduce((n, d) => n + d.sessions.length, 0);
export const showStrip = (days: WeekDay[]) => totalSessions(days) >= MIN_SESSIONS_TO_SHOW;
export const defaultDay = (days: WeekDay[]) => Math.max(0, days.findIndex(d => d.sessions.length > 0));

/** Provider titles often end with the day and time ("Lane Swim Fast Sat 06:00"). Drop that tail only when it matches the real start, since the row shows the time itself. */
export function cleanTitle(title: string, startAt: number): string {
  const m = title.match(/^(.*\S)\s+(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s+(\d{2}):(\d{2})$/);
  if (!m) return title;
  const wd = new Date(startAt * 1000).toLocaleDateString("en-GB", { timeZone: LONDON, weekday: "short" });
  const hm = new Date(startAt * 1000).toLocaleTimeString("en-GB", { timeZone: LONDON, hour: "2-digit", minute: "2-digit", hour12: false });
  return m[2] === wd && `${m[3]}:${m[4]}` === hm && m[1].length >= 3 ? m[1] : title;
}
export const priceText = (v: string) => (v.trim() ? v.trim() : "Free");
export const startText = (t: number) => londonClock(t);
