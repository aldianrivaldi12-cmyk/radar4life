// Run: npx esbuild scripts/test-apps.ts --bundle --platform=node --format=esm --external:react --external:lucide-react --resolve-extensions=.ts,.tsx,.js --outfile=node_modules/.t.mjs --log-level=error && node --no-warnings node_modules/.t.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { APPS, appFor } from "../src/apps.ts";
const page = readFileSync("src/App.tsx", "utf8"), hex = (h: string) => { const v = h.length === 4 ? [...h.slice(1)].map(c => c + c) : h.slice(1).match(/../g)!; return v.map(x => { const n = parseInt(x, 16) / 255; return n <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }); }, lum = (h: string) => { const [r, g, b] = hex(h); return .2126 * r + .7152 * g + .0722 * b; };
for (const a of APPS) { assert.ok(page.includes(`"${a.to}"`), a.to + " has no page"); const [x, y] = [lum(a.c), lum(a.on)].sort((p, q) => q - p); assert.ok((x + .05) / (y + .05) >= 4.5, `${a.id}: lettering too pale`); assert.ok(a.name.length <= 14 && a.line.length <= 32, a.id + ": too long for its square"); assert.equal(appFor(a.to), a); }
assert.equal(new Set(APPS.map(a => a.id)).size, APPS.length); assert.equal(appFor("/kids/leeds")?.id, "kids"); assert.equal(appFor("/january")?.id, "money"); assert.equal(appFor("/privacy"), null); assert.equal(appFor("/"), null);
assert.equal(appFor("/sales")?.id, "online"); assert.ok(!APPS.some(a => /^(sales?|codes?|online)$/i.test(a.name)), "sales and codes live inside Shop offers"); console.log("apps: all ok");
