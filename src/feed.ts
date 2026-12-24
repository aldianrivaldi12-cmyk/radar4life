// What the Feed shows and in which order. The same judgement as the radar (one brain), plus what a feed needs: news first, range, and a fresh order every day.
// Nobody can pay to move up. Votes count, but on a log scale: the first ten matter as much as the next hundred.
import { type Item, formatStart, isPastDated, isStanding, officialEnd } from "./lib";
import { isShelf, usableAt, venueHours } from "./engine";
import { openState } from "./hours";
import { NOTICE, ukClock } from "./today";
import { cat6Of, isFamilyItem } from "./categories";
import { effectiveType } from "./lib";
import { withYear } from "./ends";
import { forSome, freeForAll, priceTag } from "./priceTag";
import { comingUp, seasonLift, type Moment } from "./season";
import { groupRepeats, score } from "./smart";

const DAY = 86400;
export type Sort = "best" | "new" | "ending" | "top";
export const SORTS: [Sort, string, string][] = [["best", "Best", "A mix of near, new and ending"], ["new", "New", "Latest finds first"], ["ending", "Ending soon", "Before they are gone"], ["top", "Most liked", "By your votes"]];
export type Topic = { id: string; label: string; test: (i: Item) => boolean };
const cat = (c: string) => (i: Item) => cat6Of(i) === c;
const TOPICS: Topic[] = [
  { id: "all", label: "Everything", test: () => true },
  { id: "free", label: "Free", test: i => effectiveType(i) === "free" && freeForAll(i) },
  { id: "kids", label: "Kids", test: isFamilyItem },
  { id: "daysout", label: "Days out", test: i => cat("tickets")(i) || cat("places")(i) },
  { id: "classes", label: "Classes and sport", test: cat("sessions") },
  { id: "food", label: "Food", test: cat("food") },
  { id: "shops", label: "Shops", test: cat("shops") },
  { id: "money", label: "Money help", test: cat("money") },
];
/** The big day ahead gets its own topic while the Feed really holds something for it. */
export function topicsFor(items: Item[], now: number): Topic[] {
  const m = comingUp(now, 9).find(x => x.words && items.filter(i => x.words!.test(i.title)).length >= 3);
  const day: Topic[] = m ? [{ id: "season", label: seasonName(m), test: i => m.words!.test(i.title) }] : [];
  return [TOPICS[0], ...day, ...TOPICS.slice(1)].filter(t => t.id === "all" || items.some(t.test));
}
export const seasonName = (m: Moment) => m.name.replace(/ \(expected\)$/, "").replace(/^(Christmas|New Year’s|Easter) (Day|Sunday)$/, (_, a: string) => a.replace("’s", ""));

const short = (i: Item) => i.startAt > 0 && i.endAt - i.startAt <= 14 * 3600;
/** A place that swimmers book by the hour is a timetable, not news. */
const timetable = (i: Item) => i.source === "openactive" && !/\bfree\b/i.test(i.valueLabel);
/** What may stand in the Feed at all. */
export function feedItems(local: Item[], online: Item[], now: number): Item[] {
  const seen = new Set<string>();
  return groupRepeats([...local.filter(i => !i.online), ...online]).filter(i => {
    if (i.endAt <= now + 600 || isPastDated(i, now) || NOTICE.test(i.title) || isShelf(i)) return false;
    if (short(i) && i.startAt > now + 8 * DAY) return false;
    if (i.source === "osm" && !/: free (entry|to use)/.test(i.title)) return false;
    const k = `${i.title}|${i.placeName}`.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true;
  });
}

const fmt = (t: number, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", ...o }).format(new Date(t * 1000));
const clock = (t: number) => fmt(t, { hour: "2-digit", minute: "2-digit" });
const dayGap = (t: number, now: number) => Math.round((Date.parse(ukClock(t).date) - Date.parse(ukClock(now).date)) / DAY / 1000);
export const shortDate = (t: number) => fmt(t, { day: "numeric", month: "short", ...withYear(t) });
/** One plain line: when. `hot` when it is on right now or about to go. */
export function whenLine(i: Item, now: number, vh?: Map<string, string>): { text: string; tone: "on" | "soon" | "plain" } | null {
  if (short(i)) {
    if (i.startAt <= now) return { text: `On until ${clock(i.endAt)}`, tone: "on" };
    const d = dayGap(i.startAt, now);
    return d === 0 ? { text: `Today, ${clock(i.startAt)}`, tone: "on" } : d === 1 ? { text: `Tomorrow, ${clock(i.startAt)}`, tone: "plain" } : { text: formatStart(i.startAt).replace("Starts ", ""), tone: "plain" };
  }
  const end = officialEnd(i), left = end == null || isStanding(i) ? null : dayGap(end, now);
  if (i.startAt > now + 3600) return { text: `Starts ${dayGap(i.startAt, now) === 1 ? "tomorrow" : shortDate(i.startAt)}`, tone: "plain" };
  if (left != null && left <= 1) return { text: left <= 0 ? "Last day" : "Ends tomorrow", tone: "soon" };
  const o = i.online ? null : openState(i.hours || vh?.get((i.placeName || "").toLowerCase()), now);
  if (o?.open) return { text: o.text.replace("Open now · closes", "Open until").replace("Open 24/7", "Open 24 hours"), tone: "on" };
  if (left != null && left <= 60) return { text: `Until ${shortDate(end!)}`, tone: "plain" };
  if (o) return { text: o.text.replace("Closed · opens", "Opens"), tone: "plain" };
  return null;
}

const hash = (s: string) => { let h = 7; for (let k = 0; k < s.length; k++) h = Math.imul(h ^ s.charCodeAt(k), 0x01000193); h ^= h >>> 15; h = Math.imul(h, 0x5bd1e995); return (h ^ (h >>> 13)) >>> 0; };
const liked = (i: Item) => (i.hot ?? 0) - (i.cold ?? 0);
/** Was it added since then? Sessions roll in by the hundred and are never "new". */
export const addedSince = (i: Item, t: number) => i.source !== "openactive" && i.source !== "osm" && !i.branch && (i.addedAt ?? 0) > t;

export type Rank = { now: number; taste?: Record<string, number>; talk?: Record<string, number>; sort?: Sort };
export function worth(i: Item, o: Rank, vh: Map<string, string>): number {
  const { now } = o, day = ukClock(now).date;
  let s = score(i, now, o.taste ?? {}, []);
  if (i.online) s += 0.6; else if ((i.distanceMiles ?? 99) > 10) s -= 0.8;
  if (addedSince(i, now - DAY)) s += 2.5; else if (addedSince(i, now - 3 * DAY)) s += 1.5; else if (addedSince(i, now - 7 * DAY)) s += 0.7;
  const v = liked(i), c = o.talk?.[`item:${i.id}`] ?? 0;
  s += Math.sign(v) * Math.log10(1 + Math.abs(v)) * 2 + Math.log10(1 + c) * 1.5;
  s += seasonLift(i, now).s;
  if (i.ogImageUrl || i.imageUrl) s += 1.2;
  if (i.type === "free" && freeForAll(i)) s += 0.8;
  if (forSome(i)) s -= 2.2;
  if (/\b(cocktails?|18\+)/i.test(i.title)) s -= 3;
  if (isStanding(i)) s -= 1;
  if (!i.online && !short(i) && usableAt(i, now, vh).ok) s += 0.8;
  if (timetable(i)) s -= 1;
  return s + (hash(`${i.id}${day}`) % 100) / 60; // a new order every morning, the same all day
}
const stemOf = (i: Item) => i.title.toLowerCase().replace(/[^a-z ]/g, "").split(" ").slice(0, 3).join(" ");
/** Puts range into a ranked list: kinds take turns, no place or wording twice in a row, timetables thinly spread, food and age tickets never first. */
export function mix(list: { i: Item; s: number }[]): Item[] {
  const pool = [...list], out: Item[] = [];
  while (pool.length) {
    let best = 0, top = -Infinity;
    const last = out.slice(-8), n = Math.min(pool.length, 70);
    for (let k = 0; k < n; k++) {
      const { i, s } = pool[k]; let v = s;
      last.forEach((p, j) => {
        const back = last.length - j; // 1 is the post just above
        if (cat6Of(p) === cat6Of(i)) v -= back === 1 ? 2.4 : back === 2 ? 1.2 : 0.3;
        if (p.placeName === i.placeName) v -= 7;
        if (stemOf(p) === stemOf(i)) v -= 4;
        if (back === 1 && p.online && i.online) v -= 0.8;
        if (timetable(p) && timetable(i)) v -= 3;
      });
      if (last.length > 1 && last.slice(-2).every(p => cat6Of(p) === cat6Of(i))) v -= 6;
      if (!out.length && (cat6Of(i) === "food" || i.online || forSome(i))) v -= 6; // the first post is for everybody
      if (v > top) { top = v; best = k; }
    }
    out.push(pool.splice(best, 1)[0].i);
  }
  return out;
}
export function rank(items: Item[], o: Rank): Item[] {
  const { now } = o, vh = venueHours(items), sort = o.sort ?? "best";
  if (sort === "new") return items.filter(i => i.source !== "openactive" && i.source !== "osm" && !i.branch && i.addedAt).sort((a, b) => b.addedAt! - a.addedAt! || a.id - b.id);
  if (sort === "ending") return items.filter(i => { const e = officialEnd(i); return e != null && !isStanding(i) && !timetable(i) && e - now < 21 * DAY; }).sort((a, b) => officialEnd(a)! - officialEnd(b)!);
  const all = items.map(i => ({ i, s: worth(i, o, vh) })).sort((a, b) => b.s - a.s);
  if (sort === "top") return all.filter(x => liked(x.i) > 0).sort((a, b) => liked(b.i) - liked(a.i) || b.s - a.s).map(x => x.i);
  return mix(all);
}
/** For the "going soon" post: real end dates today or tomorrow, not the end of a swim. */
export const lastChance = (items: Item[], now: number) => items.filter(i => { const e = officialEnd(i); return e != null && !isStanding(i) && !short(i) && i.startAt <= now && dayGap(e, now) <= 1; }).sort((a, b) => officialEnd(a)! - officialEnd(b)!);

// ---------- the stories on top ----------
export type Deck = { id: string; name: string; line: string; items: Item[] };
const forAll = (i: Item) => !forSome(i) && !timetable(i) && !/\b(cocktails?|18\+)/i.test(i.title);
/** Five for today: the same five all day, for everybody, at most two of a kind, near things first when there are any. */
export function dailyFive(items: Item[], now: number): Item[] {
  // Judged as at eleven this morning, so the five do not shuffle while the day goes on; what is over drops out by itself.
  const at = now - (ukClock(now).min - 660) * 60;
  const best = rank(items.filter(i => forAll(i) && !!priceTag(i.valueLabel, i.title) && (!short(i) || dayGap(i.startAt, now) <= 0)), { now: at }), out: Item[] = [], n = new Map<string, number>();
  const take = (l: Item[], max: number) => { for (const i of l) { if (out.length >= max) return; const c = cat6Of(i); if (out.includes(i) || (n.get(c) ?? 0) >= 2 || out.some(o => o.placeName === i.placeName || stemOf(o) === stemOf(i))) continue; n.set(c, (n.get(c) ?? 0) + 1); out.push(i); } };
  take(best.filter(i => !i.online && (i.distanceMiles ?? 99) <= 12), 3); take(best, 5);
  return out;
}
export function decks(items: Item[], now: number, seen: number): Deck[] {
  const vh = venueHours(items), best = rank(items.filter(forAll), { now }), out: Deck[] = [];
  const add = (id: string, name: string, line: string, l: Item[], min: number) => { if (l.length >= min) out.push({ id, name, line, items: l.slice(0, 10) }); };
  add("five", "Today’s five", "Picked for today", dailyFive(items, now), 3);
  const s = topicsFor(items, now).find(t => t.id === "season"); if (s) add("season", s.label, "For the days ahead", best.filter(s.test), 3);
  add("open", "Free now", "Open and nothing to pay", best.filter(i => !i.online && i.type === "free" && freeForAll(i) && usableAt(i, now, vh).ok && usableAt(i, now, vh).sure && (!short(i) || i.startAt <= now)), 2);
  add("new", "Just in", "New on the radar", rank(items, { now, sort: "new" }).filter(i => forAll(i) && addedSince(i, Math.min(seen || now, now - 3 * DAY))), 2);
  add("last", "Last chance", "Ends today or tomorrow", lastChance(items.filter(forAll), now), 2);
  return out;
}
