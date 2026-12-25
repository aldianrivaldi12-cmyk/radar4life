import type { Item } from "./lib";
import { forSome } from "./priceTag";
import { atPlace, isYouth } from "./where";
import { ADULT, QUIET, mayStand, pull, stale, sumsRight, codeOf } from "./steals";
import { priceTag } from "./priceTag";

/*
  The hunt (25 December 2026, owner: "make it what shoppers and bargain hunters rely on, liked by mums and young people, not boring").
  What people said: 48% of UK shoppers rarely pay full price (Invent.ai, Nov 2026); 35% want at least 50% off for something they did not plan (Barclays, Nov 2026);
  users of the big deal apps complain about alerts for things they never asked for. So: twelve offers, picked for whom you shop for, your own shops first, and it ENDS.
*/
export type Who = "wear" | "kids" | "home" | "food" | "out" | "student";
export const WHO: { id: Who; label: string }[] = [
  { id: "wear", label: "Clothes and beauty" }, { id: "kids", label: "For the kids" }, { id: "home", label: "Home and gifts" },
  { id: "food", label: "Food shop" }, { id: "out", label: "Days out" }, { id: "student", label: "Student" },
];
export const ROUND = 12;
const KIDS = /\b(kids?|child(ren)?|toys?|bab(y|ies)|napp(y|ies)|junior|school|lego|playmobil|puzzles?|frugi|smyths)\b/i, SCENT = /\b(molton brown|body shop|lookfantastic|space nk|sephora|boots|superdrug|escentual|cult beauty)\b/i;
type O = Item;
/** Whom an offer is for. An offer can be for more than one. */
export function whoOf(i: O): Who[] {
  const c = i.category, out: Who[] = [];
  if (isYouth(i)) out.push("student");
  if (c === "family" || KIDS.test(`${i.title} ${i.placeName}`)) out.push("kids");
  if (c === "fashion" || c === "beauty" || SCENT.test(i.placeName)) out.push("wear");
  else if (c === "home" || c === "tech" || c === "shopping" || c === "freebies") out.push("home");
  if (c === "supermarket" || c === "food") out.push("food");
  if (c === "tickets" || c === "entertainment" || c === "travel") out.push("out");
  return out;
}
/** Half price or more off, as the offer itself says it ("up to" counts, and the tag says "up to"). */
export const deep = (i: O) => pull({ ...i, title: "", valueLabel: i.valueLabel.replace(/up to/i, "") }) >= 62 || /\b(at least|up to|save) [5-9]\d ?%|\bhalf[- ]price\b/i.test(i.title);
/** Everybody's offers; those with a student card only for who asks for them. */
export function mayHunt(i: O, now: number, student: boolean): boolean {
  if (!i.online || ["bills", "services", "community"].includes(i.category)) return false;
  if (mayStand(i, now)) return true;
  return student && isYouth(i) && !stale(i, now) && i.endAt > now + 3600 && i.startAt <= now && !ADULT.test(i.title) && !QUIET.test(i.title) && sumsRight(i) && !!(priceTag(i.valueLabel, i.title) || codeOf(i)) && !/\b(blue light|nhs|teachers?|carers?)\b/i.test(i.title);
}
export const shopOf = (i: Pick<Item, "placeName">) => i.placeName.split(",")[0].trim();
const day = (now: number) => Math.floor(now / 86400), mix = (id: number, d: number) => ((id * 2654435761 + d * 40503) >>> 0) % 17;
export type Ask = { who: Who[]; big: boolean; shops: string[]; seen: number[]; now: number };
/** The twelve of this round: your shops first, one offer a shop, the kinds in turn, nothing you have already seen. */
export function round(all: O[], a: Ask, n = ROUND): O[] {
  const student = a.who.includes("student"), mine = new Set(a.shops), seen = new Set(a.seen);
  const fits = all.filter(i => !seen.has(i.id) && mayHunt(i, a.now, student) && (!a.big || deep(i)) && (!a.who.length || whoOf(i).some(w => a.who.includes(w))));
  const pts = (i: O) => pull(i) + (mine.has(shopOf(i)) ? 60 : 0) + (i.ogImageUrl ? 7 : 0) + (a.now - (i.addedAt ?? 0) < 2 * 86400 ? 9 : 0) + mix(i.id, day(a.now)) - (forSome(i) && !isYouth(i) ? 20 : 0);
  const shops = new Set<string>(), left = [...fits].sort((x, y) => pts(y) - pts(x) || x.id - y.id).filter(i => { const s = shopOf(i).toLowerCase(); if (shops.has(s)) return false; shops.add(s); return true; });
  const out: O[] = [], lane = (i: O) => whoOf(i).find(w => w !== "student") ?? "home", foodAsked = a.who.length === 1 && a.who[0] === "food";
  // A round of twelve sales is dull: at most half of it "sale up to", at most two free kids meals. What is held back comes when nothing else is left.
  const dull = (i: O) => /\bsale\b|^up to/i.test(`${i.valueLabel} ${i.title}`) && !codeOf(i), meal = (i: O) => /kids? (eat|meal|main)|eat free/i.test(i.title);
  const full = (i: O) => n === ROUND && ((dull(i) && out.filter(dull).length >= ROUND / 2) || (meal(i) && out.filter(meal).length >= 2));
  while (out.length < n && left.length) {
    // Never three of a kind in a row, and food never opens, unless that is all there is.
    const two = out.slice(-2).map(lane), stuck = two.length === 2 && two[0] === two[1] ? two[0] : null;
    const ok = (i: O) => out.length > 0 || foodAsked || lane(i) !== "food";
    let k = left.findIndex(i => !full(i) && lane(i) !== stuck && ok(i)); if (k < 0) k = left.findIndex(i => !full(i) && ok(i)); if (k < 0) k = left.findIndex(ok); if (k < 0) k = 0;
    out.push(...left.splice(k, 1));
  }
  return out;
}
/** How many are still to come after this round. */
export const leftOver = (all: O[], a: Ask) => round(all, a, 999).length;
const KNOWN = ["M&S", "Next", "IKEA", "H&M", "Boots", "Superdrug", "Argos", "Tesco", "Sainsbury's", "Asda", "Aldi", "Lidl", "Morrisons", "Waitrose", "Iceland", "The Entertainer", "Smyths Toys", "LEGO", "Primark", "Matalan", "River Island", "Mango", "COS", "Boden", "White Stuff", "Seasalt", "Dunelm", "Habitat", "John Lewis", "B&M", "TK Maxx", "Schuh", "Dr. Martens", "Footasylum", "Superdry", "Sephora UK", "Space NK", "Charlotte Tilbury", "The Body Shop", "Molton Brown", "Currys", "Decathlon", "Sports Direct", "The Works", "Waterstones", "Card Factory", "HMV", "Oliver Bonas", "Ted Baker", "Harrods"];
/** Shops to choose from: only those with something on today, the well-known ones first. */
export function shopList(all: O[], now: number): { name: string; domain: string | null; n: number }[] {
  const m = new Map<string, { name: string; domain: string | null; n: number }>();
  for (const i of all) if (mayHunt(i, now, true)) { const name = shopOf(i), s = m.get(name) ?? { name, domain: null, n: 0 }; s.n++; s.domain ??= i.brandDomain ?? null; m.set(name, s); }
  const at = (n: string) => { const k = KNOWN.indexOf(n); return k < 0 ? 99 : k; };
  return [...m.values()].sort((a, b) => at(a.name) - at(b.name) || a.name.localeCompare(b.name));
}
/** A bag in a link: only offer numbers, nothing about the sender. */
export const bagLink = (ids: number[]) => `/hunt?bag=${ids.slice(0, 24).join(",")}`;
export const readBag = (search: string): number[] => { const v = new URLSearchParams(search).get("bag") ?? ""; return [...new Set(v.split(",").filter(x => /^\d{1,9}$/.test(x)).map(Number))].slice(0, 24); };
/** Your own shops, kept on this phone. */
export const readShops = (): string[] => { try { const v = JSON.parse(localStorage.getItem("r4l_shops") || "[]") as unknown; return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []; } catch { return []; } };
export const isInShop = atPlace;
