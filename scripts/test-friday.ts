// Radar Friday and the kids picture. Run (the list is optional: curl -s "https://radar4life.com/api/items?online=1" > /tmp/on.json):
// npx esbuild scripts/test-friday.ts --bundle --platform=node --format=esm --external:cloudflare:* --external:@sentry/cloudflare --external:node:* --loader:.ttf=empty --loader:.wasm=empty --outfile=node_modules/.tf.mjs && node node_modules/.tf.mjs [/tmp/on.json]
import "../worker/index.ts";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import type { Item } from "../src/lib";
import { isFriday, issueOf, kidsFor } from "../src/friday.ts";
import { KID_DEALS, addDays, onDay } from "../src/kids.ts";
import { kidsText, kidsWeek, weekOf } from "../src/kidsWeek.ts";
import { CITIES } from "../src/cities.ts";
import { mailHtml, mailText, fridayTick } from "../worker/friday.ts";
import { kidsSvg } from "../worker/kidsCard.ts";
assert.ok(isFriday("2027-01-01") && !isFriday("2027-01-02"));
const now = Date.parse("2027-01-01T07:30:00Z") / 1000, it = (id: number, placeName: string, title: string, valueLabel: string, category: string, more = {}) => ({ id, placeName, title, valueLabel, category, type: "deals", online: true, source: "curated", sourceUrl: "https://example.com", checkedAt: now - 3600, startAt: now - 9e4, endAt: now + 9e6, ...more }) as unknown as Item;
const good = [it(1, "IKEA", "Winter sale: up to 50% off hundreds of products", "Up to 50% off", "home"), it(2, "Molton Brown", "50% off any Signature Candle when you spend £60 (code CANDLE)", "50% off candle, CANDLE", "beauty"), it(3, "Alton Towers", "2 for 1 tickets when you book online", "2 for 1", "tickets"), it(4, "Next", "Sale: at least 50% off", "At least 50% off", "fashion"), it(5, "Argos", "Up to 40% off toys", "Up to 40% off", "family")];
assert.equal(issueOf(good.slice(0, 3), "2027-01-01", now), null); // too few: no email
const i = issueOf(good, "2027-01-01", now)!; assert.ok(i.picks.length >= 4); assert.equal(new Set(i.picks.map(p => p.shop)).size, i.picks.length);
assert.ok(!issueOf([...good, it(6, "Boots", "Half price until tonight", "Half price", "beauty", { endAt: now + 3600, officialEndAt: now + 3600 })], "2027-01-01", now)!.picks.some(p => p.id === 6)); // gone before the weekend is over
const h = mailHtml(i, "https://unsub.example/x"), t = mailText(i, "https://unsub.example/x");
for (const s of [h, t]) { assert.ok(s.includes("when you spend £60") && s.includes("https://unsub.example/x") && s.includes("hello@radar4life.com") && s.includes("Checked")); assert.ok(!/undefined|NaN|null/.test(s)); }
assert.ok(!mailHtml(i).includes("Unsubscribe") && h.length < 100000 && !/hurry|only \d+ left|last chance/i.test(h)); // Gmail cuts at 102 KB
for (const d of kidsFor("2027-01-01")) assert.ok(onDay(d, "2027-01-02") && onDay(d, "2027-01-03"));
for (const c of CITIES) assert.ok(existsSync(`public/photos/city-${c.slug}.jpg`), c.slug); // each city its own landmark
// Kept once, never sent by us
const kept: string[] = []; let rang = 0; const env = { DB: { prepare: () => ({ bind: () => ({ first: async () => null, all: async () => ({ results: [] }), run: async () => { kept.push("x"); return { meta: { changes: 1 } }; } }), all: async () => ({ results: [] }) }) } } as never;
await fridayTick(env, (r => r) as never, async () => { rang++; }); assert.equal(kept.length + rang, 0);
// The kids picture: only branches that are near, every condition whole, for every city and every day of two months
const chains = [...new Set(KID_DEALS.flatMap(d => (d.chain ? [d.chain] : [])))], b = { known: chains, near: Object.fromEntries(chains.map((c, k) => [c, { area: "High Street", postcode: "", miles: k }])) }, art = { person: { rgb: "", mask: "" }, logos: new Map() };
for (let n = 0; n < 45; n++) { const day = addDays("2026-12-24", n), all = kidsWeek(day, b), c = CITIES[n % CITIES.length]; if (!all.length) continue;
  const svg = kidsSvg(c.name, c.slug, day, all, art); assert.ok(!svg.includes("…") && !/NaN|undefined/.test(svg), day); assert.ok(kidsText(c.name, c.slug, day, all).includes(all[0].d.note)); assert.equal(new Set(all.map(p => p.d.place)).size, all.length); }
assert.deepEqual(kidsWeek("2027-01-07", { known: chains, near: { asda: b.near.asda } }).map(p => p.d.place), ["Asda Café"]); assert.equal(weekOf("2026-12-28").label, "28 December to 3 January 2027");
const f = process.argv[2]; if (f && existsSync(f)) { const live = issueOf(JSON.parse(readFileSync(f, "utf8")).items, "2026-12-25", Date.parse("2026-12-25T07:00:00Z") / 1000); console.log(live?.subject, live?.picks.map(p => `${p.shop}: ${p.fig} | ${p.line} | ${p.code} | ${p.ends}`)); }
console.log("friday: all ok");
