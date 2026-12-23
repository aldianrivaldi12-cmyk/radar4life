// Run: npx esbuild scripts/test-machines.ts --bundle --platform=node --format=esm --external:cloudflare:* --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tma.mjs && node /tmp/tma.mjs [online.json]
// Sniffer, speaker and the cutting of map boxes, against a real SQLite and a pretend Telegram.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { sniff } from "../worker/sniff.ts";
import { AIR_SCHEMA, air, dayFive } from "../worker/speaker.ts";
import { BOXES, boxOf, openBoxes } from "../worker/ukgrid.ts";
import { figure, five, maySend, morning, single, starOf } from "../src/air";
import { signs } from "../src/hooks";
import type { Item } from "../src/lib";

// ---- map boxes: a box that is too slow is cut in four, and the four are exactly the old one
{ assert.equal(openBoxes(new Set()).length, BOXES.length); assert.deepEqual(openBoxes(new Set(["0", "1", "!2", "2.0", "!2.1"])).slice(0, 7), ["2.1.0", "2.1.1", "2.1.2", "2.1.3", "2.2", "2.3", "3"]);
  const size = (b: number[]) => (b[2] - b[0]) * (b[3] - b[1]); assert.ok(Math.abs([0, 1, 2, 3].reduce((s, k) => s + size(boxOf("2." + k)), 0) - size(boxOf("2"))) < 1e-9); }

// ---- sniffer
const page = `<nav><a>Up to 50% off sofas</a></nav><main><h2>Up to 40% off selected lamps</h2><p>3 for 2 on all toys</p><p>Sale up to 50% off</p><p>0% APR and 20% off with credit</p><h3>Save £25 on coffee machines</h3><p>Half price winter coats</p><li>Up to 40% off selected lamps</li><p>20% off wine</p></main>`;
const got = sniff(page, [{ title: "3 for 2 toys", label: "3 for 2" }], 9);
assert.deepEqual(got.map(g => g.line), ["Up to 40% off selected lamps", "Save £25 on coffee machines", "Half price winter coats"]);
assert.equal(got[0].figure, "Up to 40% off"); assert.equal(sniff(page, [], 2).length, 2);

// ---- speaker
let clock = Date.parse("2026-12-23T06:30:00Z") / 1000; const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a: []) { super(...(a.length ? a : [clock * 1000] as never)); } static now() { return clock * 1000; } } as never;
const db = new DatabaseSync(":memory:"); db.exec("CREATE TABLE items (id INTEGER PRIMARY KEY, title TEXT, place_name TEXT, value_label TEXT, category TEXT, type TEXT, source TEXT, online INT, hidden INT, start_at INT, end_at INT, official_end_at INT, checked_at INT, created_at INT)"); for (const s of AIR_SCHEMA) db.exec(s);
const st = (sql: string, a: unknown[] = []) => ({ bind: (...b: unknown[]) => st(sql, b), all: async () => ({ results: db.prepare(sql).all(...(a as never[])) }), first: async () => db.prepare(sql).get(...(a as never[])) ?? null, run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(a as never[])).changes) } }) });
const env: Record<string, unknown> = { DB: { prepare: (s: string) => st(s), batch: async (l: { run: () => Promise<unknown> }[]) => { for (const x of l) await x.run(); } } };
const dto = (r: Record<string, unknown>) => ({ id: r.id, title: r.title, placeName: r.place_name, valueLabel: r.value_label, category: r.category, type: r.type, source: r.source, online: !!r.online, startAt: r.start_at, endAt: r.end_at, officialEndAt: r.official_end_at, checkedAt: r.checked_at, addedAt: r.created_at }) as unknown as Item;
const add = (id: number, shop: string, title: string, label: string, cat = "shopping", added = clock - 9 * 86400) => db.prepare("INSERT INTO items VALUES (?,?,?,?,?,?,?,1,0,?,?,NULL,?,?)").run(id, title, shop, label, cat, "deals", "curated", clock - 86400, clock + 40 * 86400, clock - 3600, added);
["Lamps", "Boots", "Books", "Bikes", "Beds", "Bags"].forEach((n, k) => add(k + 1, `Shop ${n}`, `${40 + k}% off ${n.toLowerCase()}`, `${40 + k}% off`)); add(8, "Candle Co", "30% off candles (code GLOW30)", "30% off"); add(9, "Uni", "50% off for students", "50% off");
const sent: string[] = []; let fail = false;
globalThis.fetch = (async (u: string, o: RequestInit) => { assert.match(u, /^https:\/\/api\.telegram\.org\/bot/); if (fail) return new Response(JSON.stringify({ description: "chat not found" }), { status: 400 }); sent.push(JSON.parse(String(o.body)).text); return new Response("{}"); }) as never;
const go = () => air(env as never, dto as never);
await go(); assert.equal((await dayFive(env as never, dto as never)).made, false, "nothing before seven");
clock += 3600; await go(); let d = await dayFive(env as never, dto as never); assert.equal(d.items.length, 5); assert.ok(d.items.some(i => i.id === 8), "one with a code"); assert.ok(!d.items.some(i => i.id === 9)); assert.equal(sent.length, 0);
env.TELEGRAM_TOKEN = "SECRETKEY"; env.TELEGRAM_CHAT = "@x"; await go(); assert.equal(sent.length, 0, "not before eight");
clock += 3600; fail = true; await assert.rejects(go(), (e: Error) => /chat not found/.test(e.message) && !e.message.includes("SECRETKEY")); fail = false;
await go(); assert.equal(sent.length, 1, "tried again after a failure"); assert.match(sent[0], /^<b>[^<]+<\/b> 🎯/); assert.equal(new Set(signs(d.items, "2026-12-23")).size, 5, "five different signs"); assert.match(sent[0], /<code>GLOW30<\/code>/); await go(); assert.equal(sent.length, 1, "nobody hears the same twice");
add(20, "Sofa & Co", "60% off <sofas>", "60% off", "home", clock); add(21, "Tiny", "10% off pens", "10% off", "shopping", clock); clock += 1800; await go(); assert.equal(sent.length, 2); assert.match(sent[1], /^<b>[^<]+<\/b> 🛋️[\s\S]*Sofa &amp; Co: 60% off[\s\S]*&lt;sofas&gt;[\s\S]*item-20\?s=social-telegram/); await go(); assert.equal(sent.length, 2);
for (let k = 0; k < 9; k++) add(30 + k, `New ${k}`, `5${k}% off thing${k}s`, `5${k}% off`, "home", clock); for (let k = 0; k < 9; k++) await go(); assert.equal(sent.length, 6, "five new ones a day at most");
clock = Date.parse("2026-12-23T21:30:00Z") / 1000; await go(); assert.equal(sent.length, 6, "quiet in the evening");
const before = new Set(d.items.map(i => i.id)); clock = Date.parse("2026-12-24T07:30:00Z") / 1000; await go(); d = await dayFive(env as never, dto as never); assert.ok(d.items.filter(i => before.has(i.id)).length <= 1, "other offers the next day");
const xmas = { ...dto({ id: 1, title: "Christmas veg 1p: carrots", place_name: "Shop", value_label: "Veg 1p each", category: "shopping", type: "deals", source: "curated", online: 1, start_at: 1, end_at: 2e9, checked_at: Date.parse("2026-12-24T08:00:00Z") / 1000 }) }, at = (d: string) => Date.parse(d) / 1000;
assert.ok(maySend(xmas, at("2026-12-24T09:00:00Z"))); assert.ok(!maySend(xmas, at("2026-12-26T09:00:00Z")), "no Christmas veg after Christmas"); const tue = { ...xmas, title: "Pizza 2 for 1 on Tuesdays", valueLabel: "2 for 1" }; assert.ok(!maySend(tue, at("2026-12-24T09:00:00Z")), "a Tuesday offer on a Thursday stays home"); assert.ok(!maySend(tue, at("2026-12-29T09:00:00Z")), "not seen on the shop's page for five days: stays home"); assert.ok(maySend({ ...tue, checkedAt: at("2026-12-28T09:00:00Z") }, at("2026-12-29T09:00:00Z")));
console.log("sniffer and speaker: all ok");
if (process.argv[2]) { globalThis.Date = RealDate; const l = JSON.parse(readFileSync(process.argv[2], "utf8")).items as Item[], t = Date.now() / 1000, used = new Set<number>(); for (const day of ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"]) { const f = five(l, day, t, used); console.log("\n" + day); for (const i of f) { used.add(i.id); console.log("  ", i.placeName, "|", figure(i), "|", i.title); } } const show = five(l, "2026-12-23", t); console.log("\n" + morning(show, "2026-12-23", "wa", t)); for (const x of show) console.log("\n--\n" + single(x, "2026-12-23", "wa", t)); console.log("\nstar:", starOf(show)?.title); }
