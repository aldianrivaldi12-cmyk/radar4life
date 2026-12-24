// Run: npx esbuild scripts/test-mcp.ts --bundle --platform=node --format=esm --external:node:* --resolve-extensions=.ts,.tsx,.js --outfile=node_modules/.t.mjs --log-level=error && node --no-warnings node_modules/.t.mjs
import assert from "node:assert/strict";
import { TOOLS, handleMcp, reallyFree } from "../worker/mcp.ts";
const NOW = 1798149600, D = 86400; // 24 Dec 2026
const it = (o: object) => ({ id: 1, type: "sale", category: "home", title: "20% off candles", placeName: "Shop", postcode: "-", valueLabel: "20% off", startAt: NOW - D, endAt: NOW + 9 * D, officialEndAt: null, source: "curated", sourceUrl: "https://shop.example/offers", checkedAt: NOW - D, online: true, distanceMiles: null, hours: null, ...o });
const online = [it({}), it({ id: 2, title: "30% off lamps", checkedAt: NOW - 12 * D }), it({ id: 3, title: "50% off for students" })];
const local = [it({ id: 4, type: "free", online: false, title: "Town Museum: free entry", placeName: "Town Museum", distanceMiles: 1 }), it({ id: 5, type: "free", online: false, title: "Free kids main when an adult spends £15", distanceMiles: .2 }), it({ id: 6, type: "free", online: false, title: "Festive break for group sessions", distanceMiles: .1 })];
const asked: string[] = [];
const ask = async (p: string) => { asked.push(p); return p.startsWith("/api/place") ? { place: p.includes("Leeds") ? { name: "Leeds", lat: 53.8, lng: -1.55 } : null } : p.includes("online=1") ? { items: online } : p.startsWith("/api/kids-near") ? { near: {} } : { items: local }; };
const send = (body: unknown, method = "POST") => handleMcp(new Request("https://radar4life.com/mcp", { method, body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined }), ask, NOW);
const call = async (name: string, args = {}) => ((await (await send({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } })).json()) as any).result;
let n = 0; const t = async (what: string, f: () => Promise<void> | void) => { await f(); n++; console.log("ok", what); };
await t("every tool only reads and says so", () => TOOLS.forEach(x => assert.ok(x.annotations.readOnlyHint && !x.annotations.destructiveHint && x.annotations.title)));
await t("old checks and student offers stay out", async () => assert.deepEqual((await call("find_uk_offers")).structuredContent.offers.map((o: any) => o.offer), ["20% off candles"]));
await t("a search needs every word, and small words do not count", async () => { const f = async (query: string) => (await call("find_uk_offers", { query })).structuredContent.count; assert.deepEqual([await f("candle deals"), await f("the best candles"), await f("garden candles"), await f("sofa")], [1, 1, 0, 0]); });
await t("no end date is never invented", async () => assert.equal((await call("find_uk_offers")).structuredContent.offers[0].ends, null));
await t("free means nothing to buy, and no notices", async () => assert.deepEqual((await call("free_near", { place: "Leeds" })).structuredContent.places.map((x: any) => x.where), ["Town Museum"]));
await t("a national offer at a branch is not free entry", () => assert.ok(!reallyFree({ type: "free", title: "Free cake", online: false, branch: true })));
await t("unknown place is an error, not a guess", async () => assert.equal((await call("free_near", { place: "zzqq" })).isError, true));
await t("numbers out of range are held in", async () => { await call("free_near", { place: "Leeds", miles: 9999 }); assert.ok(asked.at(-1)!.includes("radius=25")); });
await t("broken, huge and wrong requests", async () => { assert.equal((await send("{")).status, 400); assert.equal((await send("x".repeat(20001))).status, 413); assert.equal((await send(null, "GET")).status, 405); assert.equal((await send({ jsonrpc: "2.0", method: "notifications/initialized" })).status, 202); });
await t("too many at once: a clear no, and only answered questions are counted", async () => { let asks = 0, n = 0; const gate = { full: async () => ++asks > 1, count: async () => { n++; } }, go = (method: string) => handleMcp(new Request("https://radar4life.com/mcp", { method: "POST", body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: { name: "find_uk_offers" } }) }), ask, NOW, gate); assert.equal((await go("tools/list")).status, 200); assert.equal((await go("tools/call")).status, 200); const no = await go("tools/call"); assert.deepEqual([no.status, no.headers.get("retry-after"), n], [429, "60", 1]); });
await t("only public addresses are ever read", () => assert.ok(asked.every(p => /^\/api\/(items|place|kids-near)\?/.test(p))));
console.log(n + " passed");
