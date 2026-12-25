// The radar's judgement, all on this phone: what can really be used at a chosen hour, how good it is then, and why.
// It never invents: every reason comes from the opening hours, the dates, the forecast, the price label or the distance we hold.
import { type Item, isFreeWithSpend, isStanding, officialEnd } from "./lib";
import { openState, openUntil } from "./hours";
import { NOTICE, feedGuess, runsToday, startedToday, ukClock } from "./today";
import { forSome, freeForAll } from "./priceTag";
import { type Light, seasonLift } from "./season";
import { daypart, isDay, matches, parseQuery, relax, score, tasteTotal, type Parsed } from "./smart";

export type SkyHour = { t: number; c: number; mm: number; s?: 1 };
export type Hit = { item: Item; score: number; sure: boolean; why: string[] };
export type Moment = { at: number; now: boolean; day: number };

// ---------- time ----------
const HOUR = 3600;
/** Now, then every full hour from 8:00 to 22:00 for today and the next three days. */
export function moments(now: number): Moment[] {
  const out: Moment[] = [{ at: now, now: true, day: 0 }], first = Math.ceil((now + 60) / HOUR) * HOUR, today = ukClock(now).date;
  let day = 0, last = today;
  for (let t = first; day < 4; t += HOUR) {
    const c = ukClock(t);
    if (c.date !== last) { last = c.date; day++; if (day > 3) break; }
    if (c.min >= 480 && c.min <= 1320) out.push({ at: t, now: false, day });
  }
  return out;
}
const fmt = (t: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", ...o }).format(new Date(t * 1000));
export const clockText = (t: number) => fmt(t, { hour: "2-digit", minute: "2-digit" });
export const dayText = (m: Moment) => (m.day === 0 ? "Today" : m.day === 1 ? "Tomorrow" : fmt(m.at, { weekday: "long" }));
export const momentText = (m: Moment) => (m.now ? "Now" : `${dayText(m)}, ${clockText(m.at)}`);

// ---------- place ----------
const OUT = /\b(gardens?|parks?|walk(s|ing)?|parkrun|runs?|running|trail|farm|beach|playground|football|cycling|bike ride|woods?|woodland|nature|outdoors?|open air|street market|christmas market|zoo|nordic)\b/i;
const IN = /\b(museum|galler(y|ies)|librar(y|ies)|centre|center|cinema|theatre|hall|house|studio|indoors?|swim(ming)?|pool|gym|leisure|cathedral|church|academy|opera|coliseum|castle)\b/i;
/** Under the open sky? Null when the title and the venue do not say. */
export function outdoors(i: Item): boolean | null {
  if (["food", "supermarket", "fashion", "home", "fuel"].includes(i.category)) return false;
  const venue = (i.placeName || "").split(",")[0], text = `${i.title} ${venue}`;
  if (IN.test(text)) return false;
  return OUT.test(text) ? true : null;
}
export const skyAt = (sky: SkyHour[] | null | undefined, t: number) => sky?.find(h => t >= h.t && t < h.t + HOUR) ?? null;
export const isWet = (h: SkyHour | null) => !!h && h.mm >= 0.2;
export const skyText = (h: SkyHour | null) => (h ? `${Math.round(h.c)}°, ${isWet(h) ? (h.s ? "snow" : "rain") : "dry"}` : "");

// ---------- can it be used then? ----------
/** Hours that hold for a kind of place when OpenStreetMap has none: outside these we do not claim it is open. */
const usual = (i: Item): [number, number] | null =>
  i.source === "osm" && !/: free (entry|to use)$/.test(i.title) ? null // things on the street
  : i.category === "food" || i.category === "family" ? [690, 1260] : i.category === "supermarket" ? [480, 1200] : i.category === "tickets" ? [600, 1320] : [600, 1020];

const short = (i: Item) => i.endAt - i.startAt <= 14 * HOUR && i.startAt > 0;
/** Can somebody use this at that hour? `sure` is false when we hold no opening hours and only the usual ones fit. */
export function usableAt(i: Item, at: number, venueHours?: Map<string, string>): { ok: boolean; sure: boolean } {
  const no = { ok: false, sure: true };
  if (i.online || i.endAt <= at + 600 || NOTICE.test(i.title) || feedGuess(i)) return no;
  const same = ukClock(at).date;
  if (i.type === "events" || i.source === "openactive") {
    if (i.startAt > at) return ukClock(i.startAt).date === same && i.startAt - at <= 4 * HOUR ? { ok: true, sure: true } : no;
    if (short(i)) return { ok: true, sure: true };
  }
  if (!runsToday(i, at) || !startedToday(i, at)) return no;
  const hours = i.hours || venueHours?.get((i.placeName || "").toLowerCase()), o = openState(hours, at);
  if (o) return o.open ? { ok: true, sure: true } : no;
  const u = usual(i), min = ukClock(at).min;
  return u && (min < u[0] || min >= u[1]) ? no : { ok: true, sure: !u };
}
/** An exhibition without hours of its own is open when its museum is. */
export function venueHours(items: Item[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const i of items) if (i.hours && i.placeName) m.set(i.placeName.toLowerCase(), i.hours);
  return m;
}

// ---------- the scan ----------
export type ScanOpts = { at: number; now: number; sky?: SkyHour[] | null; taste?: Record<string, number>; ask?: Parsed; kindText?: (i: Item) => string; light?: Light };
export function scan(items: Item[], o: ScanOpts): Hit[] {
  const vh = venueHours(items), part = daypart(o.at).lift, sky = skyAt(o.sky, o.at), wet = isWet(sky), taste = o.taste ?? {}, liked = tasteTotal(taste), out: Hit[] = [];
  for (const i of items) {
    if (o.ask && !matches(i, o.ask, o.at, o.kindText?.(i) ?? "")) continue;
    const u = usableAt(i, o.at, vh);
    if (!u.ok) continue;
    const open = outdoors(i), why: string[] = [], hours = i.hours || vh.get((i.placeName || "").toLowerCase());
    let s = score(i, o.at, taste, part);
    if (!u.sure) s -= 1.2;
    if (!o.ask && forSome(i)) s -= 3;
    if (/\b(cocktails?|18\+)/i.test(i.title)) s -= 3; // fine to list, not to lead with
    if (sky && open !== null) s += wet ? (open ? -3 : 1.2) : (open && sky.c >= 8 ? 1 : 0);
    // After dark the park waits for tomorrow, unless it is a planned event.
    if (o.light === "night" && open && !short(i)) s -= 2;
    const season = seasonLift(i, o.at); s += season.s;
    const end = officialEnd(i), until = openUntil(hours, o.at);
    if (i.startAt > o.at) why.push(`Starts ${clockText(i.startAt)}`);
    else if (short(i)) why.push(`On until ${clockText(i.endAt)}`);
    else if (until) why.push(`Open until ${until}`);
    else if (hours?.trim() === "24/7") why.push("Open 24 hours");
    else if (!u.sure) why.push("Check the hours");
    if (end != null && !isStanding(i) && !short(i) && end - o.at < 36 * HOUR) why.push(ukClock(end).date === ukClock(o.at).date ? "Last day" : "Ends the next day");
    if (season.why) why.push(season.why);
    if (wet && open === false) why.push("Dry indoors"); else if (sky && !wet && open && o.light !== "night") why.push("Dry outside");
    if (liked >= 6 && (taste[i.category] ?? 0) / liked > 0.4) why.push("Your kind of thing");
    if (why.length < 3 && i.type === "free" && !isFreeWithSpend(i) && freeForAll(i)) why.push("Nothing to buy");
    out.push({ item: i, score: s, sure: u.sure, why: why.slice(0, 3) });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Boxes of swapped books and the like: always there and nice to find, but never what a radar should shout about. */
export const SHELF = /book ?(swap|exchange|share)|(little|free) (free )?library\b(?!: free)|telephone box|phone box|book box|phone ?books?|book transformer|\bexchange$|'s library$|community fridge|give box/i;
/** Also the ones named after their street: "Lowther Road" with "Free books" is a box of books, not a place to send somebody to. */
export const isShelf = (i: { title: string; placeName: string; valueLabel?: string }) => i.valueLabel === "Free books" || SHELF.test(`${i.title} ${i.placeName}`);

/** How much can be used at each hour, for the bars above the time dial. */
export function perHour(items: Item[], ms: Moment[], ask?: Parsed, kindText?: (i: Item) => string): number[] {
  const vh = venueHours(items), real = items.filter(i => !isShelf(i) && (!ask || matches(i, ask, ms[0].at, kindText?.(i) ?? "")));
  return ms.map(m => { let n = 0; for (const i of real) if (usableAt(i, m.at, vh).ok) n++; return n; });
}
/** When little can be used now: the next hour that offers clearly more. */
export function nextGood(counts: number[]): number | null {
  if (counts[0] >= 4) return null;
  const k = counts.findIndex((n, j) => j > 0 && n >= Math.max(5, counts[0] * 2));
  return k > 0 ? k : null;
}

// ---------- the question ----------
export type Ask = { /** with the hour taken out (the dial has it) */ parsed: Parsed; /** as it was asked */ asked: Parsed; labels: string[]; step: number | null };
/** Reads a plain sentence. The time in it turns the dial to the hour of that day with the most answers; the rest is what to look for. */
export function readAsk(q: string, ms: Moment[], items?: Item[], kindText?: (i: Item) => string): Ask | null {
  if (!q.trim()) return null;
  const p = parseQuery(q), min = (m: Moment) => ukClock(m.at).min;
  const fits = (m: Moment) => p.when === "tonight" ? m.day === 0 && min(m) >= 1080 : p.when === "tomorrow" ? m.day === 1 && min(m) >= 600 && min(m) <= 1140
    : p.when === "weekend" ? [0, 6].includes(ukClock(m.at).day) && min(m) >= 600 && min(m) <= 1140 : p.when === "day" ? min(m) >= 600 && min(m) <= 1140 && isDay(p.on, m.at) : (p.when === "today" || p.openNow) && m.now;
  const at = ms.map((_, k) => k).filter(k => fits(ms[k]));
  // A weekend further than the dial reaches stays in the question itself.
  const parsed = p.when && !at.length ? p : { ...p, when: undefined, openNow: false };
  let step: number | null = at.length ? at[0] : null;
  if (items && !p.when && !p.openNow) { const n = perHour(items, ms, parsed, kindText); if (n[0] === 0) { const k = n.findIndex(x => x > 0); if (k > 0) step = k; } }
  if (items && at.length > 1) { const n = perHour(items, at.map(k => ms[k]), parsed, kindText); step = at[n.indexOf(Math.max(...n))]; }
  return { parsed, asked: p, labels: p.labels, step };
}
/** Looks, and when nothing fits lets go of one wish at a time, saying which. */
export function answer(items: Item[], o: ScanOpts): { hits: Hit[]; dropped: string | null } {
  const hits = scan(items, o);
  if (hits.length || !o.ask) return { hits, dropped: null };
  for (const r of relax(o.ask)) { const h = scan(items, { ...o, ask: r.p }); if (h.length) return { hits: h, dropped: r.dropped }; }
  return { hits: [], dropped: null };
}
