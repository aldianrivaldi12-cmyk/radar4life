// Run: node scripts/test-sales.ts
import assert from "node:assert/strict";
import { SALES, WAITING, HOURS_26, endOf, gap, saleIcs, split } from "../src/sales.ts";
const t = (s: string) => Date.parse(s) / 1000;
assert.equal(split(t("2026-12-24T15:59:59Z")).next[0].id, "next"); assert.equal(split(t("2026-12-24T16:59:59Z")).next[0].id, "jl");
assert.ok(split(t("2026-12-24T17:00:00Z")).live.some(s => s.id === "jl"), "moves to On now by itself");
assert.deepEqual(split(t("2026-12-24T17:00:00Z")).next.map(s => s.id), ["lush", "massimo"]);
assert.ok(!split(t("2026-12-24T17:00:00Z")).next.some(s => !s.dayOnly), "no countdown without a time");
assert.ok(!split(t("2027-01-04T00:00:01Z")).live.some(s => !s.end), "no end date: gone after 4 January");
assert.deepEqual(split(t("2027-01-20T12:00:00Z")).live.map(s => s.id).sort(), ["drmartens", "jl", "lush", "mk"]);
assert.equal(split(t("2027-02-03T00:00:00Z")).live.length, 0);
assert.deepEqual(gap(3661), [[1, "hour"], [1, "min"], [1, "sec"]]);
assert.match(saleIcs(SALES[0]), /DTSTART:20261224T170000Z/);
for (const s of [...SALES, ...WAITING]) assert.ok(s.url.startsWith("https://"), s.shop);
for (const s of SALES) { assert.ok(s.src && s.read, s.shop); assert.ok(endOf(s) > 0); }
for (const h of HOURS_26) assert.ok(h.src.startsWith("https://"));
assert.equal(new Set(SALES.map(s => s.id)).size, SALES.length);
console.log("sales: all ok");
