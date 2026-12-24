// The weekly pictures of the guide. Run: npx esbuild scripts/test-heads.ts --bundle --platform=node --format=esm --external:node:* --outfile=/tmp/th.mjs && node /tmp/th.mjs
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { POOLS, headsOf, weekOf, type ChapterId } from "../src/heads.ts";
const ids = Object.keys(POOLS) as ChapterId[], at = (w: number, h = 12) => new Date(Date.UTC(2026, 11, 21, h) + w * 7 * 864e5);
for (const h of ids.flatMap(i => POOLS[i])) assert.ok(existsSync(`public${h.src}`), h.src);
const seen = new Map<string, number>(), all = new Set<string>(); let folk = 0;
for (let w = 0; w < 260; w++) {
  const a = headsOf(at(w)), b = headsOf(at(w + 1)), names = ids.map(i => a.pics[i].id); assert.equal(new Set(names).size, 4, `week ${w}: four different pictures`); assert.equal(new Set(Object.values(a.grounds)).size, 4);
  const people = ids.filter(i => a.pics[i].who).length; folk += people; assert.ok(people <= 2, `week ${w}: ${people} with people`);
  for (const i of ids) { assert.ok(!names.includes(b.pics[i].id), `week ${w} ${i}: ${b.pics[i].id}`); assert.notEqual(a.grounds[i], b.grounds[i]); }
  const key = names.join(); assert.ok(!seen.has(key) || w - seen.get(key)! > 26, `week ${w}: ${key}`); seen.set(key, w); names.forEach(n => all.add(n));
  for (let d = 0; d < 7; d++) assert.deepEqual(headsOf(new Date(at(w).getTime() + d * 864e5)).pics, a.pics, "the same all week");
}
// Monday 00:00 in London, in winter and in summer time.
assert.equal(weekOf(new Date("2026-12-27T23:59:00Z")), 0); assert.equal(weekOf(new Date("2026-12-28T00:00:00Z")), 1); assert.equal(weekOf(new Date("2027-06-06T23:30:00Z")), weekOf(new Date("2027-06-07T12:00:00Z")));
assert.ok(all.size >= 20, `${all.size}`); for (let w = 0; w < 8; w++) { const a = headsOf(at(w)); console.log(at(w).toISOString().slice(0, 10), ids.map(i => a.pics[i].id).join(", ")); }
console.log(`weekly pictures: all ok (${all.size} pictures, ${(folk / 260).toFixed(1)} of 4 with people)`);
