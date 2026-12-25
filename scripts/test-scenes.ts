// The weekly scenes of the header of Home. Run: npx esbuild scripts/test-scenes.ts --bundle --platform=node --format=esm --external:node:* --outfile=/tmp/tsc.mjs && node /tmp/tsc.mjs
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { INKS, SCENES, scenesOf } from "../src/scenes.ts";
const ids = ["inside", "for", "why", "how"] as const, at = (w: number) => new Date(Date.UTC(2026, 11, 21, 12) + w * 7 * 864e5), all = new Set<string>(), sets = new Set<string>();
for (const s of ids.flatMap(i => SCENES[i])) for (const x of ["b", "f"]) { const f = `public/hero/${s.id}-${x}.webp`; assert.ok(existsSync(f), f); assert.ok(statSync(f).size < 110_000, `${f} is too heavy`); }
for (let w = 0; w < 156; w++) {
  const a = scenesOf(at(w)), b = scenesOf(at(w + 1)), n = ids.map(i => a.pics[i].id); assert.equal(new Set(n).size, 4, `week ${w}`); assert.equal(new Set(ids.map(i => a.inks[i])).size, 4);
  for (const i of ids) { assert.ok(!n.includes(b.pics[i].id), `week ${w}: ${b.pics[i].id} twice running`); assert.notEqual(a.inks[i], b.inks[i]); all.add(a.pics[i].id); }
  sets.add(ids.map(i => a.pics[i].id + a.inks[i]).join());
}
// White letters on every ground: 4.5 or better.
const lum = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
for (const i of INKS) assert.ok(1.05 / (lum(i) + 0.05) >= 4.5, i);
assert.equal(all.size, 12); for (let w = 0; w < 5; w++) console.log(at(w).toISOString().slice(0, 10), ids.map(i => scenesOf(at(w)).pics[i].id).join(", "));
console.log(`scenes: all ok (${all.size} scenes, ${sets.size} different weeks in three years)`);
