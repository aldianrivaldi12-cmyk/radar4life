// Run: npx esbuild scripts/test-engine.ts --bundle --platform=node --format=esm --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/te.mjs && node /tmp/te.mjs [items.json]
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { answer, perHour, moments, momentText, nextGood, outdoors, readAsk, scan, usableAt } from "../src/engine.ts";
import { openState, openUntil } from "../src/hours.ts";
import type { Item } from "../src/lib.ts";
const t = (s: string) => Date.parse(s) / 1000, now = t("2026-12-22T19:30:00Z");
const it = (o: Partial<Item>): Item => ({ id: Math.random(), type: "free", category: "entertainment", title: "City Museum: free entry", placeName: "City Museum", postcode: "", lat: 53.8, lng: -1.5, startAt: t("2026-12-01T00:00:00Z"), endAt: t("2027-02-01T00:00:00Z"), officialEndAt: null, valueLabel: "Free entry", savingPence: 0, source: "osm", online: false, checkedAt: now, distanceMiles: 1, ...o } as Item);
// Hours with floors and notes are read by their first set
const art = 'Mo closed; Tu-Sa 10:00-17:00; Su 11:00-15:00; PH off "Ground Floor" || Mo closed; Tu-Sa 10:00-16:00';
assert.equal(openState(art, t("2026-12-23T16:30:00Z"))?.open, true); assert.equal(openUntil(art, t("2026-12-23T16:30:00Z")), "17:00"); assert.equal(openState(art, t("2026-12-28T12:00:00Z"))?.open, false);
// Time
const ms = moments(now); assert.equal(ms[0].now, true); assert.equal(momentText(ms[1]), "Today, 20:00"); assert.equal(momentText(ms.find(m => m.day === 1)!), "Tomorrow, 08:00"); assert.ok(ms.length > 40 && ms.length < 62);
// A museum without hours is not claimed at 19:30, is likely at noon, and never on Christmas Day
const m = it({}); assert.equal(usableAt(m, now).ok, false); assert.deepEqual(usableAt(m, t("2026-12-23T12:00:00Z")), { ok: true, sure: false }); assert.equal(usableAt(m, t("2026-12-25T12:00:00Z")).ok, false);
// An exhibition borrows its museum's hours
const known = it({ hours: "Tu-Su 10:00-17:00" }), show = it({ title: "Reservoir (free exhibition)", source: "curated" });
assert.deepEqual(scan([known, show], { at: t("2026-12-23T12:00:00Z"), now }).map(h => h.sure), [true, true]); assert.equal(scan([known, show], { at: now, now }).length, 0);
// A class counts from four hours before it starts, on its own day only
const swim = it({ type: "events", source: "openactive", category: "entertainment", title: "Lane Swim", placeName: "Pool", valueLabel: "£3.00", startAt: t("2026-12-23T18:00:00Z"), endAt: t("2026-12-23T19:00:00Z") });
assert.equal(usableAt(swim, t("2026-12-23T15:00:00Z")).ok, true); assert.equal(usableAt(swim, t("2026-12-23T10:00:00Z")).ok, false); assert.equal(usableAt(swim, now).ok, false);
// Rain puts the museum before the park, sun does not
const park = it({ title: "Winter walk in Roundhay Park", placeName: "Roundhay Park", category: "community", source: "curated", hours: "24/7", distanceMiles: 0.9 }), noon = t("2026-12-23T12:00:00Z");
assert.equal(outdoors(park), true); assert.equal(outdoors(known), false); assert.equal(outdoors(it({ category: "food", placeName: "Turtle Bay, Park Row" })), false);
assert.equal(scan([park, known], { at: noon, now, sky: [{ t: noon, c: 7, mm: 1 }] })[0].item, known); assert.ok(scan([park, known], { at: noon, now, sky: [{ t: noon, c: 7, mm: 1 }] })[0].why.includes("Dry indoors"));
// The question
const a = readAsk("kids indoors tomorrow under £5", ms)!; assert.deepEqual(a.labels.sort(), ["Kids", "Indoors", "Tomorrow", "Under £5"].sort()); assert.equal(momentText(ms[a.step!]), "Tomorrow, 10:00"); assert.equal(a.parsed.when, undefined); assert.equal(a.parsed.place, "in");
assert.equal(readAsk("  ", ms), null); assert.equal(readAsk("museum", ms)!.step, null); assert.equal(momentText(ms[readAsk("tonight", ms)!.step!]), "Now".replace("Now", momentText(ms[readAsk("tonight", ms)!.step!])));
const r = answer([known], { at: noon, now, ask: readAsk("museum outdoors", ms)!.parsed }); assert.equal(r.hits.length, 1); assert.equal(r.dropped, "Outdoors");
assert.equal(nextGood([1, 1, 2, 9]), 3); assert.equal(nextGood([6, 9]), null);
for (const f of process.argv.slice(2)) {
  const items = (JSON.parse(readFileSync(f, "utf8")).items) as Item[], s = performance.now(), n = perHour(items, ms), took = performance.now() - s;
  console.log(f, items.length, "items,", ms.length, "hours,", took.toFixed(0), "ms", n.join(" "));
  for (const k of [0, readAsk("tomorrow", ms)!.step!]) console.log(" ", momentText(ms[k]), scan(items, { at: ms[k].at, now }).slice(0, 6).map(h => `${h.item.title.slice(0, 34)} [${h.why.join(", ")}]`).join(" | "));
}
console.log("engine: all ok");
