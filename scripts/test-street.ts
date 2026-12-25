// Run: npx esbuild scripts/test-street.ts --bundle --platform=node --format=esm --external:node:* --resolve-extensions=.ts,.tsx,.js --outfile=node_modules/.t.mjs --log-level=error && node --no-warnings node_modules/.t.mjs [saved online list]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Item } from "../src/lib.ts";
import { cut, plain, street } from "../src/street.ts";
const now = Date.parse("2026-12-25T13:00:00Z") / 1000, D = 86400; let id = 0;
const o = (placeName: string, category: string, title: string, valueLabel: string, x: Partial<Item> = {}) => ({ id: ++id, placeName, category, title, valueLabel, online: true, startAt: now - 3 * D, endAt: now + 30 * D, checkedAt: now - D, sourceUrl: "https://a.example/", ogImageUrl: null, ...x }) as unknown as Item;
assert.deepEqual(cut("Up to 60% off"), { pct: 60, gbp: null, word: "Up to" }); assert.deepEqual(cut("Sale: at least 50% off"), { pct: 50, gbp: null, word: "At least" }); assert.deepEqual(cut("Half-price toys"), { pct: 50, gbp: null, word: "" }); assert.deepEqual(cut("Winter Sale"), { pct: null, gbp: null, word: "" }); assert.deepEqual(cut("Up to £350 off Pixel 10"), { pct: null, gbp: "£350", word: "Up to" }); assert.equal(plain("Up to £350 off Pixel 10"), "Pixel 10"); assert.equal(cut("Sofas from £265").gbp, null);
assert.equal(plain("Up to 70% Off our stylish bedding designs"), "stylish bedding designs"); assert.equal(plain("Winter sale - up to 50% off"), "Winter sale"); assert.equal(plain("Women's sale up to 50% off"), "Women's sale");
const s = street([o("Hobbs", "fashion", "Up to 60% off winter sale", "Up to 60% off"), o("M&S", "fashion", "Sale up to 50% off clothes", "Up to 50% off"), o("HP", "tech", "Student store", "Up to 60% off"), o("TK Maxx", "fashion", "Clearance: up to 91% off RRP", "Up to 91% off", { checkedAt: now - 20 * D }), o("Shop", "home", "Sale up to 15% off", "Up to 15% off")], now), names = s.on.map(w => w.shop);
assert.ok(names.includes("Hobbs") && !names.includes("HP") && !names.includes("TK Maxx") && !names.includes("Shop"), "students, stale and small figures stay out"); assert.equal(names.filter(n => n === "M&S").length, 1, "one window a shop"); assert.ok(s.soon.some(w => w.shop === "Lush")); assert.ok(!names.includes("Lush"));
assert.ok(!street([o("eBay UK", "shopping", "Up to 70% off Christmas deals", "Up to 70% off")], now).on.some(w => w.shop === "eBay UK"), "Christmas deals leave with Christmas"); assert.equal(street([o("Sweaty Betty", "fashion", "Sweaty Betty Sale - Up To 60% Off", "Up to 60% off")], now).on.find(w => w.shop === "Sweaty Betty")!.line, "Sale");
if (process.argv[2]) { const all = (JSON.parse(readFileSync(process.argv[2], "utf8")) as { items: Item[] }).items, r = street(all, now); console.log(r.on.length, "windows"); for (const w of r.on) console.log(w.word, w.pct ?? "-", "|", w.shop, "|", w.line, "|", w.kinds.join("+"), "|", w.proof, w.end ? new Date(w.end * 1000).toISOString().slice(0, 10) : ""); console.log("soon", r.soon.map(w => w.shop).join(", ")); }
console.log("street: all ok");
import { pack } from "../src/pack.ts";
import { glass, WALL, type Win } from "../src/street.ts";
const win = (n: number, o: Partial<Win> = {}): Win => ({ id: `w${n}`, shop: `Shop ${n}`, pct: 60, gbp: null, word: "Up to", line: "Sale", kinds: [], url: "https://x", src: "https://x", read: 1, proof: "shop", start: 0, end: null, note: undefined, dayOnly: undefined, item: null, ...o }) as unknown as Win;
const many = [win(0, { proof: "press" as Win["proof"], pct: 80 }), ...Array.from({ length: 30 }, (_, n) => win(n + 1))], g = glass(many);
assert.equal(g.wall.length, WALL); assert.equal(g.wall.length + g.rest.length, many.length, "nothing gets lost"); assert.ok(!g.wall.some(w => w.id === "w0"), "a figure from the press never hangs on a full glass"); assert.deepEqual(glass(many.slice(0, 4)).rest, [], "few sales: all of them hang");
for (const W of [288, 361, 398, 920]) {
  const sizes = Array.from({ length: 52 }, (_, k) => (k === 0 ? 226 : k % 11 === 3 ? 176 : k < 5 ? 162 : k < 18 ? 138 : k < 42 ? 121 : 107)), { spots, height } = pack(sizes, W); let area = 0;
  for (let i = 0; i < spots.length; i++) { const a = spots[i]; area += Math.PI * a.r * a.r; assert.ok(a.x - a.r >= -1 && a.x + a.r <= W + 1 && a.y - a.r >= -1, "inside the wall"); for (let j = 0; j < i; j++) { const b = spots[j]; assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= a.r + b.r + 3, `stickers ${i} and ${j} do not cover each other at ${W}`); } }
  assert.ok(area / (W * height) > 0.6, `close together at ${W}: ${(area / (W * height)).toFixed(2)}`);
}
console.log("stickers: all ok");
