// Run: npx esbuild scripts/test-departments.ts --bundle --platform=node --format=esm --external:cloudflare:* --external:node:* --resolve-extensions=.ts,.tsx,.js --outfile=/tmp/tdp.mjs && node /tmp/tdp.mjs
// The business departments, the engineer and the designer of the Office against a real SQLite, pretend pages and a pretend IndexNow.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { DEPTS, INDEXNOW_KEY, judgePage, putAside, reports, runDept, SHIELDS, type Deps, type Job } from "../worker/departments.ts";

let clock = Date.parse("2026-12-24T10:07:00Z") / 1000; const Real = Date;
globalThis.Date = class extends Real { constructor(...a: []) { super(...(a.length ? a : [clock * 1000] as never)); } static now() { return clock * 1000; } } as never;
const db = new DatabaseSync(":memory:");
db.exec(`CREATE TABLE office_state (k TEXT PRIMARY KEY, v TEXT NOT NULL);
CREATE TABLE items (id INTEGER PRIMARY KEY, title TEXT, place_name TEXT, source TEXT, online INT, hidden INT DEFAULT 0, sponsored INT DEFAULT 0, lat REAL, lng REAL, end_at INT, checked_at INT, value_label TEXT DEFAULT '10% off', og_image_url TEXT, image_url TEXT, geo_img TEXT);
CREATE TABLE source_runs (source TEXT, ran_at INT, error TEXT); CREATE TABLE office_log (ts INT, dept TEXT, level TEXT, text TEXT);
CREATE TABLE hits (day TEXT, path TEXT, n INT); CREATE TABLE visits_from (day TEXT, src TEXT, n INT); CREATE TABLE outs (day TEXT, source TEXT, n INT); CREATE TABLE misses (day TEXT, q TEXT, n INT);
CREATE TABLE subscribers (email TEXT); CREATE TABLE feed_comments (status TEXT, created_at INT); CREATE TABLE submissions (status TEXT, created_at INT); CREATE TABLE business_posts (status TEXT); CREATE TABLE reports (item_id INT, created_at INT); CREATE TABLE finds (status TEXT, at INT);`);
const st = (sql: string, a: unknown[] = []): Record<string, unknown> => ({ bind: (...b: unknown[]) => st(sql, b), all: async () => ({ results: db.prepare(sql).all(...(a as never[])) }), first: async () => db.prepare(sql).get(...(a as never[])) ?? null, run: async () => db.prepare(sql).run(...(a as never[])) });
const env = { DB: { prepare: (s: string) => st(s), batch: async (l: { run: () => Promise<unknown> }[]) => { for (const x of l) await x.run(); } } } as never;

const good = (p: string, body = "a") => `<title>T ${p}</title><meta name="description" content="d" /><link rel="canonical" href="https://radar4life.com${p}" /><section id="seo-content">${body}</section>`;
assert.equal(judgePage("/", 200, good("/")), ""); assert.equal(judgePage("/x", 500, ""), "menjawab 500"); assert.match(judgePage("/x", 200, good("/")), /menunjuk ke \//);
assert.match(judgePage("/x", 200, good("/x") + '<script type="application/ld+json">{oops</script>'), /rusak/); assert.match(judgePage("/x", 200, good("/x") + '<meta name="robots" content="noindex">'), /menolak/);

const site: Record<string, string> = Object.fromEntries(Array.from({ length: 20 }, (_, k) => [k ? `/p${k}` : "/", good(k ? `/p${k}` : "/")])), rung: string[] = [], pings: string[][] = []; let answer = 202;
const jobs: Job[] = [{ id: "a", text: "Putuskan paket", due: "2027-01-02" }, { id: "awin", text: "Kirim ulang Awin", due: "2027-01-30" }, { id: "c", text: "Tanpa tanggal" }];
const d: Deps = { jobs, push: async (a, b) => { rung.push(`${a}: ${b}`); }, page: async p => p === "/sitemap.xml" ? new Response(Object.keys(site).map(x => `<loc>https://radar4life.com${x}</loc>`).join("")) : new Response(site[p], { status: site[p] ? 200 : 404, headers: p === "/p3" ? { "x-robots-tag": "noindex, follow" } : {} }),
  post: (async (u: string, o: RequestInit) => { assert.equal(u, "https://api.indexnow.org/indexnow"); const b = JSON.parse(String(o.body)); assert.equal(b.key, INDEXNOW_KEY); pings.push(b.urlList); return new Response("", { status: answer }); }) as never };
const guide = () => runDept(env, "guide", d), min = (n: number) => { clock += n * 60; };

// ---- SEO: all pages in turns, engines told once, again only when the content changed and a week has passed
let r = await guide(); assert.equal(r.level, "ok"); assert.equal(pings.length, 0, "first look at everything"); min(30); await guide(); min(30); r = await guide();
assert.equal(pings.length, 1); assert.equal(pings[0].length, 19, "the empty page is not announced"); assert.match(JSON.stringify(r.facts), /19 halaman, diterima/);
min(1500); site["/p5"] = good("/p5", "new offers"); for (let k = 0; k < 6; k++) { await guide(); min(30); } assert.equal(pings.length, 1, "not twice in a week");
min(7 * 1440); for (let k = 0; k < 6; k++) { await guide(); min(30); } assert.equal(pings.length, 2); assert.deepEqual(pings[1], ["https://radar4life.com/p5"], "only what changed");
site["/p7"] = good("/p8"); for (let k = 0; k < 3; k++) r = await guide(); assert.equal(r.level, "bad"); assert.match(r.steps[0].ask!, /\/p7/); site["/p7"] = good("/p7"); for (let k = 0; k < 3; k++) r = await guide(); assert.equal(r.steps.length, 0);
answer = 403; min(9 * 1440); site["/p9"] = good("/p9", "z"); for (let k = 0; k < 3; k++) r = await guide(); assert.equal(r.level, "warn"); assert.match(JSON.stringify(r.facts), /ditolak \(403\)/);
assert.ok(existsSync(`public/${INDEXNOW_KEY}.txt`) && readFileSync(`public/${INDEXNOW_KEY}.txt`, "utf8") === INDEXNOW_KEY, "the key file stands on the site");

// ---- numbers
clock = Date.parse("2026-12-24T10:07:00Z") / 1000; const hit = (day: string, n: number) => db.prepare("INSERT INTO hits VALUES (?,'/',?)").run(day, n);
hit("2026-12-12", 200); hit("2026-12-19", 90); hit("2026-12-24", 999); db.exec("INSERT INTO visits_from VALUES ('2026-12-22','social-instagram',7),('2026-12-23','social-telegram',1),('2026-12-20','boxview-brighton',9); INSERT INTO outs VALUES ('2026-12-20','curated',5)");
r = await runDept(env, "analyst", d); assert.match(r.line, /^90 kali dilihat dalam 7 hari, turun 55%/, "today is not a full day and stays out"); assert.deepEqual(r.steps.map(s => s.id), ["views-down", "best-social-instagram"]); assert.ok(!rung.length, "Thursday: no weekly report");
clock = Date.parse("2026-12-28T07:20:00Z") / 1000; await runDept(env, "analyst", d); assert.equal(rung.length, 0, "not before half past seven"); min(60); await runDept(env, "analyst", d); await runDept(env, "analyst", d); assert.equal(rung.length, 1); assert.match(rung[0], /^Rapat Senin: /);

// ---- calendar, partners
clock = Date.parse("2026-12-24T10:07:00Z") / 1000; let id = 1; const item = (title: string, shop: string, age = 1, online = 1, source = "curated") => db.prepare("INSERT INTO items (id,title,place_name,source,online,hidden,sponsored,lat,lng,end_at,checked_at) VALUES (?,?,?,?,?,0,0,53.8,-1.55,?,?)").run(id++, title, shop, source, online, clock + 40 * 86400, clock - age * 86400);
for (let k = 0; k < 12; k++) item(`${k}0% off lamps`, "Lamp Shop, UK", 20); item("Ceilidh for beginners", "Hall", 1, 0, "openactive"); item("New Year walk", "Park", 1, 0, "openactive");
r = await runDept(env, "planner", d); assert.equal(r.steps[0].id, "stale"); assert.match(r.steps[0].ask!, /Lamp Shop \(12\)/); assert.equal(r.steps[1].id, "moment-newyear"); assert.match(r.line, /isinya baru 1/); assert.ok(r.list!.some(x => /Burns Night, 32 hari lagi/.test(x.t) && /1 di radar, masih kurang/.test(x.s!)));
r = await runDept(env, "partner", d); assert.equal(r.level, "warn"); assert.match(r.line, /^0,4 klik keluar/); assert.match(JSON.stringify(r.facts), /Awin, 37 hari lagi/); assert.equal(r.list![0].t, "Lamp Shop");

// 31 December: TGI leaves on 3 January by a day we chose ourselves. Bella Italia leaves too, but on the company's own date: nothing to do there.
{ const was = clock; clock = Date.parse("2026-12-31T10:07:00Z") / 1000; const x = await runDept(env, "planner", d), s = x.steps.find(s => s.id === "chain-cliff"); assert.ok(s && /TGI/.test(s.ask!) && !/Bella/.test(s.ask!), "the cliff is announced"); clock = was; }

// ---- deadlines ring once three days before and once on the day, and stop when ticked
rung.length = 0; r = await runDept(env, "clerk", d); assert.equal(r.steps.length, 1); assert.equal(rung.length, 0); clock = Date.parse("2026-12-30T10:07:00Z") / 1000; r = await runDept(env, "clerk", d); await runDept(env, "clerk", d); assert.deepEqual(rung, ["Tenggat 3 hari lagi: Putuskan paket"]);
clock = Date.parse("2027-01-02T03:07:00Z") / 1000; await runDept(env, "clerk", d); assert.equal(rung.length, 1, "not at night"); clock += 7 * 3600; r = await runDept(env, "clerk", d); await runDept(env, "clerk", d); assert.equal(rung.length, 2); assert.equal(r.steps[0].score, 95);
db.exec("INSERT INTO office_state VALUES ('job:a','1')"); r = await runDept(env, "clerk", d); assert.equal(r.level, "ok"); assert.match(r.line, /30 Januari/);

// ---- people first
r = await runDept(env, "host", d); assert.equal(r.level, "ok"); assert.equal(r.steps.length, 0);
db.prepare("INSERT INTO feed_comments VALUES ('pending',?)").run(clock - 30 * 3600); db.prepare("INSERT INTO finds VALUES ('new',?)").run(clock); r = await runDept(env, "host", d); assert.equal(r.level, "bad"); assert.match(r.line, /1 orang menunggu jawaban, paling lama 30 jam/); assert.equal(r.steps[0].score, 98);
// ---- the site is locked: doors refuse, no key or address in an open answer, the page brings its shields
const SH = Object.fromEntries(SHIELDS.map(h => [h, "x"])), safe = (p: string, status = 200, body = "x") => p.startsWith("/api/admin/") ? new Response("{}", { status: 401 }) : new Response(body, { status, headers: SH });
{ const keep = env as unknown as Record<string, unknown>; keep.ADMIN_TOKEN = "pretend-secret-value-1"; keep.VAPID_PUBLIC = "public-by-design-key"; const heard: string[] = []; const go = (page: (p: string) => Response) => runDept(env, "engineer", { ...d, page: async p => page(p), push: async (a, b) => { heard.push(`${a} ${b}`); } });
  let y = await go(p => safe(p)); assert.equal(heard.length, 0); assert.match(y.facts[0][1], /aman, 12/);
  y = await go(p => p === "/api/admin/items" ? new Response("[]") : safe(p)); assert.equal(y.level, "bad"); assert.equal(y.steps[0].id, "eng-safe"); assert.match(y.steps[0].why, /admin\/items terbuka/); assert.equal(heard.length, 1);
  await go(p => p === "/api/admin/items" ? new Response("[]") : safe(p)); assert.equal(heard.length, 1, "rings once"); await go(p => safe(p)); await go(p => p === "/api/admin/items" ? new Response("[]") : safe(p)); assert.equal(heard.length, 2, "rings again when it comes back");
  y = await go(p => safe(p, 200, p === "/api/office" ? "a pretend-secret-value-1 b public-by-design-key" : "x")); assert.match(y.steps[0].ask!, /ADMIN_TOKEN terbaca di \/api\/office/); assert.ok(!JSON.stringify([y, heard]).includes("pretend-secret-value-1"), "the key itself is never written down"); assert.ok(!/VAPID/.test(JSON.stringify(y)));
  y = await go(p => safe(p, 200, p === "/api/fresh" ? '{"email":"a"}' : "x")); assert.match(y.steps[0].why, /Data pribadi/); y = await go(p => p.startsWith("/api/admin/") ? safe(p) : new Response("x")); assert.match(y.steps[0].why, /Perisai/);
  delete keep.ADMIN_TOKEN; delete keep.VAPID_PUBLIC; db.exec("DELETE FROM office_state WHERE k IN ('unsafe','dept:engineer')"); }
// ---- engineer and designer
{ let status = 200; const e: Deps = { ...d, page: async p => safe(p, p === "/map" ? status : 200) }; for (let k = 0; k < 10; k++) { db.prepare("INSERT INTO source_runs VALUES ('fuel',?,?)").run(clock - k * 900, k % 2 ? "429 slow" : null); db.prepare("INSERT INTO source_runs VALUES ('osm',?,NULL)").run(clock - k * 900); }
  let x = await runDept(env, "engineer", e); assert.equal(x.level, "warn"); assert.deepEqual(x.steps.map(s => s.id), ["eng-fuel"]); assert.match(x.steps[0].ask!, /5 dari 10/); status = 500; x = await runDept(env, "engineer", e); assert.equal(x.level, "bad"); assert.equal(x.steps[0].score, 100);
  db.exec("DELETE FROM source_runs"); status = 200; x = await runDept(env, "engineer", e); assert.equal(x.level, "ok"); assert.equal(x.steps.length, 0);
  db.exec("UPDATE items SET og_image_url='same.jpg' WHERE source='curated'"); x = await runDept(env, "designer", d); assert.deepEqual(x.steps.map(s => s.id), ["same-photo"]); db.exec("UPDATE items SET title=title||' " + "very ".repeat(16) + "long' WHERE source='curated'"); x = await runDept(env, "designer", d); assert.equal(x.steps[0].id, "tidy-cards"); }
let all = await reports(env); assert.equal(Object.keys(all.depts).length, 8); assert.equal(all.steps[0].id, "people"); assert.ok(all.steps.every((s, k) => !k || all.steps[k - 1].score >= s.score)); assert.ok(all.week);
assert.ok(await putAside(env, "people", 1)); assert.equal(await putAside(env, "x' OR 1", 1), false); all = await reports(env); assert.ok(!all.steps.some(s => s.id === "people")); clock += 25 * 3600; all = await reports(env); assert.equal(all.steps[0].id, "people", "comes back when it is still true");
for (const s of all.steps) { assert.ok(s.go || s.ask, `${s.id} can be acted on`); assert.ok(s.title.length <= 90 && /^[a-z0-9-]{1,40}$/.test(s.id), s.id); }
// An empty database (first minute after a release) never breaks a report.
db.exec("DELETE FROM items; DELETE FROM hits; DELETE FROM outs; DELETE FROM visits_from; DELETE FROM feed_comments; DELETE FROM finds; DELETE FROM office_state"); for (const k of Object.keys(DEPTS)) { r = await runDept(env, k, d); assert.ok(r.line && !/NaN|undefined|Infinity/.test(JSON.stringify(r)), k); }
console.log("departments: all ok");
