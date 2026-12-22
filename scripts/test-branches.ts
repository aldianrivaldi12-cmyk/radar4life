// Run: npx esbuild scripts/test-branches.ts --bundle --platform=node --format=esm --external:cloudflare:* --outfile=/tmp/tb.mjs && node /tmp/tb.mjs
import assert from "node:assert/strict";
import { CHAINS, OFFERS, branchItemId, liveOffers, offerNo, readBranchItemId } from "../worker/chains.ts";
const t = Date.parse("2026-12-22T12:00:00Z") / 1000;
for (const o of OFFERS) { assert.ok(CHAINS.some(c => c.key === o.chain), o.chain); assert.ok(o.url.startsWith("https://")); assert.ok(o.label.length <= 30, o.label); }
assert.equal(new Set(OFFERS.map(offerNo)).size, OFFERS.length); // every offer has its own number
for (const c of CHAINS) assert.ok(OFFERS.some(o => o.chain === c.key), c.key + " has no offer");
const live = liveOffers(t);
assert.ok(live.some(o => o.chain === "lidl")); assert.ok(!live.some(o => o.chain === "harvester")); // starts 27 December
assert.ok(liveOffers(t + 6 * 86400).some(o => o.chain === "harvester"));
assert.ok(!liveOffers(t + 6 * 86400).some(o => o.chain === "lidl")); // veg ended on the 23rd
assert.equal(liveOffers(t + 200 * 86400).length, 0); // nobody re-checked: everything goes quiet
const id = branchItemId(offerNo(OFFERS[3]), 12345);
assert.ok(Number.isSafeInteger(id)); assert.deepEqual(readBranchItemId(id), { no: offerNo(OFFERS[3]), branch: 12345 }); assert.equal(readBranchItemId(25016), null);
console.log("chains: all ok,", live.length, "offers live today");
