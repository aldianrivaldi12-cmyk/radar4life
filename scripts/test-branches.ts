// Run: npx esbuild scripts/test-branches.ts --bundle --platform=node --format=esm --external:cloudflare:* --outfile=/tmp/tb.mjs && node /tmp/tb.mjs
import assert from "node:assert/strict";
import { CHAINS, OFFERS, branchItemId, goingQuiet, liveOffers, offerNo, readBranchItemId } from "../worker/chains.ts";
const t = Date.parse("2026-12-22T12:00:00Z") / 1000;
for (const o of OFFERS) { assert.ok(CHAINS.some(c => c.key === o.chain), o.chain); assert.ok(o.url.startsWith("https://")); assert.ok(o.label.length <= 30, o.label); }
assert.equal(new Set(OFFERS.map(offerNo)).size, OFFERS.length); // every offer has its own number
for (const c of CHAINS) assert.ok(OFFERS.some(o => o.chain === c.key), c.key + " has no offer");
const live = liveOffers(t);
assert.ok(live.some(o => o.chain === "lidl")); assert.ok(!live.some(o => o.chain === "harvester")); // starts 27 December
assert.ok(liveOffers(t + 6 * 86400).some(o => o.chain === "harvester"));
assert.ok(!liveOffers(t + 6 * 86400).some(o => o.chain === "lidl")); // veg ended on the 23rd
assert.equal(liveOffers(t + 200 * 86400).length, 0); // nobody re-checked: everything goes quiet
// 24 Dec 2026: ODEON's weekly offer would have vanished on 26 December, two days before the next Monday.
const boxing = Date.parse("2026-12-28T12:00:00Z") / 1000, has = (at: number, chain: string, m?: Map<number, { okAt: number | null; bad: number }>) => liveOffers(at, m).some(o => o.chain === chain);
assert.ok(has(boxing, "odeon")); assert.ok(has(boxing, "ikea"));
const od = OFFERS.find(o => o.chain === "odeon")!, no = offerNo(od), jan = Date.parse("2027-01-12T12:00:00Z") / 1000, feb = Date.parse("2027-02-01T12:00:00Z") / 1000;
assert.ok(goingQuiet(jan).some(o => o.chain === "odeon"), "the Office is warned before it goes quiet"); assert.ok(!goingQuiet(boxing).some(o => o.chain === "odeon"));
assert.ok(!has(feb, "odeon"), "nobody looked: quiet"); assert.ok(has(feb, "odeon", new Map([[no, { okAt: feb - 86400, bad: 0 }]])), "seen yesterday: stays");
assert.ok(!has(boxing, "odeon", new Map([[no, { okAt: boxing - 9 * 86400, bad: 2 }]])), "missing twice: off the radar");
assert.ok(!goingQuiet(boxing + 5 * 86400).some(o => o.officialEndAt != null || o.quiet), "a date of the company's own is not a warning");
{ const o = OFFERS.find(x => x.until)!, end = Date.parse(o.until + "T23:59:59Z") / 1000; assert.ok(!liveOffers(end + 1, new Map([[offerNo(o), { okAt: end, bad: 0 }]])).some(x => x.title === o.title), "the company's own end date always wins"); }
const id = branchItemId(offerNo(OFFERS[3]), 12345);
assert.ok(Number.isSafeInteger(id)); assert.deepEqual(readBranchItemId(id), { no: offerNo(OFFERS[3]), branch: 12345 }); assert.equal(readBranchItemId(25016), null);
console.log("chains: all ok,", live.length, "offers live today");
