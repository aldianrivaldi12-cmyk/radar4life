// Run: npx esbuild scripts/test-machines.ts --bundle --platform=node --format=esm --external:cloudflare:* --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tma.mjs && node /tmp/tma.mjs [online.json]
// Sniffer, speaker and the cutting of map boxes, against a real SQLite and a pretend Telegram.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { quietPage, sniff } from "../worker/sniff.ts";
import { AIR_SCHEMA, air, dayFive, dayPosts, telegramFind, telegramReady, telegramState, telegramUse } from "../worker/speaker.ts";
import { PEOPLE, THINGS, cardSvg, starOf as onCard, type Card } from "../worker/card.ts";
import { BOXES, boxOf, openBoxes } from "../worker/ukgrid.ts";
import { bare, figure, five, forTheDay, landed, special, maySend, morning, single, starOf } from "../src/air";
import { ALL_DAY_POSTS } from "../src/dayPosts";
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
// Card Factory, 23 December 2026: one offer stood in the list twice, with broken quotation marks.
assert.deepEqual(sniff("<p>2 for £17 on selected personalised mugs</p><p>Only applies to products marked with &ldquo;Personalised Mugs: 2 for £17&rdquo;</p><p>Personalised mugs, 2 for £17 this week</p><p>&ldquo;Big&rdquo; balloons 20% off</p>", [], 9).map(g => g.line), ["2 for £17 on selected personalised mugs", "\"Big\" balloons 20% off"]);

// The first morning, 23 December 2026: twelve finds came through and six were not offers for everybody.
assert.deepEqual(sniff(["Get £5 off your first three deliveries with Student Beans.", "BSK LIVERPOOL MATCHDAY 20% OFF", "20% off your entire bill when you show your football ticket.", "⚡️ FLASH SALE ⚡️ 20% OFF CHRISTMAS eGIFTS OVER £50. SHOP NOW. ENDS 23.12.26.", "You'll receive 25% off food every day. There is no discount on drinks.", "Get 25% off your first coffee delivery.", "2 for £3 on small cooked breakfast"].map(x => `<p>${x}</p>`).join(""), [], 9).map(g => g.line), ["25% off your first coffee delivery", "2 for £3 on small cooked breakfast"]);
assert.ok(quietPage("https://www.tate.org.uk/tate-collective") && quietPage("https://www.english-heritage.org.uk/join"));
assert.ok(quietPage("https://turtlebay.co.uk/bay-club-terms") && quietPage("https://www.zizzi.co.uk/offers/partners/kids-pass") && !quietPage("https://www.ikea.com/gb/en/food/"));

// ---- speaker
// "50% off your first box": the condition once fell out of the post and "50% off" stood there alone (23 December 2026).
for (const [title, keep] of [["50% off your first box", true], ["10% off first order", true], ["Winter sale: up to 50% off", false]] as const) assert.equal(!bare({ title } as Item), keep, title);
let clock = Date.parse("2026-12-23T06:30:00Z") / 1000; const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a: []) { super(...(a.length ? a : [clock * 1000] as never)); } static now() { return clock * 1000; } } as never;
const db = new DatabaseSync(":memory:"); db.exec("CREATE TABLE office_state (k TEXT PRIMARY KEY, v TEXT)"); db.exec("CREATE TABLE items (id INTEGER PRIMARY KEY, title TEXT, place_name TEXT, value_label TEXT, category TEXT, type TEXT, source TEXT, online INT, hidden INT, start_at INT, end_at INT, official_end_at INT, checked_at INT, created_at INT)"); for (const s of AIR_SCHEMA) db.exec(s);
const st = (sql: string, a: unknown[] = []) => ({ bind: (...b: unknown[]) => st(sql, b), all: async () => ({ results: db.prepare(sql).all(...(a as never[])) }), first: async () => db.prepare(sql).get(...(a as never[])) ?? null, run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(a as never[])).changes) } }) });
const env: Record<string, unknown> = { DB: { prepare: (s: string) => st(s), batch: async (l: { run: () => Promise<unknown> }[]) => { for (const x of l) await x.run(); } } };
const dto = (r: Record<string, unknown>) => ({ id: r.id, title: r.title, placeName: r.place_name, valueLabel: r.value_label, category: r.category, type: r.type, source: r.source, online: !!r.online, startAt: r.start_at, endAt: r.end_at, officialEndAt: r.official_end_at, checkedAt: r.checked_at, addedAt: r.created_at }) as unknown as Item;
const add = (id: number, shop: string, title: string, label: string, cat = "shopping", added = clock - 9 * 86400) => db.prepare("INSERT INTO items VALUES (?,?,?,?,?,?,?,1,0,?,?,NULL,?,?)").run(id, title, shop, label, cat, "deals", "curated", clock - 86400, clock + 40 * 86400, clock - 3600, added);
["Lamps", "Boots", "Books", "Bikes", "Beds", "Bags"].forEach((n, k) => add(k + 1, `Shop ${n}`, `${40 + k}% off ${n.toLowerCase()}`, `${40 + k}% off`)); add(8, "Candle Co", "30% off candles (code GLOW30)", "30% off"); add(9, "Uni", "50% off for students", "50% off");
const updates: unknown[] = []; const sent: string[] = []; let fail = false; const photos: number[] = [], edits: string[] = [];
globalThis.fetch = (async (u: string, o: RequestInit) => { assert.match(u, /^https:\/\/api\.telegram\.org\/bot/); if (u.endsWith("/getMe")) return new Response(JSON.stringify({ result: { username: "r4l_bot" } })); if (u.endsWith("/getUpdates")) return new Response(JSON.stringify({ result: updates })); if (fail) return new Response(JSON.stringify({ description: "chat not found" }), { status: 400 }); if (u.endsWith("/editMessageMedia")) { const f = o.body as FormData; edits.push(`${f.get("message_id")} ${JSON.parse(String(f.get("media"))).caption}`); assert.ok(f.get("pic") instanceof Blob); return new Response("{}"); }
  if (o.body instanceof FormData) { assert.ok(u.endsWith("/sendPhoto") && o.body.get("photo") instanceof Blob); photos.push(sent.length); sent.push(String(o.body.get("caption"))); } else sent.push(JSON.parse(String(o.body)).text); return new Response(JSON.stringify({ result: { message_id: 100 + sent.length } })); }) as never;
const rung: string[] = []; let brush: "ok" | "broken" = "ok"; const painted: string[] = []; const go = () => air(env as never, dto as never, async (a, b) => { rung.push(`${a}: ${b}`); }, async c => { if (brush === "broken") throw new Error("no paint"); painted.push(c.kind); return new Uint8Array([137, 80, 78, 71]); });
await go(); assert.equal((await dayFive(env as never, dto as never)).made, false, "nothing before seven");
clock += 3600; await go(); let d = await dayFive(env as never, dto as never); assert.equal(d.items.length, 5); assert.ok(d.items.some(i => i.id === 8), "one with a code"); assert.ok(!d.items.some(i => i.id === 9)); assert.equal(sent.length, 0);
env.TELEGRAM_TOKEN = "SECRETKEY"; env.TELEGRAM_CHAT = "@x"; await go(); assert.equal(sent.length, 0, "not before eight");
clock += 3600; fail = true; await assert.rejects(go(), (e: Error) => /chat not found/.test(e.message) && !e.message.includes("SECRETKEY")); fail = false;
await go(); assert.equal(sent.length, 1, "tried again after a failure"); assert.match(sent[0], /^<b>[^<]+<\/b> 🎯/); assert.equal(new Set(signs(d.items, "2026-12-23")).size, 5, "five different signs"); assert.match(sent[0], /<code>GLOW30<\/code>/); await go(); assert.equal(sent.length, 1, "nobody hears the same twice");
add(20, "Sofa & Co", "60% off <sofas>", "60% off", "home", clock); add(21, "Tiny", "10% off pens", "10% off", "shopping", clock); clock += 1800; await go(); assert.equal(sent.length, 2); assert.match(sent[1], /^<b>[^<]+<\/b> 🛋️[\s\S]*Sofa &amp; Co: 60% off[\s\S]*&lt;sofas&gt;[\s\S]*item-20\?s=social-telegram/); assert.deepEqual(rung, ["Posting baru siap: Sofa & Co 60% off"], "the phone rings once for WhatsApp"); await go(); assert.equal(sent.length, 2);
for (let k = 0; k < 20; k++) add(30 + k, `New ${k}`, `5${k % 10}% off thing${k}s`, `5${k % 10}% off`, "home", clock); await go(); assert.match(sent[2], /Just landed: 3 new finds/); for (let k = 0; k < 9; k++) await go(); assert.equal(sent.length, 6, "five posts about new finds a day at most");
const wa = await dayPosts(env as never, dto as never); assert.equal(wa.length, 5); assert.equal(wa.filter(p => p.items.length === 3).length, 4); assert.ok(wa.every(p => p.tgAt && !p.waAt));
clock = Date.parse("2026-12-23T21:30:00Z") / 1000; await go(); assert.equal(sent.length, 6, "quiet in the evening");
const before = new Set(d.items.map(i => i.id)); clock = Date.parse("2026-12-24T07:30:00Z") / 1000; await go(); d = await dayFive(env as never, dto as never); assert.ok(d.items.filter(i => before.has(i.id)).length <= 1, "other offers the next day");
// The channel is found by itself, but only the owner says which one is ours.
{ delete env.TELEGRAM_CHAT; assert.equal(await telegramReady(env as never), false); const ch = (id: number, title: string, status: string) => ({ my_chat_member: { chat: { id, type: "channel", title }, new_chat_member: { status } } });
  updates.push(ch(-1, "Radar4Life", "administrator"), ch(-2, "Stranger", "administrator"), ch(-3, "Left again", "administrator"), ch(-3, "Left again", "left"), { my_chat_member: { chat: { id: 5, type: "private" }, new_chat_member: { status: "member" } } });
  const f = await telegramFind(env as never); assert.equal(f.bot, "r4l_bot"); assert.deepEqual(f.found.map(c => c.name), ["Radar4Life", "Stranger"]); assert.equal(await telegramReady(env as never), false, "found is not yet ours");
  assert.equal(await telegramUse(env as never, "-9"), false); assert.ok(await telegramUse(env as never, "-1")); assert.ok(await telegramReady(env as never)); assert.deepEqual((await telegramState(env as never)).channel?.name, "Radar4Life"); }
// Christmas Eve has its own post at noon, once, and it works without Telegram too.
db.exec("DELETE FROM items WHERE id>=30"); rung.length = 0; delete env.TELEGRAM_TOKEN; const n0 = sent.length; clock = Date.parse("2026-12-24T11:30:00Z") / 1000; await go(); assert.equal((await dayPosts(env as never, dto as never)).filter(p => p.kind === "day").length, 0); clock += 1800; await go(); await go();
const eve = (await dayPosts(env as never, dto as never)).filter(p => p.kind === "day"); assert.equal(eve.length, 1); assert.equal(eve[0].key, "christmas-1:2026"); assert.equal(rung.filter(r => /hari spesial/.test(r)).length, 1); assert.equal(sent.length, n0); env.TELEGRAM_TOKEN = "SECRETKEY"; await go(); await go(); assert.ok(sent.slice(n0).some(x => /Christmas Eve\. Still missing something/.test(x)));
const xmas = { ...dto({ id: 1, title: "Christmas veg 1p: carrots", place_name: "Shop", value_label: "Veg 1p each", category: "shopping", type: "deals", source: "curated", online: 1, start_at: 1, end_at: 2e9, checked_at: Date.parse("2026-12-24T08:00:00Z") / 1000 }) }, at = (d: string) => Date.parse(d) / 1000;
assert.ok(maySend(xmas, at("2026-12-24T09:00:00Z"))); assert.ok(!maySend(xmas, at("2026-12-26T09:00:00Z")), "no Christmas veg after Christmas"); const tue = { ...xmas, title: "Pizza 2 for 1 on Tuesdays", valueLabel: "2 for 1" }; assert.ok(!maySend(tue, at("2026-12-24T09:00:00Z")), "a Tuesday offer on a Thursday stays home"); assert.ok(!maySend(tue, at("2026-12-29T09:00:00Z")), "not seen on the shop's page for five days: stays home"); assert.ok(maySend({ ...tue, checkedAt: at("2026-12-28T09:00:00Z") }, at("2026-12-29T09:00:00Z")));
// Every post carries its picture; one that could not be drawn goes out as text and gets it at the next run, once (owner, 23 December 2026: "there is not one photo").
assert.equal(photos.length, sent.length, "a picture with every post"); assert.ok(painted.includes("five") && painted.includes("new") && painted.includes("star") && painted.includes("day")); assert.equal(edits.length, 0);
brush = "broken"; const n1 = sent.length; clock = Date.parse("2026-12-26T09:00:00Z") / 1000; for (const k of [1, 2, 3, 4, 5, 6]) db.prepare("UPDATE items SET checked_at=? WHERE id=?").run(clock - 60, k); await go(); assert.equal(sent.length, n1 + 1, "the post goes out all the same"); assert.equal(photos.length, sent.length - 1);
brush = "ok"; await go(); assert.equal(edits.length, 1); assert.ok(edits[0].startsWith(`${100 + sent.length} <b>`) && edits[0].endsWith(sent.at(-1)!.slice(-60))); await go(); assert.equal(edits.length, 1, "only once");
console.log("sniffer and speaker: all ok");
{ // The pictures: people and other things take turns, one offer alone never stands beside something that could be the product.
  const it = (title: string, placeName: string) => ({ id: 1, title, placeName, valueLabel: "", category: "" }) as unknown as Item, c = (kind: Card["kind"], seed: number, items: Item[] = []): Card => ({ kind, seed, items, day: "2026-12-23", now: 0 });
  for (const kind of ["five", "new", "star", "day"] as const) for (let n = 0; n < 60; n++) assert.equal(onCard(c(kind, n)) in PEOPLE, n % 2 === 0);
  for (let n = 1; n < 60; n += 2) assert.match(onCard(c("star", n, [it("Monday cinema tickets from £4.50", "ODEON")])), /^corgi/);
  assert.equal(onCard(c("new", 3, [it("Monday cinema tickets from £4.50", "ODEON"), it("1p veg", "Aldi")])), "popcorn"); assert.equal(onCard(c("new", 3, [it("20% off railcards", "Trainline")])), "case"); assert.ok(!THINGS[onCard(c("new", 3, [it("Travel suitcase, half price", "Argos")]))].theme);
  { const i = { ...it("16-25 Railcard: a third off rail fares for £35 a year", "Railcard"), type: "deals", category: "travel", valueLabel: "1/3 off, £35/year", website: "", sourceUrl: "https://www.railcard.co.uk/" } as unknown as Item, art = { person: { rgb: "", mask: "" }, logos: new Map() }; for (const kind of ["new", "star"] as const) { const s = cardSvg(c(kind, 2, [i]), art); assert.match(s, />1\/3/); assert.doesNotMatch(s, /[½⅓⅔¼¾]/); } }
  for (const k of [...Object.keys(PEOPLE), ...Object.keys(THINGS)]) for (const f of [`${k}.jpg`, `${k}-m.png`]) assert.ok(readFileSync(`public/people/${f}`).length > 5000, f);
}
if (process.argv[2]) { globalThis.Date = RealDate; const l = JSON.parse(readFileSync(process.argv[2], "utf8")).items as Item[], t = Date.now() / 1000, used = new Set<number>(); for (const day of ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26"]) { const f = five(l, day, t, used); console.log("\n" + day); for (const i of f) { used.add(i.id); console.log("  ", i.placeName, "|", figure(i), "|", i.title); } } for (const p of ALL_DAY_POSTS.slice(0, 4)) { const at = Date.parse(p.day + "T12:00:00Z") / 1000, seen = l.map(i => ({ ...i, checkedAt: at - 3600 })); console.log("\n== " + p.day + "\n" + special(p, forTheDay(seen, p, at), p.day, "wa", at)); } console.log("\n== sweep\n" + landed(five(l, "2026-12-24", t).slice(0, 3), "2026-12-24", "wa", t)); const show = five(l, "2026-12-23", t); console.log("\n" + morning(show, "2026-12-23", "wa", t)); for (const x of show) console.log("\n--\n" + single(x, "2026-12-23", "wa", t)); console.log("\nstar:", starOf(show)?.title); }
