// The "smart" layer, all on this device: no account, no cookies, nothing sent to a server.
// - score(): what is best to see right now (time left, distance, open now, saving, what you like)
// - why(): a short reason shown on the top picks
// - parseQuery(): plain-English search ("free for kids this weekend", "coffee under £3")
// - taste: categories you open and save, kept in localStorage on this phone only
import { type Item, isFreeWithSpend, isOpenNow, officialEnd } from "./lib";
import { openState } from "./hours";
import { outdoors } from "./engine";
import { kinMatch } from "./kin";

const TASTE_KEY = "r4l_taste";
type Taste = Record<string, number>;
export function getTaste(): Taste { try { return JSON.parse(localStorage.getItem(TASTE_KEY) || "{}") as Taste; } catch { return {}; } }
export function bump(cat: string, w = 1) {
  try {
    const t = getTaste(); t[cat] = Math.min(50, (t[cat] ?? 0) + w);
    localStorage.setItem(TASTE_KEY, JSON.stringify(t));
  } catch { /* storage blocked: no personal picks */ }
}
export const tasteTotal = (t: Taste) => Object.values(t).reduce((a, b) => a + b, 0);
export function forgetTaste() { try { localStorage.removeItem(TASTE_KEY); } catch { /* storage blocked */ } }

// Time of day decides the greeting and which kinds get a small lift.
export function daypart(now: number) {
  const d = new Date(now * 1000), h = d.getHours(), wd = d.getDay(), weekend = wd === 0 || wd === 6;
  if (h < 11) return { key: "morning", label: "This morning", lift: ["food", "supermarket"] };
  if (h < 15) return { key: "lunch", label: weekend ? "This afternoon" : "Lunchtime", lift: weekend ? ["family", "community", "food"] : ["food", "supermarket"] };
  if (h < 18) return { key: "afternoon", label: "This afternoon", lift: weekend ? ["family", "community"] : ["supermarket", "food", "family"] };
  return { key: "evening", label: "This evening", lift: ["entertainment", "tickets", "community", "food"] };
}

const fmtH = (s: number) => s < 3600 ? `${Math.max(1, Math.round(s / 60))} min` : `${Math.round(s / 3600)} h`;
export function score(i: Item, now: number, taste: Taste = {}, lift: string[] = []): number {
  let s = 0;
  const end = officialEnd(i);
  const left = end != null ? end - now : Infinity, until = i.startAt - now, started = until <= 0;
  if (started && end != null) s += left < 3 * 3600 ? 5 : left < 12 * 3600 ? 3.5 : left < 36 * 3600 ? 2 : left < 7 * 86400 ? 0.8 : 0;
  else if (!started) s += until < 6 * 3600 ? 3 : until < 36 * 3600 ? 2 : until < 4 * 86400 ? 0.8 : -0.5;
  if (i.distanceMiles != null) s += 6 / (1 + i.distanceMiles);
  const o = i.online ? null : openState(i.hours, now);
  if (o) s += o.open ? 1 : -1.5;
  if (i.savingPence > 0) s += Math.min(2, Math.log10(1 + i.savingPence / 100));
  if (i.type === "free") s += 0.4;
  const t = tasteTotal(taste);
  if (t > 0) s += 3 * ((taste[i.category] ?? 0) / t);
  if (lift.includes(i.category)) s += 0.8;
  if ((i.failed ?? 0) > (i.worked ?? 0)) s -= 2;
  s += Math.max(-2, Math.min(3, ((i.hot ?? 0) - (i.cold ?? 0)) * 0.5)); // what people voted Hot or Cold
  // Paid gym and pool sessions are cheap, but they are a timetable, not an offer: they stay findable, never the headline.
  if (i.source === "openactive" && !/\bfree\b/i.test(i.valueLabel)) s -= 3.5;
  if (i.source === "manual" || i.source === "curated") s += 1.5; // picked and checked by hand
  if (/book ?(swap|exchange|share)|little (free )?library|book box/i.test(i.title)) s -= 2; // always there, so never the headline
  return s;
}
export function why(i: Item, now: number): string {
  const end = officialEnd(i);
  const left = end != null ? end - now : Infinity, until = i.startAt - now, parts: string[] = [];
  if (until <= 0 && end != null && left < 36 * 3600) parts.push(left < 3 * 3600 ? "Last chance" : "Ending soon");
  else if (until > 0 && until < 6 * 3600) parts.push(`Starts in ${fmtH(until)}`);
  else if (until > 0 && new Date(i.startAt * 1000).toDateString() === new Date((now + 86400) * 1000).toDateString()) parts.push("Tomorrow");
  const o = i.online ? null : openState(i.hours, now);
  if (o?.open) parts.push("Open now");
  return parts.slice(0, 1).join(""); // one short reason, or none
}

// ---------- plain-English search ----------
const TYPE_WORDS: [RegExp, string, string][] = [
  [/\b(free|gratis|no cost)\b/g, "free", "Free"], [/\b(coupons?|codes?|vouchers?|promo)\b/g, "coupons", "Coupons"],
  [/\b(deals?|discounts?)\b/g, "deals", "Deals"], [/\b(clearance|sales?|reduced|yellow stickers?)\b/g, "clearance", "On sale"],
  [/\b(events?|what'?s on|things to do)\b/g, "events", "Events"],
];
const CAT_WORDS: [RegExp, string, string][] = [
  [/\b(kids?|child(ren)?|famil(y|ies)|baby|babies|toddlers?)\b/g, "family", "Kids"],
  [/\b(food|eat|eating|restaurants?|meals?)\b/g, "food", "Food"],
  [/\b(supermarkets?|groceries|grocery)\b/g, "supermarket", "Supermarket"],
  [/\b(cinema|films?|movies?|comedy|music|gigs?|museums?|galler(y|ies)|art|shows?)\b/g, "entertainment", "Culture"],
  [/\b(markets?|community|librar(y|ies)|festivals?|volunteer(ing)?)\b/g, "community", "Community"],
  [/\b(samples?|freebies?|giveaways?)\b/g, "freebies", "Freebies"],
  [/\b(clothes|fashion)\b/g, "fashion", "Fashion"],
  [/\b(fuel|petrol|diesel)\b/g, "fuel", "Fuel"],
  [/\b(books?)\b/g, "books", "Books"],
];
export type Parsed = { type?: string; cats: string[]; hints: string[]; words: string[]; when?: "today" | "tonight" | "tomorrow" | "weekend"; maxPence?: number; openNow: boolean; labels: string[]; place?: "in" | "out" };
export function parseQuery(raw: string): Parsed {
  let q = ` ${raw.toLowerCase()} `;
  const p: Parsed = { cats: [], hints: [], words: [], openNow: false, labels: [] };
  const take = (re: RegExp) => { const hit = re.test(q); re.lastIndex = 0; if (hit) q = q.replace(re, " "); return hit; };
  q = q.replace(/\b(boxing day|january|new year|winter)(?=\s+(sales?|deals?|offers?)\b)/g, " "); // "boxing day sale" is a sale, no shop writes the day in every title
  if (/\bschool shoes\b/.test(q)) q = q.replace(/\bschool shoes\b/, " shoes "); // nobody has these apart: the shoe shops do
  for (const [re, t, l] of TYPE_WORDS) if (take(re) && !p.type) { p.type = t; p.labels.push(l); }
  for (const [re, c, l] of CAT_WORDS) { const found = q.match(re); re.lastIndex = 0; if (found) { p.hints.push(...found.map(w => w.replace(/s$/, ""))); take(re); p.cats.push(c); p.labels.push(l); } }
  // "under £3" as before; also "under 3" / "below 5" / "less than 2" / "max 4" without the £ (not when the number is a distance, time or percentage).
  const m = /(?:under|below|less than|max|up to)?\s*£\s?(\d+(?:\.\d+)?)/.exec(q)
    ?? /\b(?:under|below|less than|max)\s+(\d+(?:\.\d+)?)(?!\s*(?:\d|%|p\b|pence|mi\b|miles?|km|min|mins|minutes?|hrs?|hours?|days?|years?|yrs?|kids?|people|st\b|nd\b|rd\b|th\b))/.exec(q);
  if (m) { p.maxPence = Math.round(parseFloat(m[1]) * 100); p.labels.push(`Under £${m[1]}`); q = q.replace(m[0], " "); }
  if (take(/\b(indoors?|inside|rainy( day)?|raining|rain|warm|dry)\b/g)) { p.place = "in"; p.labels.push("Indoors"); }
  else if (take(/\b(outdoors?|outside|fresh air|sunny)\b/g)) { p.place = "out"; p.labels.push("Outdoors"); }
  if (take(/\bopen( now)?\b/g)) { p.openNow = true; p.labels.push("Open now"); }
  take(/\b(cheap|offers?)\b/g);
  if (take(/\b(this )?weekend\b/g)) { p.when = "weekend"; p.labels.push("This weekend"); }
  else if (take(/\b(tonight|this evening)\b/g)) { p.when = "tonight"; p.labels.push("Tonight"); }
  else if (take(/\btomorrow\b/g)) { p.when = "tomorrow"; p.labels.push("Tomorrow"); }
  else if (take(/\b(today|now|right now)\b/g)) { p.when = "today"; p.labels.push("Today"); }
  take(/\b(near|nearby|me|around|in|for|the|a|an|and|with|to|of|on|at|this|things?|stuff|places?|what|any|some|best)\b/g);
  p.words = q.split(/\s+/).filter(w => w.length > 1);
  return p;
}
function windowFor(when: Parsed["when"], now: number): [number, number] {
  const d = new Date(now * 1000), day = (off: number, h = 0) => { const x = new Date(d); x.setDate(d.getDate() + off); x.setHours(h, 0, 0, 0); return Math.floor(x.getTime() / 1000); };
  if (when === "tonight") return [Math.max(now, day(0, 17)), day(1)];
  if (when === "tomorrow") return [day(1), day(2)];
  if (when === "weekend") { const wd = d.getDay(); const toSat = wd === 0 ? -1 : 6 - wd; return [Math.max(now, day(toSat)), day(toSat + 2)]; }
  return [now, day(1)];
}
const priceOf = (i: Item) => (!isFreeWithSpend(i) && (i.type === "free" || /\bfree\b/i.test(i.valueLabel))) ? 0 : (() => { const m = /£\s?(\d+(?:\.\d+)?)/.exec(i.valueLabel); return m ? Math.round(parseFloat(m[1]) * 100) : undefined; })();
// "swimming" also finds "Lane Swim", "museums" finds "museum", "parties" finds "party".
export const stem = (w: string): string => {
  const s = /ies$/.test(w) ? w.replace(/ies$/, "y") : /([bdgmnprt])\1ing$/.test(w) ? w.replace(/.ing$/, "") : /ing$/.test(w) ? w.replace(/ing$/, "") : /[^s]s$/.test(w) ? w.slice(0, -1) : w;
  return s.length >= 4 ? s : w;
};

export function matches(i: Item, p: Parsed, now: number, kindText: string): boolean {
  const text = `${i.title} ${i.placeName} ${i.postcode} ${i.valueLabel} ${kindText} ${i.category}`.toLowerCase();
  const sale = p.type === "clearance" && /\b(sale|clearance|reduced|half[- ]price)\b/i.test(`${i.title} ${i.valueLabel}`);
  if (p.type && !sale && (isFreeWithSpend(i) ? "deals" : i.type) !== p.type && !(p.type === "free" && !isFreeWithSpend(i) && /\bfree\b/i.test(i.valueLabel))) return false;
  // A category matches by its own category, or when the offer mentions the word you typed ("coffee" in a freebie still counts).
  if (p.cats.length && !p.cats.some(c => (i.category === c && c !== "entertainment") || (c === "books" ? /book/.test(text) : c === "entertainment" ? /museum|galler|cinema|film|comedy|music|\bart\b|show/.test(text) : c === "family" ? /kid|child|family|baby|toddler|junior|parent/.test(text) : text.includes(c))) && !p.hints.some(h => text.includes(h))) return false;
  if (p.place && outdoors(i) !== (p.place === "out")) return false;
  if (p.maxPence != null) { const pr = priceOf(i); if (pr == null || pr > p.maxPence) return false; }
  if (p.when) {
    // Something that runs for weeks is not "on tonight": it must start inside the window, or be short and overlap it.
    const [a, b] = windowFor(p.when, now), span = i.endAt - i.startAt, short = p.when === "weekend" ? 3 * 86400 : 12 * 3600;
    if (!((i.startAt >= a && i.startAt < b) || (span <= short && i.startAt < b && i.endAt > a))) return false;
  }
  if (p.openNow && !isOpenNow(i, now)) return false;
  const wordMatch = (w: string) => {
    if (/^(christmas|xmas|festive)$/.test(w)) return /christmas|xmas|festive|santa|carol|grotto|nativity|panto/.test(text);
    if (text.includes(w) || text.includes(stem(w)) || (i.online && kinMatch(w, i))) return true;
    if (w === "coffee" || w === "cafe" || w === "café") {
      return /\b(coffee|caf[eé]s?|espresso|latte|cappuccino|hot drink|reusable cup|barista|costa|pret|starbucks|nero|gail'?s)\b/i.test(text);
    }
    return false;
  };
  return p.words.every(wordMatch);
}

/** Offers that say the word themselves stand before shops that merely sell it. */
export const saysIt = (i: Item, p: Parsed) => { const t = `${i.title} ${i.placeName}`.toLowerCase(); return p.words.every(w => t.includes(w) || t.includes(stem(w))); };
// No exact match? Drop optional constraints one at a time, NEVER dropping the user's core search words (e.g. "coffee").
export function relax(p: Parsed): { p: Parsed; dropped: string }[] {
  const out: { p: Parsed; dropped: string }[] = [];
  let cur = p;
  if (cur.openNow) { cur = { ...cur, openNow: false }; out.push({ p: cur, dropped: "Open now" }); }
  if (cur.when) { const lbl = cur.labels.find(l => /Today|Tonight|Tomorrow|weekend/i.test(l)) ?? "the time"; cur = { ...cur, when: undefined }; out.push({ p: cur, dropped: lbl }); }
  if (cur.place) { cur = { ...cur, place: undefined }; out.push({ p: cur, dropped: p.place === "in" ? "Indoors" : "Outdoors" }); }
  if (cur.maxPence != null) { cur = { ...cur, maxPence: undefined }; out.push({ p: cur, dropped: "the price" }); }
  if (cur.type && (cur.cats.length || cur.words.length)) { cur = { ...cur, type: undefined }; out.push({ p: cur, dropped: cur.labels[0] ?? cur.type ?? "the type" }); }
  return out;
}
// Session titles often carry their own day and time ("Lane Swim Fast Mon 08:45"); the card shows the time already.
export const cleanTitle = (t: string) => /\([^)]*(\d{1,2}([:.]\d{2})?\s*(am|pm)|\b(mon|tue|wed|thu|fri|sat|sun|jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)\b)/i.test(t) ? t : t
  .replace(/\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day)?\b\.?/gi, " ")
  .replace(/\b\d{1,2}(st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\b/gi, " ")
  // times only: 08:45, 10.30am, 7pm. Never prices like £5.59.
  .replace(/(?<![£$€\d.])\b\d{1,2}(:\d{2}|\.\d{2}\s*(am|pm))\s*(am|pm)?(\s*[-–]\s*\d{1,2}([:.]\d{2})?\s*(am|pm)?)?/gi, " ")
  .replace(/(?<![£$€\d.])\b\d{1,2}\s*(am|pm)\b/gi, " ")
  .replace(/\(\s*(?:to|from|[-–&,;·/]+)?\s*\)/gi, " ")
  .replace(/\s*[-–|,:;·]\s*$/g, "").replace(/\s{2,}/g, " ").trim() || t;
// Group repeated sessions AND repeated generic nearby stops ("Free book swap" x51 in London) into one card with "+N more".
const REPEAT_PLACE_RE = /^(free book swap|community fridge|give box|little free library)\b/i;
export function groupRepeats<T extends { title: string; source?: string; placeName: string; startAt: number; distanceMiles?: number | null; more?: number }>(list: T[]): T[] {
  const m = new Map<string, T>(), order: string[] = [];
  for (const i of list) {
    const title = i.source === "openactive" ? cleanTitle(i.title) : i.title; // hand-written titles say exactly when they run ("every Monday", "1-24 Dec")
    const generic = REPEAT_PLACE_RE.exec(title);
    const k = generic ? `area:${generic[1].toLowerCase()}` : title.toLowerCase() + "|" + i.placeName.toLowerCase();
    const have = m.get(k);
    if (!have) { m.set(k, { ...i, title }); order.push(k); continue; }
    have.more = (have.more ?? 0) + 1 + (i.more ?? 0);
    if (generic) {
      if ((i.distanceMiles ?? 1e9) < (have.distanceMiles ?? 1e9)) Object.assign(have, { ...i, title, more: have.more });
    } else if (i.startAt < have.startAt) {
      Object.assign(have, { ...i, title, more: have.more });
    }
  }
  return order.map(k => m.get(k)!);
}
// Variety at the top: no more than two from the same place in the first dozen.
export function spread<T extends { placeName: string }>(list: T[]): T[] {
  const top: T[] = [], later: T[] = [], seen = new Map<string, number>();
  for (const i of list) {
    const k = i.placeName.toLowerCase(), n = seen.get(k) ?? 0;
    if (top.length < 12 && n >= 2) { later.push(i); continue; }
    seen.set(k, n + 1); (top.length < 12 ? top : later).push(i);
  }
  return [...top, ...later];
}

// Online page: the same brand never twice in a row. Takes one offer per brand in turn, keeping the ranking inside each brand.
export function interleave<T extends { placeName: string }>(list: T[]): T[] {
  const by = new Map<string, T[]>();
  for (const i of list) { const k = i.placeName.toLowerCase(); (by.get(k) ?? by.set(k, []).get(k)!).push(i); }
  const queues = [...by.values()], out: T[] = [];
  while (out.length < list.length) for (const q of queues) { const x = q.shift(); if (x) out.push(x); }
  return out;
}
