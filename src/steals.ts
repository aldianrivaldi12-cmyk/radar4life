import type { Item } from "./lib";
import { officialEnd, withYear } from "./ends";
import { cat6Of } from "./categories";
import { isYouth } from "./where";
import { forSome, priceTag, type Tag } from "./priceTag";

// Which offers stand in the shop window on Home, and what is written on them.
// Nothing is worked out for the reader: a percentage, an old price, a code or an end date is shown only when the offer itself says it.
const DAY = 86400;
const YOUTH = /\b(students?|unidays|u25|under[- ]?(22|25|30)s?|youth|blue light|nhs|teachers?|groups?|carers?|credit)\b/i;
export const ADULT = /\b(18\+|whisk(e)?y|gin|wine|vodka|rum|beer|prosecco|champagne|cocktails?|jack daniel'?s?)\b/i;
// True offers that do not belong in a window everybody walks past.
export const QUIET = /\b(tena|incontinence|period|dog|cat|puppy|kitten|pets?|litter tray|felix|adventuros|pet food)\b/i;
const NOT_CODES = /^(with|when|from|this|that|your|only|must|needed|required|online|valid|available|applies|below)$/i;

/** The code to type at the till, exactly as the shop writes it. */
export function codeOf(i: Pick<Item, "title" | "valueLabel">): string | null {
  const from = (s: string) => { for (const m of s.matchAll(/\bcode:?\s+([A-Za-z0-9]{4,20})\b/gi)) if (!NOT_CODES.test(m[1]) && (/\d/.test(m[1]) || m[1] === m[1].toUpperCase())) return m[1]; return null; };
  return from(i.title) ?? from(i.valueLabel) ?? /^[A-Z]{3,}\d+$/.exec(i.valueLabel.trim())?.[0] ?? /,\s*([A-Z0-9]{5,20})$/.exec(i.valueLabel)?.[1] ?? null;
}
/** The voucher codes everybody can use now: the number on Home and the list behind it. */
export const codesOf = (l: Item[], now: number) => l.filter(i => i.endAt > now && codeOf(i) != null && !isYouth(i));
/** "£6.50, was £14.99": both prices as the shop states them. */
export function wasNow(i: Pick<Item, "title" | "valueLabel">): { now: string; was: string } | null {
  const m = /([£]\d[\d,.]*\d|£\d)[^£]{0,8}\bwas (£\d[\d,.]*\d|£\d)/i.exec(i.valueLabel) ?? /([£]\d[\d,.]*\d|£\d)\s*\(was (£\d[\d,.]*\d|£\d)\)/i.exec(i.title);
  return m ? { now: m[1], was: m[2] } : null;
}
/** One product at one price goes stale fast: after ten days it no longer stands in the window. A sale or a code may stay three weeks. */
export const stale = (i: Item, now: number) => now - i.checkedAt > (wasNow(i) && officialEnd(i) == null ? 10 : 21) * DAY;
const pct = (s: string) => Number(/(\d{1,2})\s?(?:%|per ?cent)/i.exec(s)?.[1] ?? 0);
const pounds = (s: string) => Number(s.replace(/[£,]/g, ""));

/** "Save 77%" beside "£6.50, was £14.99" is a sum that does not work out: such an offer is not shown large and never sent. */
export function sumsRight(i: Pick<Item, "title" | "valueLabel">): boolean {
  const w = wasNow(i), s = `${i.title} ${i.valueLabel}`, p = pct(s); if (!w || !p || /up to/i.test(s)) return true;
  return Math.abs(p - (1 - pounds(w.now) / pounds(w.was)) * 100) <= 3;
}
/** How strong an offer is, 0 to 100. Only for the order, never shown. */
export function pull(i: Pick<Item, "title" | "valueLabel" | "type">): number {
  const s = `${i.valueLabel} ${i.title}`, w = wasNow(i), p = pct(s);
  if (/\b[1-9]p\b/.test(i.valueLabel)) return 92;
  if (w) return Math.max(p, Math.round((1 - pounds(w.now) / pounds(w.was)) * 100)) + 12;
  if (/\bfree sample|sample pack\b/i.test(s)) return 50;
  if (/\bhalf price\b|\b50% off\b/i.test(s)) return 66;
  if (/\b(2|two)[- ]for[- ](1|one)\b|buy (1|one).{0,12}get (1|one) free/i.test(s)) return 62;
  if (p) return /up to/i.test(s) ? p * 0.72 : p + 14;
  if (/kids eat free/i.test(s)) return 60;
  const off = /£(\d+) (off|voucher)/i.exec(s); if (off) return 30 + Math.min(30, Number(off[1]));
  if (/\b(\d) for (\d)\b/.test(i.valueLabel)) return 40;
  if (/^\s*free\b/i.test(i.valueLabel)) return 44;
  return 16;
}
const place = (i: Item) => i.placeName.split(",")[0].toLowerCase().replace(/\b(foodhall|western road|online)\b.*/, "").trim();
/** Everybody can have it, it is about money, and we looked at it within the last three weeks. */
export const mayStand = (i: Item, now: number) => i.type !== "events" && i.source !== "osm" && i.source !== "openactive" && !["bills", "services", "community"].includes(i.category) && !stale(i, now) && i.endAt > now + 3600 && i.startAt <= now
  && !YOUTH.test(`${i.title} ${i.valueLabel}`) && !forSome(i) && !ADULT.test(i.title) && sumsRight(i) && !!(priceTag(i.valueLabel, i.title) || codeOf(i));
const onePer = (l: Item[]) => { const seen = new Set<string>(); return l.filter(i => { const k = place(i); if (seen.has(k)) return false; seen.add(k); return true; }); };

/** "Christmas veg 1p" stands at four supermarkets and a free sample is a free sample: one of each is enough. */
const sort = (i: Item) => (/\bveg(etables)?\b/i.test(i.title) ? "veg" : /\bsamples?\b/i.test(i.title) ? "sample" : /kids (eat|meal)/i.test(i.title) ? "kids" : /railcard/i.test(i.title) ? "rail" : `#${i.id}`);
const oneSort = (l: Item[]) => { const seen = new Set<string>(); return l.filter(i => { const k = sort(i); if (seen.has(k)) return false; seen.add(k); return true; }); };
/** Things to buy lead, days out and food come in between, and food never opens the row. */
const WALK = ["shops", "tickets", "shops", "food", "shops", "other"];
function mixed(l: Item[], max: number): Item[] {
  const lane = (i: Item) => { const c = cat6Of(i); return c === "shops" || c === "tickets" || c === "food" ? c : "other"; }, left = [...l], out: Item[] = [];
  for (let k = 0; left.length && out.length < max; k++) { const at = left.findIndex(i => lane(i) === WALK[k % WALK.length]); if (at >= 0) out.push(...left.splice(at, 1)); else if (k > max * 4) break; }
  return out;
}
export type Shelves = { best: Item[]; last: Item[]; codes: Item[]; shops: { name: string; domain: string | null; n: number }[] };
export function shelves(online: Item[], near: Item[], now: number): Shelves {
  // The branch near you beats the same offer without a place.
  const local = near.filter(i => !i.online && i.source === "curated" && (i.distanceMiles ?? 99) <= 15), have = new Set(local.map(i => `${place(i)}|${i.valueLabel}`));
  const all = [...local, ...online.filter(i => !have.has(`${place(i)}|${i.valueLabel}`))].filter(i => mayStand(i, now));
  const by = [...all].sort((a, b) => pull(b) - pull(a) || a.id - b.id);
  const codes = onePer(by.filter(i => codeOf(i) && face(i).tag.big !== "Code")).slice(0, 10), used = new Set(codes.map(i => i.id));
  const last = oneSort(onePer(all.filter(i => { const e = officialEnd(i); return e != null && e > now && e - now < 8 * DAY && !used.has(i.id); }).sort((a, b) => officialEnd(a)! - officialEnd(b)! || pull(b) - pull(a)))).slice(0, 10);
  // Pictures come forward: at the same strength, an offer with the shop's own photo goes first.
  // What we looked at lately comes first: from the fourth day on a day costs three points, forty at most.
  const age = (i: Item) => Math.min(40, Math.max(0, (now - i.checkedAt) / DAY - 3) * 3), worth = (i: Item) => pull(i) + (i.ogImageUrl ? 14 : 0) - age(i);
  const rich = [...by].sort((a, b) => worth(b) - worth(a) || a.id - b.id);
  const best = mixed(oneSort(onePer(rich.filter(i => pull(i) >= 30 && !QUIET.test(`${i.title} ${i.placeName}`)))), 12);
  const count = new Map<string, { name: string; domain: string | null; n: number }>();
  for (const i of online) { if (!mayStand(i, now)) continue; const k = place(i), c = count.get(k); if (c) { c.n++; c.domain ??= i.brandDomain ?? null; } else count.set(k, { name: i.placeName.split(",")[0], domain: i.brandDomain ?? null, n: 1 }); }
  return { best, last, codes, shops: [...count.values()].filter(c => c.domain).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, 18) };
}
const ukDay = (t: number) => new Date(t * 1000).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
/** When a dated offer really ends. No end date from the shop: nothing. */
export function endWords(i: Item, now: number): string | null {
  const e = officialEnd(i); if (e == null || e <= now) return null;
  const left = Math.round((Date.parse(ukDay(e)) - Date.parse(ukDay(now))) / 86400e3);
  return left <= 0 ? "Ends tonight" : left === 1 ? "Ends tomorrow" : left < 7 ? `Ends ${new Date(e * 1000).toLocaleDateString("en-GB", { weekday: "long", timeZone: "Europe/London" })}` : `Until ${new Date(e * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London", ...withYear(e, now) })}`;
}
const tidy = (x: string) => x.replace(/^[\s,]+|[\s,]+$/g, "");
/** The title without the code: that stands on the button below it. */
export const what = (i: Item) => { const c = codeOf(i); return c ? i.title.replace(new RegExp(`\\s*\\((?:use )?code ${c}\\)`, "i"), "") : i.title; };
export type Look = "free" | "code" | "off" | "price" | "food";
/** What is written large, and the colour it stands on. */
export function face(i: Item): { tag: Tag; look: Look; was: string | null } {
  const w = wasNow(i), c = codeOf(i), t = priceTag(i.valueLabel, i.title);
  const worth = c && (!t || t.big === "Code") ? /(£\d+(?:\.\d+)?|\d{1,2}\s?(?:%|per ?cent)) off/i.exec(i.title)?.[1].replace(/\s?per ?cent/i, "%") : null;
  const plain = (x: string) => (c ? tidy(x.replace(new RegExp(`[(,]?\\s*(?:code\\s+)?${c}\\)?$`), "")) : x);
  const tag: Tag = w ? { pre: "", big: w.now, post: "" } : worth ? { pre: "", big: worth, post: "off" } : t ? { pre: plain(t.pre), big: t.big, post: plain(t.post) } : { pre: "", big: "Code", post: "" };
  const look: Look = c ? "code" : /^free$/i.test(tag.big) ? "free" : cat6Of(i) === "food" ? "food" : /%|½|⅓|off|for/i.test(tag.big + tag.post) ? "off" : "price";
  return { tag, look, was: w?.was ?? null };
}
