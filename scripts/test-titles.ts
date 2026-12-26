// npx esbuild scripts/test-titles.ts --bundle --platform=node --format=esm --external:node:* --resolve-extensions=.ts,.tsx,.js --loader:.css=empty --loader:.woff2=empty --outfile=/tmp/tt.mjs && node /tmp/tt.mjs
import assert from "node:assert";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { WHO, whoIn } from "../src/leapPics";
import { WORDS } from "../src/Word";

// The header of Home: every chapter has a photo of its own, and next Monday another one.
const day = (s: string) => new Date(s + "T10:00:00Z"), ids = Object.keys(WHO);
assert.equal(ids.length, 4);
for (const d of ["2026-12-25", "2026-12-28", "2027-01-04", "2027-06-01"]) assert.equal(new Set(ids.map(i => whoIn(i, day(d)).src)).size, 4, d);
for (const i of ids) { assert.notEqual(whoIn(i, day("2026-12-25")).src, whoIn(i, day("2026-12-28")).src); for (const p of WHO[i]) assert.ok(existsSync(`public/leap/${p.src}.webp`), p.src); }
for (const w of Object.keys(WORDS)) assert.ok(existsSync(`public/words/p-${w}.webp`), w);
// The raised lines of Home are there, and the old stretched lettering stays away (owner, 26 December 2026: "looks old-fashioned").
for (const i of ids) assert.ok(existsSync(`public/leap/w-${i}.webp`), i);
for (const f of readdirSync("src").filter(f => /\.(css|tsx)$/.test(f))) assert.ok(!/Anybody|font-stretch:\s*(?!75%|condensed)1[0-9]{2}%|font-family:\s*Stretch/.test(readFileSync("src/" + f, "utf8")), f);
// No title may be forgotten: a plain h2 with fixed words in a public page is a mistake.
const skip = /Office|Moderation|Game|MapPage|Stories|Fuel|FreeDay|Spotlight/, left: string[] = [];
for (const f of readdirSync("src").filter(f => f.endsWith(".tsx") && !skip.test(f))) for (const m of readFileSync("src/" + f, "utf8").matchAll(/<h2[^>]*>([A-Z][^<{]{3,})<\/h2>/g)) { if (!(f === "Pages.tsx" && /^(Admin|Add offer|Latest)$/.test(m[1]))) left.push(f + ": " + m[1]); };
console.log("still plain:", left.join(" | ") || "none");
assert.ok(left.length === 0, left.join("\n"));
console.log("titles ok");
