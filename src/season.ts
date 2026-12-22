// The time of year, and how it works with the rest: the days people plan for, the light outside, and what that changes on the radar.
// Every date was checked on 22 Dec 2026 (bank holidays: GOV.UK lists; half term: most English councils). A date set by the moon is marked "expected".
import type { Item } from "./lib";
import { ukClock } from "./today";

export type Moment = { id: string; name: string; start: string; end: string; from: string; words?: RegExp; ask?: string; to?: string; line: string };
export type Vibe = "christmas" | "newyear" | "winter" | "valentine" | "spring" | "easter" | "summer" | "autumn" | "halloween" | "bonfire";
/** `from` is the first day it is worth mentioning. In date order. */
export const MOMENTS: Moment[] = [
  { id: "christmas", name: "Christmas Day", start: "2026-12-25", end: "2026-12-25", from: "2026-12-01", words: /christmas|xmas|festive|santa|carol|grotto|nativity|panto/i, ask: "christmas", line: "Most places are closed" },
  { id: "boxing", name: "Boxing Day sales", start: "2026-12-26", end: "2026-12-26", from: "2026-12-12", words: /boxing day/i, to: "/sales", line: "Shop by shop, with dates" },
  { id: "meter", name: "Read your meter", start: "2026-12-31", end: "2026-12-31", from: "2026-12-14", to: "/january", line: "Energy prices rise the next day" },
  { id: "newyear", name: "New Year’s Day", start: "2027-01-01", end: "2027-01-01", from: "2026-12-18", words: /new year|hogmanay|\bnye\b/i, ask: "new year", line: "Many places are closed" },
  { id: "burns", name: "Burns Night", start: "2027-01-25", end: "2027-01-25", from: "2027-01-05", words: /burns (night|supper)|ceilidh/i, ask: "burns night", line: "Suppers and ceilidhs" },
  { id: "birds", name: "Big Garden Birdwatch", start: "2027-01-29", end: "2027-01-31", from: "2027-01-08", words: /birdwatch|bird walk/i, ask: "birdwatch", line: "Count birds for an hour, free" },
  { id: "lunar", name: "Lunar New Year", start: "2027-02-06", end: "2027-02-06", from: "2027-01-20", words: /lunar new year|chinese new year|lion dance/i, ask: "lunar new year", line: "Year of the Goat" },
  { id: "pancake", name: "Pancake Day", start: "2027-02-09", end: "2027-02-09", from: "2027-01-25", words: /pancake/i, ask: "pancake", line: "Flour, eggs, milk: a cheap treat" },
  { id: "valentine", name: "Valentine’s Day", start: "2027-02-14", end: "2027-02-14", from: "2027-01-30", words: /valentine'?s (day|dinner|menu|special|night)|galentine/i, ask: "valentine's", line: "Ideas that cost little" },
  { id: "halfterm", name: "Half term", start: "2027-02-15", end: "2027-02-19", from: "2027-01-30", words: /half[- ]term/i, ask: "half term", to: "/kids", line: "Most of England; Wales is a week earlier" },
  { id: "mothers", name: "Mother’s Day", start: "2027-03-07", end: "2027-03-07", from: "2027-02-18", words: /mother'?s day|mothering/i, ask: "mother's day", line: "Plan a free day out together" },
  { id: "eid", name: "Eid al-Fitr (expected)", start: "2027-03-09", end: "2027-03-10", from: "2027-02-24", words: /\beid\b/i, ask: "eid", line: "The date follows the moon" },
  { id: "patrick", name: "St Patrick’s Day", start: "2027-03-17", end: "2027-03-17", from: "2027-03-05", words: /st\.? patrick/i, ask: "st patrick", line: "Bank holiday in Northern Ireland" },
  { id: "easter", name: "Easter Sunday", start: "2027-03-28", end: "2027-03-28", from: "2027-03-08", words: /easter|egg hunt/i, ask: "easter", line: "Four-day weekend for most of the UK" },
  { id: "may1", name: "Early May bank holiday", start: "2027-05-03", end: "2027-05-03", from: "2027-04-18", line: "The first long weekend of May" },
  { id: "may2", name: "Spring bank holiday", start: "2027-05-31", end: "2027-05-31", from: "2027-05-14", line: "The second long weekend of May" },
];
const DAY = 86400;
const dayNo = (iso: string) => Date.parse(iso + "T00:00:00Z") / 1000 / DAY;
export const daysTo = (m: Moment, now: number) => dayNo(m.start) - dayNo(ukClock(now).date);
export const dayWords = (n: number) => (n <= 0 ? "Today" : n === 1 ? "Tomorrow" : `${n} days`);
/** What to look forward to: started being worth a mention, not over yet. */
export const comingUp = (now: number, max = 4): Moment[] => { const d = ukClock(now).date; return MOMENTS.filter(m => m.from <= d && m.end >= d).slice(0, max); };

/** The look of the day: a big day while it is near, else the season. The rim of the radar, the horizon and the tint of the page all follow it. */
export function vibeFor(now: number): Vibe {
  const d = ukClock(now).date, md = d.slice(5), easter = MOMENTS.find(m => m.id === "easter" && m.start.slice(0, 4) === d.slice(0, 4));
  if (md >= "12-01" && md <= "12-30") return "christmas";
  if (md >= "12-31" || md <= "01-02") return "newyear";
  if (md <= "01-06") return "christmas"; // to Twelfth Night
  if (md >= "02-08" && md <= "02-14") return "valentine";
  if (easter) { const n = daysTo(easter, now); if (n <= 9 && n >= -1) return "easter"; }
  if (md >= "10-24" && md <= "10-31") return "halloween";
  if (md >= "11-01" && md <= "11-05") return "bonfire";
  return md < "03-01" ? "winter" : md < "06-01" ? "spring" : md < "09-01" ? "summer" : md < "12-01" ? "autumn" : "winter";
}
/** One friendly line under the title: the next big day and the light outside. */
export function dayLine(now: number, lat: number, lng: number): string {
  const m = MOMENTS.find(x => x.id !== "meter" && x.id !== "boxing" && x.from <= ukClock(now).date && x.end >= ukClock(now).date), n = m ? daysTo(m, now) : 0;
  const name = m?.name.replace(/ \(expected\)$/, "").replace(/^Christmas Day$/, n > 0 ? "Christmas" : "Christmas Day") ?? "", s = sunTimes(now, lat, lng), next = s && now > s.set ? sunTimes(now + DAY, lat, lng) : s;
  const clock = (t: number) => { const x = ukClock(t).min; return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`; };
  const sun = !s || !next ? "" : now < s.rise ? `Sunrise around ${clock(s.rise)}.` : now < s.set ? `Sunset around ${clock(s.set)}.` : `Sunrise around ${clock(next.rise)}.`;
  return [m ? (n <= 0 ? `It is ${name}.` : n === 1 ? `${name} is tomorrow.` : `${n} days to ${name}.`) : "", sun].filter(Boolean).join(" ");
}

/** One all-day entry for the phone's calendar, with a nudge the morning before. */
export function momentIcs(m: Moment): string {
  const d = (iso: string, add = 0) => new Date(Date.parse(iso + "T00:00:00Z") + add * 864e5).toISOString().slice(0, 10).replace(/-/g, ""), esc = (t: string) => t.replace(/([\\;,])/g, "\\$1");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Radar4Life//Season//EN", "BEGIN:VEVENT", `UID:r4l-day-${m.id}-${d(m.start)}@radar4life.com`, `DTSTAMP:${d(m.from)}T080000Z`, `DTSTART;VALUE=DATE:${d(m.start)}`, `DTEND;VALUE=DATE:${d(m.end, 1)}`,
    `SUMMARY:${esc(m.name)}`, `DESCRIPTION:${esc(`${m.line}. Free and cheap ideas: https://radar4life.com/season`)}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${esc(m.name)}`, "TRIGGER:-PT15H", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n") + "\r\n";
}

const CHORE = /leaflet|volunteer|food ?bank|appeal|litter/i;
/** Things of the season come forward while it lasts, and step back once the day has passed. */
export function seasonLift(i: Pick<Item, "title">, at: number): { s: number; why: string | null } {
  const d = ukClock(at).date;
  for (const m of MOMENTS) {
    if (!m.words?.test(i.title)) continue;
    if (d > m.end) return { s: -2, why: null };
    if (d >= m.from && !CHORE.test(i.title)) return { s: 1.5, why: `For ${m.name.replace(/ (Day|Sunday)$/, "").replace(/ \(expected\)$/, "")}` };
  }
  return { s: 0, why: null };
}
/** How many things for this moment are near you: still to come or running, not chores. */
export const countFor = (m: Moment, items: Item[], now: number) => (m.words ? items.filter(i => !i.online && i.endAt > now + 600 && m.words!.test(i.title) && !CHORE.test(i.title)).length : 0);

// ---------- light outside ----------
const rad = Math.PI / 180;
/** Sunrise and sunset for a place and day, to about two minutes (the usual almanac formula). Null when the sun does not set or rise. */
export function sunTimes(at: number, lat: number, lng: number): { rise: number; set: number } | null {
  const noonUtc = Math.floor(at / DAY) * DAY + DAY / 2, n = noonUtc / DAY + 2440587.5 - 2451545 + 0.0008, J = n - lng / 360;
  const M = (357.5291 + 0.98560028 * J) % 360, C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad), L = (M + C + 180 + 102.9372) % 360;
  const transit = J + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad), dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
  const cos = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
  if (Math.abs(cos) > 1) return null;
  const h = Math.acos(cos) / rad / 360, unix = (j: number) => Math.round((j + 2451545 - 2440587.5) * DAY);
  return { rise: unix(transit - h), set: unix(transit + h) };
}
export type Light = "day" | "dusk" | "night";
export function lightAt(at: number, lat: number, lng: number): Light {
  const s = sunTimes(at, lat, lng);
  if (!s) return "day";
  if (Math.abs(at - s.rise) < 2100 || Math.abs(at - s.set) < 2100) return "dusk";
  return at > s.rise && at < s.set ? "day" : "night";
}
