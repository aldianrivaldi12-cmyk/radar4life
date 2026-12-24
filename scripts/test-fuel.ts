// Run: npx esbuild scripts/test-fuel.ts --bundle --platform=node --format=esm --external:cloudflare:* --external:node:* --resolve-extensions=.ts,.tsx,.js --loader:.ttf=empty --loader:.wasm=empty --outfile=/tmp/tfu.mjs && node /tmp/tfu.mjs
// How often the fuel service is asked. Asking for station changes when there are none is answered with 404, which the service counts as a failed attempt and punishes with a lock-out.
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import "../worker/index.ts"; // first, as in the real Worker
import { FUEL_SCHEMA, syncFuel } from "../worker/fuel.ts";
let clock = Date.parse("2026-12-24T10:00:00Z") / 1000; const Real = Date;
globalThis.Date = class extends Real { constructor(...a: []) { super(...(a.length ? a : [clock * 1000] as never)); } static now() { return clock * 1000; } } as never;
globalThis.setTimeout = ((f: () => void) => { f(); return 0; }) as never; // no waiting in a test
const db = new DatabaseSync(":memory:"); for (const s of FUEL_SCHEMA) db.exec(s); db.exec("CREATE TABLE source_runs (source TEXT, ran_at INT, fetched INT, saved INT, skipped INT, error TEXT)");
const st = (sql: string, a: unknown[] = []): Record<string, unknown> => ({ bind: (...b: unknown[]) => st(sql, b), all: async () => ({ results: db.prepare(sql).all(...(a as never[])) }), first: async () => db.prepare(sql).get(...(a as never[])) ?? null, run: async () => db.prepare(sql).run(...(a as never[])) });
const env = { FUEL_CLIENT_ID: "x", FUEL_CLIENT_SECRET: "y", DB: { prepare: (s: string) => st(s), batch: async (l: { run: () => Promise<unknown> }[]) => { for (const x of l) await x.run(); } } } as never;
const set = (k: string, v: unknown) => db.prepare("INSERT OR REPLACE INTO fuel_state VALUES (?,?)").run(k, String(v)), get = (k: string) => (db.prepare("SELECT v FROM fuel_state WHERE k=?").get(k) as { v: string } | undefined)?.v;
set("token", JSON.stringify({ a: "t", exp: clock + 9e6 })); set("last_full", clock - 86400); set("last_inc", clock - 900);
const asked: string[] = []; let lock = false;
globalThis.fetch = (async (u: string) => { const kind = u.includes("fuel-prices") ? "prices" : "info"; asked.push(kind); return lock ? new Response("{}", { status: 429 }) : kind === "info" ? new Response("", { status: 404 }) : new Response("[]"); }) as never;
for (let k = 0; k < 96; k++) { await syncFuel(env); clock += 900; }
assert.equal(asked.filter(x => x === "prices").length, 96, "prices every quarter of an hour"); assert.ok(asked.filter(x => x === "info").length <= 4, `stations four times a day at most, was ${asked.filter(x => x === "info").length}`);
assert.equal((db.prepare("SELECT COUNT(*) n FROM source_runs WHERE error IS NOT NULL").get() as { n: number }).n, 0);
const before = get("last_inc"); lock = true; await syncFuel(env); assert.equal(get("last_inc"), before, "a locked run forgets nothing: the next one asks from the same moment");
console.log("fuel: all ok");
