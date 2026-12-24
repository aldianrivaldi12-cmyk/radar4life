// Run: npx esbuild scripts/test-kids.ts --bundle --platform=node --format=esm --external:cloudflare:* --external:@sentry/cloudflare --loader:.ttf=empty --loader:.wasm=empty --outfile=node_modules/.tk.mjs && node node_modules/.tk.mjs
import "../worker/index.ts"; // the worker starts from index, so its parts load in the same order here
import assert from "node:assert/strict";
import { KID_CHAINS, KID_DEALS, comingAfter, onDay, weekAhead } from "../src/kids.ts";
import { CHAINS, KIDS_NOT_AT, OFFERS, liveOffers } from "../worker/chains.ts";
import { kidsHtml } from "../worker/seo.ts";
import { nearestBranches } from "../worker/branches.ts";
import { localOffers } from "../worker/online.ts";
import { CITIES } from "../src/cities.ts";
for (const c of KID_CHAINS) assert.ok(CHAINS.some(x => x.key === c), c);
for (const d of comingAfter("2026-12-22")) assert.ok(d.to, d.id); // the page prints both dates
const bella = (iso: string) => KID_DEALS.filter(d => d.chain === "bella" && onDay(d, iso)).length;
assert.equal(bella("2026-12-26"), 1); assert.equal(bella("2026-12-25"), 0); // a Saturday inside the Christmas offer
assert.equal(bella("2027-01-04"), 0); assert.equal(bella("2027-01-07"), 1); assert.equal(bella("2027-01-08"), 0); // then Sunday to Thursday
assert.ok(OFFERS.filter(o => o.chain === "bella").every(o => o.notNear === KIDS_NOT_AT.bella));
const t = Date.parse("2026-12-24T12:00:00Z") / 1000, tgi = liveOffers(t).find(o => o.chain === "tgi")!;
assert.equal(tgi.officialEndAt, null); assert.ok(!liveOffers(t + 12 * 86400).some(o => o.chain === "tgi")); // no end date of its own, still quiet after 3 January
// Nearest: the left-out branch is skipped, far ones are not near
const rows = [{ chain: "bella", area: "Shaftesbury Avenue", postcode: "W1D 6LQ", lat: 51.5121, lng: -0.1321 }, { chain: "bella", area: "Greenhithe", postcode: "", lat: 51.4378, lng: 0.2 }, { chain: "asda", area: "Old Kent Road", postcode: "", lat: 51.485, lng: -0.07 }];
const env = { DB: { prepare: (q: string) => ({ bind: () => ({ all: async () => ({ results: q.startsWith("SELECT chain FROM branch_sync") ? [{ chain: "bella" }, { chain: "asda" }, { chain: "turtlebay" }] : rows }) }) }) } } as any;
const n = await nearestBranches(env, KID_CHAINS, 51.5074, -0.1278);
assert.equal(n.near.bella.area, "Greenhithe"); assert.equal(n.near.turtlebay, undefined); assert.ok(n.near.asda.miles > 2 && n.near.asda.miles < 4);
const html = kidsHtml(CITIES.find(c => c.slug === "london")!, "2026-12-22", n);
assert.ok(!html.includes("Turtle Bay") && html.includes("Greenhithe") && html.includes("<b>Thursday</b>")); assert.ok(html.includes("Premier Inn") && !html.includes("Banana Tree")); // unknown chain stays, without a branch
assert.ok(kidsHtml(null, "2026-12-22", null).includes("Turtle Bay"));
assert.equal(weekAhead("2026-12-22").days[3].free.length, 0); // Christmas Day
// The exhibition that closes for Christmas is not shown as ending
const s = (d: string) => localOffers(Date.parse(d + "T12:00:00Z") / 1000).filter(x => x.placeName === "Henry Moore Institute" && x.title.startsWith("Sagarika"));
assert.equal(s("2026-12-22").length, 1); assert.equal(s("2026-12-22")[0].officialEndAt, null); assert.equal(s("2026-12-28").length, 0); assert.ok(s("2027-01-05")[0].officialEndAt);
console.log("kids: all ok");
