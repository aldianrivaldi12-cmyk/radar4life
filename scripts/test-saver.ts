// The savings page opens empty; an earlier visit is offered, never filled in. Run: npx esbuild scripts/test-saver.ts --bundle --platform=node --format=esm --external:node:* --outfile=/tmp/tsv.mjs && node /tmp/tsv.mjs
import assert from "node:assert/strict";
import { EMPTY, answered, match, remembered, touched } from "../src/saver.ts";
assert.equal(touched(EMPTY), false); assert.equal(answered(EMPTY), false);
for (const t of [null, "", "{}", "not json", "null", JSON.stringify(EMPTY), '{"kids":"x"}', "[]"]) assert.equal(remembered(t), null, String(t));
const a = { ...EMPTY, nation: "eng" as const, home: "alone" as const, age: "a31_59" as const }; assert.deepEqual(remembered(JSON.stringify(a)), a); assert.ok(answered(a) && match(a).length > 0);
assert.ok(remembered('{"nation":"sco"}')); assert.equal(answered(remembered('{"nation":"sco"}')!), false, "one answer is not enough for a list");
console.log("savings: all ok");
