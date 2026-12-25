import { MARKS } from "./marks";
import type { Item } from "./lib";
import { type Kind, type Sale, endOf, split, startOf } from "./sales";

/*
  The sales as a street of shop windows (25 December 2026, owner: "I do not like the Sales page, it does not make a sale hunter want anything").
  He was right: the page was a wall calendar, so the dates were large and "Up to 70% off" stood in grey. In a real street the figure fills the window.
  Our checked list of sales and every shop-wide sale among the online offers stand here together, one window per shop, the biggest figure the shop itself gives.
*/
export type Aisle = Kind | "kids";
export type Win = { id: string; shop: string; pct: number | null; /** "£350" when the shop gives pounds and no per cent */ gbp: string | null; word: "Up to" | "At least" | "Extra" | ""; line: string; kinds: Aisle[]; url: string; src: string; read: number; proof: "shop" | "reported"; start: number; end: number | null; note?: string; dayOnly?: boolean; item?: number; /** the picture the shop shares with this sale; only some may be shown, see SaleRadar */ pic?: string | null };
const OVER_XMAS = Date.UTC(2026, 11, 25, 12) / 1000;
const DAY = 86400, T = (d: string) => Date.parse(d) / 1000;
const FIG = /(\d{2})\s?%/g, HALF = /\bhalf[- ]price\b/i;
/** The figure as the shop gives it: never worked out, never without its "up to". */
export function cut(text: string): { pct: number | null; gbp: string | null; word: Win["word"] } {
  const n = [...text.matchAll(FIG)].map(m => Number(m[1])).filter(x => x >= 10 && x < 95), pct = n.length ? Math.max(...n) : HALF.test(text) ? 50 : null;
  const gbp = pct == null ? /£\d[\d,]*(?= off\b)/i.exec(text)?.[0] ?? null : null;
  return { pct, gbp, word: pct == null && !gbp ? "" : /\bat least\b/i.test(text) ? "At least" : /\bextra\b/i.test(text) ? "Extra" : /\bup to\b|\bor less\b/i.test(text) ? "Up to" : "" };
}
const SALE = /\b(sale|clearance|half[- ]price)\b|\bup to\b.*%|\bat least\b.*%/i, NOT = /\bstudents?\b|\bcodes?\b|\bteachers?\b|\bblue light\b|\binstallation\b|\btickets?\b|\bper year\b|\bfragrance\b/i;
const AISLE: Record<string, Aisle[]> = { fashion: ["fashion"], beauty: ["beauty"], home: ["home"], tech: ["tech"], family: ["kids"], shopping: [] };
const KIDS = /\b(frugi|the entertainer|smyths|toys?|kids|baby)\b/i, HOME = /\b(not on the high street|ebay)\b/i, WEAR = /\bmountain warehouse\b/i;
const key = (s: string) => s.toLowerCase().replace(/\buk\b/g, "").replace(/[^a-z0-9]/g, "");
/** What stands under the figure: the thing on sale, without saying the figure twice. */
export const plain = (t: string) => t.replace(/\s*[-–:,]?\s*\b(up to|at least|save|extra)?\s*(\d{2}\s?%|£\d[\d,]*)\s*off\b/gi, " ").replace(/^[\s:,–-]+|[\s:,–-]+$/g, "").replace(/\s{2,}/g, " ").replace(/^(our|is here)\b\s*/i, "").replace(/\s+is here:?/i, ":").replace(/:\s*$/, "").replace(/^sale (?=selected|clothes)/i, "").trim();
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export function street(items: Item[], now: number): { on: Win[]; soon: Win[] } {
  const { live, next } = split(now), m = new Map<string, Win>();
  const fromSale = (s: Sale): Win => ({ id: s.id, shop: s.shop, ...cut(s.what), line: cap(plain(s.what)) || "Sale", kinds: [...s.kinds, ...(KIDS.test(s.shop) ? ["kids" as const] : [])], url: s.url, src: s.src, read: T(s.read + "T12:00:00Z"), proof: s.proof, start: startOf(s), end: s.end ? endOf(s) : null, note: s.note, dayOnly: s.dayOnly });
  for (const s of live) m.set(key(s.shop), fromSale(s));
  for (const i of items) {
    const all = `${i.title} ${i.valueLabel}`;
    if (!i.online || !(i.category in AISLE) || !SALE.test(all) || NOT.test(all) || i.endAt <= now || i.startAt > now || now - i.checkedAt > 14 * DAY) continue;
    if (now > OVER_XMAS && /\bchristmas\b|\bfestive\b/i.test(all)) continue; // nobody hunts a Christmas deal on Boxing Day
    const c = cut(all), k = key(i.placeName), have = m.get(k); if (c.pct == null || c.pct < 30) continue;
    const kinds: Aisle[] = [...AISLE[i.category], ...(KIDS.test(`${i.placeName} ${i.title}`) && i.category !== "family" ? ["kids" as const] : []), ...(HOME.test(i.placeName) ? ["home" as const] : []), ...(WEAR.test(i.placeName) ? ["fashion" as const] : [])];
    if (have) { have.item ??= i.id; if (i.ogImageUrl && (!have.pic || c.pct === have.pct)) have.pic = i.ogImageUrl; have.kinds = [...new Set([...have.kinds, ...kinds])]; if (have.proof === "shop" && c.pct > (have.pct ?? 0)) Object.assign(have, c, { line: cap(plain(i.title)) || "Sale", url: i.website ?? i.sourceUrl ?? have.url, src: i.sourceUrl ?? have.src, read: i.checkedAt }); else if (i.checkedAt > have.read && have.proof === "shop") have.read = i.checkedAt; continue; }
    m.set(k, { id: `i${i.id}`, shop: i.placeName, ...c, line: cap(plain(i.title)) || "Sale", kinds, url: i.website ?? i.sourceUrl ?? "", src: i.sourceUrl ?? "", read: i.checkedAt, proof: "shop", start: i.startAt, end: i.officialEndAt ?? null, item: i.id, pic: i.ogImageUrl });
  }
  for (const w of m.values()) if (w.line.toLowerCase().startsWith(w.shop.toLowerCase() + " ")) w.line = cap(w.line.slice(w.shop.length + 1)); // the name stands on the sign already
  return { on: [...m.values()].filter(w => w.url).sort(deepest), soon: next.map(fromSale) };
}
/** Biggest figure first; "at least" beats "up to"; what we read on the shop's own page beats what a newspaper said. */
export const deepest = (a: Win, b: Win) => (b.pct ?? 0) + (b.word === "At least" ? 15 : 0) - (b.proof === "shop" ? 0 : 12) - ((a.pct ?? 0) + (a.word === "At least" ? 15 : 0) - (a.proof === "shop" ? 0 : 12)) || Number(!!MARKS[b.shop]) - Number(!!MARKS[a.shop]) || b.read - a.read || a.shop.localeCompare(b.shop);
/** Shelves for the first look: the biggest cuts, then one shelf for each kind of shop. No shop stands on two shelves; at the same cut a shop with a picture stands first. */
export type Shelf = { key: Aisle | "top"; title: string; list: Win[]; all: number };
export const TOP = 8;
export function shelves(on: Win[], pictured: (w: Win) => boolean): Shelf[] {
  const look = (a: Win, b: Win) => Number(pictured(b)) - Number(pictured(a)), top = on.filter(w => w.proof === "shop" && w.pct != null).sort((a, b) => (Math.min(b.pct ?? 0, 60) - Math.min(a.pct ?? 0, 60)) || (b.word === "At least" ? 1 : 0) - (a.word === "At least" ? 1 : 0) || look(a, b) || deepest(a, b)).slice(0, TOP).sort((a, b) => look(a, b) || deepest(a, b));
  const used = new Set(top.map(w => w.id)), out: Shelf[] = [{ key: "top", title: "Biggest cuts", list: top, all: on.length }];
  for (const [key, title] of [["kids", "Kids and toys"], ["beauty", "Beauty"], ["home", "Home"], ["fashion", "Fashion"]] as [Aisle, string][]) {
    const all = on.filter(w => w.kinds.includes(key)), list = all.filter(w => !used.has(w.id)).sort((a, b) => look(a, b) || deepest(a, b)).slice(0, 10);
    if (list.length < 3) continue;
    for (const w of list) used.add(w.id); out.push({ key, title, list, all: all.length });
  }
  const order = ["top", "fashion", "home", "beauty", "kids"]; return out.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}
export const soonest = (a: Win, b: Win) => (a.end ?? 9e12) - (b.end ?? 9e12) || deepest(a, b);
