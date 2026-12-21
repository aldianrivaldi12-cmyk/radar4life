// Run: node scripts/test-many-sessions.ts   (real saveSessions/perVenue inside workerd with a real local D1)
import { build } from "esbuild";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
const root = fileURLToPath(new URL("..", import.meta.url)), tmp = mkdtempSync(join(tmpdir(), "many-"));
writeFileSync(join(tmp, "stub.ts"), "export const now = () => Math.floor(Date.now() / 1000); export const geocode = async () => ({ lat: 50.82, lng: -0.14 }); export type Env = any;");
writeFileSync(join(tmp, "e.ts"), `import { saveSessions } from "${root}worker/collector"; import { perVenue } from "${root}worker/openactive";
export default { async fetch(_r: Request, env: any) {
  const D = env.DB, t = Math.floor(Date.now()/1000);
  await D.batch([D.prepare("CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, category TEXT, title TEXT, place_name TEXT, postcode TEXT, lat REAL, lng REAL, start_at INTEGER, end_at INTEGER, official_end_at INTEGER, recheck_at INTEGER, value_label TEXT, saving_pence INTEGER, source TEXT, source_url TEXT, checked_at INTEGER, sponsored INTEGER, hidden INTEGER, created_at INTEGER, online INTEGER, og_checked_at INTEGER)"), D.prepare("CREATE TABLE ext_map (source TEXT, ext_id TEXT, item_id INTEGER, PRIMARY KEY(source, ext_id))")]);
  const all: any[] = [];
  for (let v = 0; v < 200; v++) for (const [k, n] of ["Lane Swim Med Sun 08:00", "Lane Swim Fast Mon 09:00", "Family Fun", "Badminton", "Soft Play"].entries()) for (let d = 1; d < 4; d++)
    all.push({ extId: "x" + v + ":" + k + ":" + d, type: "events", category: "entertainment", title: n, placeName: "Centre " + v, postcode: "BN1 1AA", lat: 50 + v / 100, lng: -1, startAt: t + d * 7200 + k * 60, endAt: t + d * 7200 + 3600, valueLabel: k === 4 ? "Free" : "£3.00" });
  const pick = perVenue(all, t, 3), v0 = pick.filter(c => c.placeName === "Centre 0").map(c => c.title + "|" + c.valueLabel + "|" + c.extId);
  let q = 0; const cnt = { DB: { prepare: (s: string) => D.prepare(s), batch: (b: any[]) => { q += b.length; return D.batch(b); } } };
  const runs = []; for (let i = 0; i < 4; i++) { q = 0; runs.push({ ...(await saveSessions(cnt as any, pick)), stmts: q }); }
  const bad = (await D.prepare("SELECT COUNT(*) n FROM ext_map m LEFT JOIN items i ON i.id=m.item_id WHERE i.id IS NULL OR m.ext_id NOT LIKE 'x' || CAST(ROUND((i.lat-50)*100) AS INTEGER) || ':%'").first()).n;
  const n = (await D.prepare("SELECT COUNT(*) n FROM items").first()).n;
  await D.prepare("UPDATE items SET checked_at=checked_at-20000").run(); await saveSessions(env, pick);
  const stale = (await D.prepare("SELECT COUNT(*) n FROM items WHERE checked_at<?").bind(t - 100).first()).n;
  return Response.json({ picked: pick.length, v0, runs, n, bad, stale });
} };`);
await build({ entryPoints: [join(tmp, "e.ts")], bundle: true, format: "esm", outfile: join(tmp, "e.mjs"), conditions: ["workerd", "worker"], external: ["node:*"], plugins: [{ name: "s", setup(b) { b.onResolve({ filter: /^\.\/index$/ }, () => ({ path: join(tmp, "stub.ts") })); } }] });
writeFileSync(join(tmp, "wrangler.json"), JSON.stringify({ name: "t", main: "e.mjs", compatibility_date: "2026-01-01", compatibility_flags: ["nodejs_compat"], d1_databases: [{ binding: "DB", database_name: "t", database_id: "t" }] }));
const dev = spawn(join(root, "node_modules/.bin/wrangler"), ["dev", "--port", "8797", "--persist-to", join(tmp, "p")], { cwd: tmp, stdio: "ignore", detached: true });
let r: any = null;
for (let i = 0; i < 60 && !r; i++) { await new Promise(x => setTimeout(x, 1000)); const q = await fetch("http://localhost:8797/").catch(() => null); if (q) { const x = await q.text(); try { r = JSON.parse(x); } catch { r = { error: x.slice(0, 400) }; } } }
process.kill(-dev.pid!);
if (!r || r.error) { console.error("FAIL", r); process.exit(1); }
console.log(JSON.stringify(r));
const ok = (c: boolean, m: string) => { if (!c) { console.error("FAIL " + m); process.exit(1); } console.log("ok  " + m); };
ok(r.picked === 600, "three different activities per venue"); ok(r.v0[0].startsWith("Soft Play|Free") && new Set(r.v0.map((x: string) => x.slice(0, 9))).size === 3, "free first, lane swim variants count once");
ok(r.n === 600 && r.runs.at(-1).skipped === 0, "all saved over a few runs, no duplicates"); ok(r.bad === 0, "every id points at its own row"); ok(Math.max(...r.runs.map((x: any) => x.stmts)) < 900, "stays under D1's 1000 queries a run"); ok(r.stale === 0, "check time refreshed in groups");
