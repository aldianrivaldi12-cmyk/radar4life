import type { Item } from "./lib";
import { priceTag } from "./priceTag";
import { bearingDeg } from "./radar";
import { cat6Of } from "./categories";

// Where each price sits on the radar. The direction is the true compass bearing from you and the ring is the true distance.
// Nothing is moved to make room: a sticker that would cover another one is left out, and the next offer gets its chance.
export type Blip = { item: Item; deg: number; x: number; y: number; r: number; w: number; small: string; big: string; after: string };
export type Plan = { reach: number; rings: { mi: number; r: number }[]; blips: Blip[] };

const RINGS: Record<number, number[]> = { 0.5: [0.1, 0.25, 0.5], 1: [0.25, 0.5, 1], 2: [0.5, 1, 2], 5: [1, 2, 5], 10: [2, 5, 10], 25: [5, 10, 25] };
const rad = Math.PI / 180;
/** 0 to 1 from the middle. Near distances get more room, because that is where most offers are. */
export const reachOf = (mi: number, reach: number) => { const k = reach / 12; return 0.24 + 0.6 * Math.min(1, Math.log(1 + mi / k) / Math.log(1 + reach / k)); };

// What is free, in one word a sticker has room for. Only when the place's own name or title says so.
const WHAT = /\b(museum|gallery|library|garden|castle|palace|concert|exhibition|swim|yoga|cinema|tour|run|walk)(s|s'|ies)?\b/i;
const H = 38, GAP = 5;
function lay(items: Item[], lat: number, lng: number, reach: number, size: number, max: number, asked: boolean): Blip[] {
  const out: Blip[] = [], half = size / 2; let free = 0, food = 0;
  const kinds = new Map<string, number>(), places = new Set<string>();
  for (const item of items) {
    if (out.length >= max) break;
    const mi = item.distanceMiles, t = priceTag(item.valueLabel, item.title);
    if (mi == null || mi > reach || !t) continue;
    const c = cat6Of(item), place = (item.placeName || item.title).toLowerCase(), isFree = t.big === "Free";
    if (places.has(place) || (!asked && ((isFree && free >= 3) || (c === "food" && food >= 2) || (kinds.get(c) ?? 0) >= 3))) continue;
    const small = /^(from|up to|over|veg|\d+ for)$/i.test(t.pre) ? t.pre.toLowerCase() : "";
    const kids = /\bkids?\b/i.test(`${item.title} ${item.valueLabel}`), after = kids ? "kids" : isFree ? (WHAT.exec(`${item.title} ${item.placeName}`)?.[1] ?? "").toLowerCase() : "";
    const w = Math.max(48, Math.round(t.big.length * 11 + (small + after).length * 6.6 + (small || after ? 5 : 0) + 38));
    const deg = bearingDeg({ lat, lng }, item), r = reachOf(mi, reach), x = Math.sin(deg * rad) * r * half, y = -Math.cos(deg * rad) * r * half;
    if (Math.abs(x) + w / 2 > half + 6 || Math.abs(y) + H / 2 > half + 4) continue;
    if (Math.abs(x) < w / 2 + 26 && Math.abs(y) < H / 2 + 26) continue; // the middle belongs to you
    if (out.some(b => Math.abs(b.x * half - x) < (b.w + w) / 2 + GAP && Math.abs(b.y * half - y) < H + GAP)) continue;
    out.push({ item, deg, x: x / half, y: y / half, r, w, small, big: t.big, after });
    places.add(place); kinds.set(c, (kinds.get(c) ?? 0) + 1); if (isFree) free++; if (c === "food") food++;
  }
  return out;
}

/** Tries each reach and keeps the one that shows the most prices; between equals, the nearer one. */
export function planRadar(items: Item[], lat: number, lng: number, size: number, max = 8, asked = false, must?: Item): Plan {
  let best: Plan = { reach: 1, rings: [], blips: [] };
  for (const reach of [0.5, 1, 2, 5, 10, 25]) {
    const blips = lay(must ? [must, ...items.filter(i => i !== must)] : items, lat, lng, reach, size, max, asked);
    if (must && !blips.some(b => b.item === must)) continue;
    if (blips.length > best.blips.length) best = { reach, rings: RINGS[reach].map(mi => ({ mi, r: reachOf(mi, reach) })), blips };
  }
  return { ...best, blips: [...best.blips].sort((a, b) => a.deg - b.deg) };
}

export type Echo = { id: number; deg: number; x: number; y: number };
/** The rest of what is near: places without room for a sticker, as lights at their true direction and distance. Never an invented one, never under a sticker or on the middle. */
export function echoes(items: Item[], blips: Blip[], lat: number, lng: number, reach: number, size: number, max = 26): Echo[] {
  const half = size / 2, out: Echo[] = [];
  for (const i of items) {
    if (out.length >= max) break;
    const mi = i.distanceMiles; if (mi == null || mi > reach || blips.some(b => b.item === i)) continue;
    const deg = bearingDeg({ lat, lng }, i), r = reachOf(mi, reach), x = Math.sin(deg * rad) * r, y = -Math.cos(deg * rad) * r;
    if (Math.abs(x * half) < 34 && y * half > -14 && y * half < 34) continue;
    if (blips.some(b => Math.abs(b.x - x) * half < b.w / 2 + 6 && Math.abs(b.y - y) * half < H / 2 + 5)) continue;
    if (out.some(e => Math.hypot(e.x - x, e.y - y) * half < 9)) continue;
    out.push({ id: i.id, deg, x, y });
  }
  return out;
}
