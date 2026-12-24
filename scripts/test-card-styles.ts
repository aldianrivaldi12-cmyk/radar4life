// Every channel post gets its own look, and no look cuts a condition. Run (the list of offers is optional: curl -s "https://radar4life.com/api/items?online=1" > /tmp/on.json):
// npx esbuild scripts/test-card-styles.ts --bundle --platform=node --format=esm --external:node:* --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tcs.mjs && node /tmp/tcs.mjs [/tmp/on.json]
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import type { Item } from "../src/lib";
import { maySend } from "../src/air";
import type { Card } from "../worker/card.ts";
import { SCENES, STYLES, castOf, needs, pictureSvg, styleOf } from "../worker/cardStyles.ts";
const now = Date.parse("2026-12-24T17:00:00Z") / 1000, art = { person: { rgb: "", mask: "" }, photo: "", logos: new Map() };
const it = (id: number, placeName: string, title: string, valueLabel: string) => ({ id, placeName, title, valueLabel, category: "home", type: "deals", online: true, source: "curated", sourceUrl: "https://example.com", website: "", checkedAt: now, endAt: now + 9e6, startAt: 1 }) as unknown as Item;
const some = [it(1, "Molton Brown", "50% off any Signature Candle when you spend £60 (code CANDLE)", "50% off candle, CANDLE"), it(2, "Asda", "Christmas veg 7p: potatoes 2kg, carrots 1kg, parsnips and sprouts 500g, broccoli 360g", "Veg 7p each"), it(3, "Railcard", "A third off rail fares for £35 a year", "1/3 off, £35/year"), it(4, "Next", "Sale: at least 50% off, online from 4pm on 24 December", "At least 50% off"), it(5, "Morrisons", "Christmas veg 1p with More Card: carrots 1kg, parsnips and sprouts 500g, swede (max 6 each)", "Veg 1p, More Card")];
const card = (seed: number, items: Item[], kind: Card["kind"] = items.length === 1 ? "star" : items.length === 5 ? "five" : "new"): Card => ({ kind, items, day: "2026-12-24", now, seed, ...(items.length ? {} : { hook: "Happy New Year. Let's make it a cheaper one", lines: ["Many places are closed today."], go: "Find money you could claim" }) });
// Eight posts in a row are eight looks, and the ninth is not the first again: another person, photo or colour.
for (let s = 0; s < 80; s++) { assert.equal(new Set(Array.from({ length: 8 }, (_, k) => styleOf(card(s + k, some)))).size, 8); assert.notEqual(pictureSvg(card(s, some), art) + JSON.stringify(needs(card(s, some))), pictureSvg(card(s + 8, some), art) + JSON.stringify(needs(card(s + 8, some)))); }
const plainWords = (svg: string) => [...svg.replace(/base64,[^"]*/g, "").matchAll(/>([^<]+)<\/text>/g)].map(m => m[1]).join(" ");
function look(c: Card): string { const svg = pictureSvg(c, art); assert.doesNotMatch(svg, /NaN|undefined|Infinity/, `${styleOf(c)} ${c.items.length}`); assert.doesNotMatch(svg, /(?:width|height|r|font-size)="-/, `${styleOf(c)} ${c.items.length}: nothing smaller than zero`); return plainWords(svg); }
for (let s = 0; s < 16; s++) { for (const n of [1, 2, 3, 4, 5]) { const w = look(card(s, some.slice(0, n))); assert.match(w, /when you spend £60/, `${styleOf(card(s, some))} ${n}: the condition stands`); assert.ok(!w.includes("…"), `${styleOf(card(s, some))} ${n}: ${w}`); if (n === 5) assert.match(w, /with More Card/); } assert.match(look(card(s, [], "day")), /closed today/); }
// A single offer stands beside a person or the corgi, or a street or a mug: never beside something that could be the offer.
for (let s = 0; s < 80; s++) { const who = needs(card(s, some.slice(0, 1))).who; if (who) assert.ok(!["popcorn", "case", "gift", "gifts"].includes(who), who); } assert.ok(Array.from({ length: 6 }, (_, k) => castOf(card(2 + 8 * k, some))).every((w, k, l) => l.indexOf(w) === k), "six covers, six people");
// Nobody stands in two pictures out of any five in a row.
for (let s = 0; s < 200; s++) { const w = Array.from({ length: 5 }, (_, k) => needs(card(s + k, some.slice(0, 2))).who).filter(Boolean); assert.equal(new Set(w).size, w.length, `${s}: ${w}`); }
for (const f of SCENES) assert.ok(existsSync(`public/photos/${f}.jpg`), f); assert.equal(STYLES.length, 8);
if (process.argv[2]) { const l = (JSON.parse(readFileSync(process.argv[2], "utf8")).items as Item[]).filter(i => maySend(i, Date.now() / 1000)); let cut = 0, seen = 0; const which = new Map<string, number>(); for (let s = 0; s < 8; s++) for (const n of [1, 2, 3, 5]) for (let k = 0; k + n <= l.length; k += n) { seen++; const w = look(card(s, l.slice(k, k + n))); if (w.includes("…")) { cut++; which.set(`${STYLES[s]} ${n}`, (which.get(`${STYLES[s]} ${n}`) ?? 0) + 1); } } console.log(`${l.length} real offers, ${seen} pictures, ${cut} with a cut sentence`, [...which]); }
console.log("channel pictures: all ok");
