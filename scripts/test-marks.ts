// Run: npx esbuild scripts/test-marks.ts --bundle --platform=node --format=esm --external:node:* --outfile=node_modules/.t.mjs --log-level=error && node --no-warnings node_modules/.t.mjs
import assert from "node:assert/strict";
import { MARKS, fileOf, inRow, markOf, slugOf } from "../src/marks.ts";
const names = Object.keys(MARKS);
assert.equal(new Set(names.map(slugOf)).size, names.length, "two shops share an address");
for (const n of names) { assert.equal(fileOf(slugOf(n)), MARKS[n]); assert.match(MARKS[n], /\.(svg|png)$/); }
assert.equal(markOf("M&S"), "/api/mark/mands"); assert.equal(markOf("Nobody"), null); assert.equal(fileOf("../secret"), null); assert.equal(fileOf("constructor"), null);
const r = inRow(new Map([["Tesco", 1], ["M&S", 3], ["Corner shop", 2]]), ["John Lewis", "Tesco"]);
assert.deepEqual(r.map(x => [x.name, x.to, x.line]), [["M&S", "/online?q=M%26S", "3 offers"], ["Tesco", "/online?q=Tesco", "1 offer"], ["John Lewis", "/sales", "sale on now"]], "only shops with something on, each to its own offers");
console.log("marks: all ok");
