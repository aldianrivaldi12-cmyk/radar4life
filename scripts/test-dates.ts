// Dates in another year say their year, countdowns say their unit. Run: npx esbuild scripts/test-dates.ts --bundle --platform=node --format=esm --external:node:* --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tdt.mjs && node /tmp/tdt.mjs
import assert from "node:assert/strict";
import { withYear } from "../src/ends.ts";
import { endWords } from "../src/steals.ts";
import type { Item } from "../src/lib";
const at = (d: string) => Date.parse(d) / 1000, now = at("2026-12-24T17:00:00Z"), it = (end: string) => ({ source: "curated", endAt: at(end), officialEndAt: at(end) }) as unknown as Item;
assert.deepEqual(withYear(at("2026-12-31T12:00:00Z"), now), {}); assert.deepEqual(withYear(at("2027-01-01T00:00:00Z"), now), { year: "numeric" });
assert.deepEqual(withYear(at("2027-06-30T23:30:00Z"), at("2027-12-31T23:59:00Z")), {}); assert.deepEqual(withYear(at("2026-12-15T12:00:00Z"), at("2027-01-02T12:00:00Z")), { year: "numeric" }, "in January an old check says 2026");
assert.equal(endWords(it("2027-01-17T23:59:00Z"), now), "Until 17 Jan 2027"); assert.equal(endWords(it("2026-12-31T23:59:00Z"), at("2026-12-20T10:00:00Z")), "Until 31 Dec"); assert.equal(endWords(it("2026-12-24T23:59:00Z"), now), "Ends tonight");
console.log("dates: all ok");
