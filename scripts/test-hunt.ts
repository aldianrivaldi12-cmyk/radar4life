// Run: npx esbuild scripts/test-hunt.ts --bundle --platform=node --format=esm --external:react --external:lucide-react --external:@sentry/* --resolve-extensions=.ts,.tsx,.js --outfile=node_modules/.t.mjs --log-level=error && node --no-warnings node_modules/.t.mjs [saved online list]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Item } from "../src/lib.ts";
import { WHO, bagLink, deep, leftOver, mayHunt, readBag, round, shopList, shopOf, whoOf, type Ask } from "../src/hunt.ts";
const now = 1798200000, D = 86400; let id = 0;
const o = (placeName: string, category: string, title: string, valueLabel: string, x: Partial<Item> = {}): Item => ({ id: ++id, type: "deals", category, title, placeName, valueLabel, startAt: now - 5 * D, endAt: now + 20 * D, checkedAt: now - D, addedAt: now - 9 * D, online: true, source: "curated", hot: 0, cold: 0, ...x } as Item);
const ask = (x: Partial<Ask> = {}): Ask => ({ who: [], big: false, shops: [], seen: [], now, ...x });
const L = [
  o("Next", "fashion", "Sale: at least 50% off", "At least 50% off"), o("M&S", "fashion", "30% off selected Superdry", "30% off"), o("M&S", "supermarket", "Stir Fry Dine In for 2 £8", "Dine In £8"),
  o("The Entertainer", "family", "Half-price toys, games and puzzles", "Half price"), o("Morrisons", "supermarket", "Buy 2 for £12 on Pampers nappies with More Card", "2 for £12 More Card"),
  o("Dunelm", "home", "Sale up to 50% off", "Up to 50% off"), o("Tesco", "supermarket", "Meal deal £3.85", "£3.85"), o("Asda", "supermarket", "Buy 6 or more wine, save 25%", "25% off wine"),
  o("Dune", "fashion", "Student discount 20% off full-price styles", "20% off for students"), o("GOV.UK", "bills", "Winter Fuel Payment", "£100-£300"), o("LEGOLAND", "tickets", "Day ticket from £36", "£36"),
  o("Boots", "beauty", "3 for 2 on gifts", "3 for 2"), o("Old", "home", "40% off lamps", "40% off", { checkedAt: now - 30 * D }), o("Gone", "home", "40% off rugs", "40% off", { endAt: now - 60 }),
];
const r = round(L, ask()), names = r.map(shopOf);
assert.ok(!names.includes("GOV.UK") && !names.includes("Old") && !names.includes("Gone"), "help, stale and ended offers stay out"); assert.ok(!r.some(i => /wine|Student/.test(i.title)), "no alcohol, students only when asked");
assert.equal(new Set(names).size, names.length, "one offer a shop"); assert.notEqual(r[0].category, "supermarket", "food never opens");
assert.equal(shopOf(round(L, ask({ shops: ["Boots"] }))[0]), "Boots", "your own shop comes first");
assert.ok(round(L, ask({ who: ["student"] })).every(i => /Student/.test(i.title))); assert.ok(round(L, ask({ who: ["kids"] })).some(i => /nappies/.test(i.title)), "nappies are for the kids"); assert.ok(round(L, ask({ who: ["kids"] })).every(i => whoOf(i).includes("kids")));
assert.ok(round(L, ask({ big: true })).every(deep)); assert.ok(deep(L[0]) && deep(L[3]) && deep(L[5]) && !deep(L[1]) && !deep(L[4]), "half price or better");
assert.ok(!round(L, ask({ seen: [r[0].id] })).some(i => i.id === r[0].id), "nothing comes twice"); assert.equal(round(L, ask({ seen: L.map(i => i.id) })).length, 0); assert.deepEqual(round(L, ask()), round(L, ask()), "the same question, the same round");
assert.deepEqual(readBag("?bag=3,4,4,x,-1,99999999999"), [3, 4]); assert.deepEqual(readBag(bagLink([7, 8]).slice(5)), [7, 8]); assert.equal(readBag("?bag=" + Array.from({ length: 60 }, (_, k) => k + 1).join()).length, 24);
const meals = ["A", "B", "C", "D"].map(n => o(n, "family", "Kids eat free every day", "Kids eat free")), sales = Array.from({ length: 12 }, (_, k) => o("S" + k, "fashion", "Winter sale up to 70% off", "Up to 70% off")), other = Array.from({ length: 9 }, (_, k) => o("P" + k, "home", "Mug £" + (k + 2), "£" + (k + 2)));
const v = round([...meals, ...sales, ...other], ask()); assert.equal(v.length, 12); assert.ok(v.filter(i => /sale/.test(i.title)).length <= 6 && v.filter(i => /eat free/.test(i.title)).length <= 2, "a round is a mix"); assert.equal(round(sales, ask()).length, 12, "and it is still full when there is nothing else");
assert.equal(shopList(L, now)[0].name, "M&S"); assert.ok(!mayHunt(L[9], now, true));
if (process.argv[2]) {
  const j = JSON.parse(readFileSync(process.argv[2], "utf8")) as { items: Item[] } | Item[], all = Array.isArray(j) ? j : j.items, t = Math.max(...all.map(i => i.checkedAt)) + 600;
  console.log("shops", shopList(all, t).length, "all", leftOver(all, ask({ now: t })), ...WHO.map(w => `${w.id} ${leftOver(all, ask({ now: t, who: [w.id] }))}`), "half", leftOver(all, ask({ now: t, big: true })));
  for (const a of [ask({ now: t }), ask({ now: t, who: ["kids"] }), ask({ now: t, who: ["wear"], big: true }), ask({ now: t, who: ["student"] }), ask({ now: t, who: ["home"] })]) { console.log("--", a.who.join() || "everything", a.big ? "half" : ""); for (const i of round(all, a)) console.log("  ", shopOf(i), "|", i.title, "|", i.valueLabel); }
}
console.log("hunt: all ok");
