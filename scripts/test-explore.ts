// Run: npx esbuild scripts/test-explore.ts --bundle --platform=node --format=esm --external:node:* --external:cloudflare:* --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tex.mjs && node /tmp/tex.mjs
// The explorer against a real SQLite and pretend shops: manners first, then what it finds and what keeps a place on the desk.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { CHECK_SCHEMA, checkOffers } from "../worker/checker.ts";
import { SHOPS, explore, isShop, offerLink, saleLine, ROOM } from "../worker/explore.ts";
import { quietPage, sniff, strength, worthy } from "../worker/sniff.ts";

// ---- the words
const sale = (s: string) => saleLine(`<p>${s}</p>`)?.line ?? null;
assert.deepEqual(saleLine("<header><a>WINTER SALE | UP TO 50% OFF</a></header>"), { line: "Winter sale: up to 50% off", figure: "Up to 50% off" });
assert.equal(sale("Our Boxing Day Sale is here: up to 60% off"), "Our Boxing Day Sale is here: up to 60% off");
for (const s of ["Black Friday Sale up to 50% off", "Students get 20% off sale", "Sale ends Sunday: up to 50% off", "Up to 50% off", "Sale up to 5% off", "Extra 20% off sale with code JAN20", "Sign up to our newsletter for 20% off sale"]) assert.equal(sale(s), null, s);
assert.equal(offerLink(`<a href="/blog/sale-tips">x</a><a href="/collections/sale">Sale</a><a href="/offers">Offers</a><a href="https://other.com/winter-sale">y</a><a href="/student-offers">s</a>`, "https://www.a.co.uk/"), "https://www.a.co.uk/offers");
assert.equal(offerLink(`<a href="/collections/sale?sort=1">Sale</a><a href="/collections/winter-sale">W</a>`, "https://a.co.uk/"), "https://a.co.uk/collections/winter-sale"); assert.equal(offerLink(`<a href="/products/sale-tee">x</a><a href="/wholesale">w</a>`, "https://a.co.uk/"), null);
assert.ok(isShop("<title>Dreams | Beds</title>", "Dreams")); assert.ok(!isShop("<title>Domain for sale</title>", "Dreams")); assert.ok(isShop("<title>Cox & Cox: furniture</title>", "Cox & Cox"));
assert.ok(quietPage("https://www.railcard.co.uk/16-25/")); for (const s of ["If you’re aged 16 or 17, you can get 50% off train tickets with the", "Save £966 with iPhone 18 Pro", "Gousto: Get 55% off and free delivery on your first box"]) assert.ok(!worthy(s), s); assert.ok(worthy("2 for £17 on selected personalised mugs"));
assert.ok(strength({ line: "Winter sale: up to 60% off", figure: "Up to 60% off" }) > strength({ line: "10% off in all our shops", figure: "10% off" }));
// Seen live on 24 December: a shop's filter buttons, and one sale found twice.
assert.equal(sniff("<p>Refine by Discount: 50% Off</p>", [], 2).length, 0);
{ const s = saleLine("<p>Winter Sale is Here | Up to 60% Off Selected Items</p>")!; assert.equal(sniff("<p>Winter Sale is Here | Up to 60% Off Selected Items</p>", [{ title: s.line, label: s.figure }], 2).length, 0); }
// ---- the list
assert.equal(new Set(SHOPS.map(s => s[1])).size, SHOPS.length, "no address twice"); assert.equal(new Set(SHOPS.map(s => s[0].toLowerCase())).size, SHOPS.length, "no shop twice"); for (const [n, h, c] of SHOPS) assert.ok(n && /^[a-z0-9.-]+\.[a-z]{2,}$/.test(h) && c, h);

// ---- the round
const db = new DatabaseSync(":memory:"); db.exec("CREATE TABLE office_state (k TEXT PRIMARY KEY, v TEXT NOT NULL); CREATE TABLE items (id INTEGER PRIMARY KEY, title TEXT, value_label TEXT, source TEXT, source_url TEXT, place_name TEXT, category TEXT, online INT DEFAULT 1, hidden INT DEFAULT 0, end_at INT, checked_at INT, official_end_at INT)"); for (const s of CHECK_SCHEMA) db.exec(s);
const st = (sql: string, a: unknown[] = []): Record<string, unknown> => ({ bind: (...b: unknown[]) => st(sql, b), all: async () => ({ results: db.prepare(sql).all(...(a as never[])) }), first: async () => db.prepare(sql).get(...(a as never[])) ?? null, run: async () => db.prepare(sql).run(...(a as never[])) });
const env = { DB: { prepare: (s: string) => st(s), batch: async (l: { run: () => Promise<unknown> }[]) => { for (const x of l) await x.run(); } } } as never;
let clock = Date.parse("2026-12-24T14:15:00Z") / 1000; const Real = Date; globalThis.Date = class extends Real { constructor(...a: []) { super(...(a.length ? a : [clock * 1000] as never)); } static now() { return clock * 1000; } } as never;
const opened: string[] = [], name = (h: string) => SHOPS.find(s => s[1] === h)![0], kind = (h: string) => SHOPS.findIndex(s => s[1] === h) % 5;
globalThis.fetch = (async (u: string, o: RequestInit) => {
  assert.match(String((o.headers as Record<string, string>)["user-agent"]), /Radar4LifeBot/); const x = new URL(u), k = kind(x.host); opened.push(u); let body = "", status = 200;
  if (x.pathname === "/robots.txt") body = k === 1 ? "User-agent: *\nDisallow: /" : k === 4 ? "User-agent: *\nDisallow: /offers" : "";
  else if (k === 2) status = 403; else if (x.pathname === "/") body = `<title>${k === 3 ? "Parked" : name(x.host)}</title><p>Winter Sale up to ${30 + (SHOPS.findIndex(s => s[1] === x.host) % 40)}% off</p><a href="/offers">Offers</a>`;
  else body = `<title>o</title><p>Half price garden lanterns ${x.host.slice(4, 9)}</p>`;
  const r = new Response(body, { status, headers: { "content-type": x.pathname === "/robots.txt" ? "text/plain" : "text/html" } }); Object.defineProperty(r, "url", { value: u }); return r;
}) as never;
const seen = () => JSON.parse((db.prepare("SELECT v FROM office_state WHERE k='explore'").get() as { v: string }).v).seen as Record<string, { n: number; note: string }>, desk = () => db.prepare("SELECT * FROM finds WHERE status='new'").all() as { shop: string; line: string; figure: string }[];
db.prepare("INSERT INTO finds (shop,url,line,figure,category,at) VALUES ('Railcard','https://www.railcard.co.uk/x','Get a Bonus 5% Off with Ambassador Cruise Line','5% Off','travel',?)").run(clock);
await explore(env); assert.ok(opened.filter(u => !u.endsWith("robots.txt")).length <= 12); let rounds = 1; while (rounds < 60 && Object.keys(seen()).length < SHOPS.length) { clock += 1800 / 60; await explore(env); rounds++; }
const all = seen(); assert.equal(Object.keys(all).length, SHOPS.length, "every shop had its turn");
for (const [h, x] of Object.entries(all)) { const k = kind(h), mine = opened.filter(u => new URL(u).host === h && !u.endsWith("robots.txt")); if (k === 1) { assert.equal(x.note, "closed to robots"); assert.equal(mine.length, 0, "a closed door is never opened"); } if (k === 2) assert.equal(x.note, "answer 403"); if (k === 3) assert.equal(x.note, "not the shop's page"); if (k === 4) assert.ok(!mine.some(u => u.endsWith("/offers")), "a closed page is left alone"); if (k === 0) { assert.equal(mine.length, 2); assert.equal(x.n, 2); } }
assert.equal(desk().length, ROOM, "the desk has a limit"); assert.ok(!desk().some(f => f.shop === "Railcard"), "the weakest made room"); assert.ok(Math.min(...desk().map(f => strength(f))) >= 40, "the strongest stayed");
const n = opened.length; await explore(env); assert.equal(opened.length, n, "nobody is visited twice in a day");
clock += 23 * 3600; opened.length = 0; for (let k = 0; k < rounds; k++) await explore(env); assert.ok(!opened.some(u => [1, 2, 3].includes(kind(new URL(u).host))), "who said no is left alone for two weeks"); assert.ok(opened.some(u => kind(new URL(u).host) === 0), "in the sale weeks once a day");
// The desk is cleaned by today's rules, and it never blocks the sniffer again.
db.exec("DELETE FROM finds"); db.prepare("INSERT INTO finds (shop,url,line,figure,category,at) VALUES ('Tate','https://www.tate.org.uk/tate-collective','10% off in all our shops','10% off','tickets',?)").run(clock); await checkOffers(env, 1, true); assert.equal(desk().length, 0);
const rep = JSON.parse((db.prepare("SELECT v FROM office_state WHERE k='dept:explorer'").get() as { v: string }).v); assert.match(rep.line, new RegExp(`^${SHOPS.length} dari ${SHOPS.length} toko`)); console.log(rep.line, rep.facts.map((f: string[]) => f.join(" ")).join(", ")); console.log("explorer: all ok");
