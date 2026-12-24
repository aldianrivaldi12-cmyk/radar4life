// Run: npx esbuild scripts/test-checker.ts --bundle --platform=node --format=esm --external:node:* --external:cloudflare:* --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tck.mjs && node /tmp/tck.mjs
// The whole machine against a real SQLite and pretend shops: what it opens, what it leaves alone, and what happens after two looks.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { CHECK_SCHEMA, answerFind, checkOffers } from "../worker/checker.ts";
const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE items (id INTEGER PRIMARY KEY, title TEXT, value_label TEXT, source TEXT, place_name TEXT, category TEXT DEFAULT 'home', online INT DEFAULT 1, type TEXT, postcode TEXT, lat REAL, lng REAL, start_at INT, official_end_at INT, recheck_at INT, saving_pence INT, sponsored INT, created_at INT, source_url TEXT, hidden INT DEFAULT 0, end_at INT, checked_at INT)"); for (const s of CHECK_SCHEMA) db.exec(s);
const st = (sql: string, a: unknown[] = []) => ({ sql, a, bind: (...b: unknown[]) => st(sql, b), all: async () => ({ results: db.prepare(sql).all(...(a as never[])) }), first: async () => db.prepare(sql).get(...(a as never[])) ?? null, run: async () => ({ meta: { last_row_id: Number(db.prepare(sql).run(...(a as never[])).lastInsertRowid) } }) });
const env = { DB: { prepare: (s: string) => st(s), batch: async (l: { run: () => Promise<unknown> }[]) => { for (const x of l) await x.run(); } } } as never;
const pad = "<p>" + "Shop online and in store for the whole family this winter. ".repeat(12) + "</p>", opened: string[] = [];
const pages: Record<string, () => Response> = {}; const html = (b: string, status = 200) => () => new Response(b, { status, headers: { "content-type": "text/html" } });
globalThis.fetch = (async (u: string, o: RequestInit) => { assert.match(String((o.headers as Record<string, string>)["user-agent"]), /Radar4LifeBot/); if (!u.endsWith("robots.txt") && u.includes(".test")) opened.push(u); const r = (pages[u] ?? html("", 404))(); Object.defineProperty(r, "url", { value: u }); return r; }) as never;
let clock = 1_798_000_000; Date.now = () => clock * 1000;
const add = (id: number, title: string, label: string, url: string) => db.prepare("INSERT INTO items (id,title,value_label,source,source_url,place_name,end_at,checked_at) VALUES (?,?,?,?,?,?,?,?)").run(id, title, label, "curated", url, new URL(url).host, clock + 90 * 86400, clock - 15 * 86400);
add(1, "20% off candles (code GLOW20)", "20% off", "https://a.test/offers"); add(2, "3 for 2 on toys", "3 for 2", "https://a.test/offers"); add(3, "Half price boots £30", "£30", "https://closed.test/sale"); add(4, "Vinyl 3 for £66", "3 for £66", "https://dead.test/x"); add(5, "Sofas 15% off", "15% off", "https://js.test/s"); add(6, "Coats 40% off", "40% off", "https://block.test/s"); add(7, "Lamps 25% off", "25% off", "https://a.test/other");
pages["https://a.test/offers"] = html(`${pad} Candles 20% off with GLOW20. Toys 3 for 2.`); pages["https://a.test/other"] = html(`${pad} Lamps 25% off`);
pages["https://closed.test/robots.txt"] = () => new Response("User-agent: *\nDisallow: /", { headers: { "content-type": "text/plain" } }); pages["https://js.test/s"] = html("<div id=root></div><script>x</script>"); pages["https://block.test/s"] = html("no", 403);
const it = (id: number) => db.prepare("SELECT i.hidden, i.checked_at c, k.verdict v, k.note n FROM items i LEFT JOIN offer_check k ON k.item_id=i.id WHERE i.id=?").get(id) as { hidden: number; c: number; v: string; n: string };
const day = async () => { await checkOffers(env); clock += 1800; await checkOffers(env); clock -= 1800; }; // two runs: a shop with two pages needs both
const t0 = clock; await checkOffers(env);
assert.equal(it(1).c, t0); assert.equal(it(2).c, t0); assert.equal(opened.filter(u => u.includes("a.test")).length, 1, "one page per shop per run");
assert.equal(it(3).v, "unreadable"); assert.ok(!opened.includes("https://closed.test/sale"), "a page closed to robots is never opened");
assert.equal(it(4).v, "gone"); assert.equal(it(4).hidden, 0, "one look is not enough"); assert.equal(it(5).v, "unreadable"); assert.equal(it(6).n, "answer 403"); assert.equal(it(6).c, t0 - 15 * 86400);
clock += 1800; opened.length = 0; await checkOffers(env); assert.deepEqual(opened, ["https://a.test/other"], "nothing twice in a day; the second page of a shop waits for the next run");
clock = t0 + 86400; pages["https://a.test/offers"] = html(`${pad} Candles 20% off with GLOW20.`); await day(); assert.equal(it(4).hidden, 4, "gone twice: put away"); assert.equal(it(2).v, "missing"); assert.equal(it(2).hidden, 0); assert.ok(it(1).c >= clock);
clock += 86400; await day(); assert.equal(it(2).hidden, 4, "read before, now missing twice: put away"); assert.equal(it(5).hidden, 0, "unreadable is never gone");
clock += 86400; pages["https://a.test/offers"] = html(`${pad} Candles 20% off with GLOW20. Toys 3 for 2.`); await day(); assert.equal(it(2).hidden, 0, "back on the page: back on the radar");
// The nose: proposals from a page that is open anyway, never published without a yes.
clock += 86400; pages["https://a.test/offers"] = html(`${pad} <p>Candles 20% off with GLOW20.</p><p>Toys 3 for 2.</p><p>Up to 40% off garden chairs</p>`); await checkOffers(env, 6, true); clock += 1800; await checkOffers(env, 6, true);
const finds = () => db.prepare("SELECT id, line, status, item_id FROM finds").all() as { id: number; line: string; status: string; item_id: number }[]; const chair = finds().find(f => /chairs/.test(f.line))!; assert.ok(chair, "the new line was smelled"); assert.equal(finds().filter(f => /Candles|Toys/.test(f.line)).length, 0, "what we have is no find");
const count = () => (db.prepare("SELECT COUNT(*) n FROM items").get() as { n: number }).n, had = count(); clock += 86400; await day(); assert.equal(count(), had, "nothing goes live by itself");
assert.ok(await answerFind(env, chair.id, true, "Garden chairs up to 40% off")); assert.equal(count(), had + 1); const live = finds().find(f => f.id === chair.id)!; assert.equal(live.status, "used"); assert.equal((db.prepare("SELECT value_label v FROM items WHERE id=?").get(live.item_id) as { v: string }).v, "Up to 40% off"); assert.equal(await answerFind(env, chair.id, true, "again"), false, "one yes, one offer");
clock += 2 * 86400; await day(); assert.equal(it(live.item_id).v, "seen", "the checker looks after it"); assert.ok(it(live.item_id).c >= clock - 1800);
{ // Chain offers are looked at too, two a run, and what is seen is stored under the offer's own number.
  const { OFFERS, branchItemId, offerNo } = await import("../worker/chains.ts"); clock += 2 * 86400; const o = OFFERS.find(x => x.chain === "sizzling")!, key = branchItemId(offerNo(o), 0);
  pages[o.url] = html(`${pad} Kids meal for £1 with an adult main meal, Monday to Friday`); for (let n = 0; n < 24; n++) { opened.length = 0; await checkOffers(env, 6, false); clock += 1800; }
  const k = db.prepare("SELECT verdict v, ok_at FROM offer_check WHERE item_id=?").get(key) as { v: string; ok_at: number } | undefined; assert.equal(k?.v, "seen"); assert.ok(k!.ok_at > 0); assert.equal(count(), had + 1, "no row is made in items");
}
console.log("checker: all ok");
