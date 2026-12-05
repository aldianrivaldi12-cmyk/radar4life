import { now, sourceHealth, type Env } from "./index";

/*
  The Office: the machines that run the radar by themselves, and the "brain" that watches them.
  The brain is a plain rule set, not an AI: every 15 minutes it reads the numbers, writes a log entry only when something
  changes (so quiet periods cost no writes), and keeps a short list of what needs attention.
*/
export const OFFICE_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS office_log (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, dept TEXT NOT NULL, level TEXT NOT NULL, text TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS office_state (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
];

type Machine = { id: string; name: string; job: string; every: number; minutes: number[]; dept: string };
export const MACHINES: Machine[] = [
  { id: "collector", name: "Collector", job: "Pulls offers from OpenActive and the curated lists", every: 30, minutes: [0, 30], dept: "Data Sources" },
  { id: "mapper", name: "Map Reader", job: "Reads free places from OpenStreetMap", every: 30, minutes: [15, 45], dept: "Data Sources" },
  { id: "pump", name: "Fuel Pump", job: "Pulls petrol and diesel prices from Fuel Finder", every: 15, minutes: [7, 22, 37, 52], dept: "Data Sources" },
  { id: "janitor", name: "Janitor", job: "Removes expired and reported offers", every: 30, minutes: [0, 30], dept: "Quality" },
  { id: "alerts", name: "Alert Sender", job: "Sends nearby alerts to people who asked for them", every: 30, minutes: [0, 30], dept: "Growth and SEO" },
  { id: "watch", name: "Watchtower", job: "Warns the team when a source goes quiet", every: 30, minutes: [0, 30], dept: "Security" },
  { id: "brain", name: "Office Brain", job: "Checks everything, writes the log, picks priorities", every: 15, minutes: [7, 22, 37, 52], dept: "CEO Office" },
];

// Called at the end of each cron job: one row per machine that just ran.
export async function stamp(env: Env, ...ids: string[]) {
  const t = now();
  await env.DB.batch(ids.map(id => env.DB.prepare("INSERT INTO office_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(`run:${id}`, String(t))));
}

const getState = async (env: Env, k: string) => (await env.DB.prepare("SELECT v FROM office_state WHERE k=?").bind(k).first<{ v: string }>())?.v ?? null;

type Ev = { key: string; dept: string; level: "ok" | "warn" | "bad" | "info"; text: string } | { key: string; clear: true; dept: string; okText: string };

export async function officeTick(env: Env) {
  const t = now();
  const [health, runs, curated, pending, fuel, phase, fullAt] = await Promise.all([
    sourceHealth(env),
    env.DB.prepare("SELECT source, ran_at, error FROM source_runs WHERE id IN (SELECT MAX(id) FROM source_runs GROUP BY source)").all<{ source: string; ran_at: number; error: string | null }>(),
    env.DB.prepare("SELECT SUM(end_at < ?) soon FROM items WHERE hidden=0 AND end_at>? AND source='curated'").bind(t + 3 * 86400, t).first<{ soon: number | null }>(),
    env.DB.prepare("SELECT COUNT(*) n FROM submissions WHERE status='pending'").first<{ n: number }>(),
    env.DB.prepare("SELECT COUNT(*) n FROM fuel_station").first<{ n: number }>(),
    getState(env, "phase").catch(() => null),
    env.DB.prepare("SELECT v FROM fuel_state WHERE k='last_full'").first<{ v: string }>(),
  ]);
  const evs: Ev[] = [];
  for (const r of runs.results ?? []) {
    const bad = r.error && !r.error.startsWith("429") && t - r.ran_at < 6 * 3600;
    evs.push(bad ? { key: `src:${r.source}`, dept: "Data Sources", level: "bad", text: `${r.source} failed: ${r.error!.slice(0, 70)}` } : { key: `src:${r.source}`, clear: true, dept: "Data Sources", okText: `${r.source} is running cleanly again` });
  }
  const quiet = health.filter(h => h.source !== "manual").filter(h => h.lastCleanRunAgoHours === null || h.lastCleanRunAgoHours > 3).map(h => h.source);
  evs.push(quiet.length ? { key: "quality:quiet", dept: "Quality", level: "bad", text: `Quiet sources: ${quiet.join(", ")}` } : { key: "quality:quiet", clear: true, dept: "Quality", okText: "All sources are reporting again" });
  const soon = curated?.soon ?? 0;
  evs.push(soon > 0 ? { key: "research:expiring", dept: "Research and Verification", level: "warn", text: `${soon} curated offers expire within 3 days and need a re-check` } : { key: "research:expiring", clear: true, dept: "Research and Verification", okText: "Curated offers are freshly checked" });
  const p = pending?.n ?? 0;
  evs.push(p > 0 ? { key: "community:pending", dept: "Community", level: "warn", text: `${p} submissions are waiting for review` } : { key: "community:pending", clear: true, dept: "Community", okText: "No submissions waiting" });
  const n = fuel?.n ?? 0, bucket = Math.floor(n / 1000) * 1000;
  if (phase) evs.push({ key: "fuel:state", dept: "Data Sources", level: "warn", text: n ? `Fuel load in progress: over ${bucket.toLocaleString("en-GB")} stations so far` : "Fuel load starting" });
  else if (fullAt && n > 0) evs.push({ key: "fuel:state", dept: "Data Sources", level: "ok", text: `Fuel prices are live for over ${bucket.toLocaleString("en-GB")} stations` });
  const total = health.reduce((a, h) => a + h.live, 0), tb = Math.floor(total / 25) * 25;
  const prev = parseInt((await getState(env, "total")) ?? "0", 10);
  if (prev > 100 && total < prev * 0.75) evs.push({ key: "quality:drop", dept: "Quality", level: "warn", text: `Live offers dropped from about ${prev} to ${total}` });
  else evs.push({ key: "quality:drop", clear: true, dept: "Quality", okText: "Live offer count is stable again" });
  if (tb !== prev) await env.DB.prepare("INSERT INTO office_state (k,v) VALUES ('total',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(tb)).run();

  const writes: D1PreparedStatement[] = [];
  for (const e of evs) {
    const cur = await getState(env, `ev:${e.key}`);
    if ("clear" in e) {
      if (cur) { writes.push(env.DB.prepare("DELETE FROM office_state WHERE k=?").bind(`ev:${e.key}`), env.DB.prepare("INSERT INTO office_log (ts,dept,level,text) VALUES (?,?,'ok',?)").bind(t, e.dept, e.okText)); }
    } else {
      const v = `${e.level}|${e.text}`;
      if (cur !== v) writes.push(env.DB.prepare("INSERT INTO office_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(`ev:${e.key}`, v), env.DB.prepare("INSERT INTO office_log (ts,dept,level,text) VALUES (?,?,?,?)").bind(t, e.dept, e.level, e.text));
    }
  }
  if (writes.length) {
    writes.push(env.DB.prepare("DELETE FROM office_log WHERE id < (SELECT MAX(id) FROM office_log) - 200"));
    await env.DB.batch(writes);
  }
  await stamp(env, "brain");
}

function nextRun(minutes: number[], t: number) {
  const d = new Date(t * 1000), m = d.getUTCMinutes();
  const hit = minutes.find(x => x > m);
  d.setUTCSeconds(0, 0);
  if (hit !== undefined) d.setUTCMinutes(hit); else { d.setUTCHours(d.getUTCHours() + 1); d.setUTCMinutes(minutes[0]); }
  return Math.floor(d.getTime() / 1000);
}

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
// Everything the Office page shows. Public numbers are the same ones the radar already shows; private counts need the admin token.
export async function officeFeed(env: Env, admin: boolean) {
  const t = now(), d7 = new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 10);
  const one = async (sql: string, ...a: unknown[]) => (await env.DB.prepare(sql).bind(...a).first<Row>()) ?? {};
  const [fuel, fuelRun, fuelState, curated, runs, stamps, log, active, health] = await Promise.all([
    one("SELECT COUNT(*) n, SUM(e10 IS NOT NULL) e10, SUM(b7 IS NOT NULL) b7 FROM fuel_station"),
    one("SELECT ran_at, fetched, saved, skipped, error FROM source_runs WHERE source='fuel' ORDER BY id DESC LIMIT 1"),
    one("SELECT v FROM fuel_state WHERE k='phase'"),
    one("SELECT COUNT(*) n, SUM(end_at < ?) soon FROM items WHERE hidden=0 AND end_at>? AND source='curated'", t + 3 * 86400, t),
    env.DB.prepare("SELECT source, ran_at, error FROM source_runs WHERE id IN (SELECT MAX(id) FROM source_runs GROUP BY source)").all<Row>(),
    env.DB.prepare("SELECT k, v FROM office_state WHERE k LIKE 'run:%'").all<Row>(),
    env.DB.prepare("SELECT ts, dept, level, text FROM office_log ORDER BY id DESC LIMIT 30").all<Row>(),
    env.DB.prepare("SELECT v FROM office_state WHERE k LIKE 'ev:%'").all<Row>(),
    sourceHealth(env),
  ]);
  const last = new Map((stamps.results ?? []).map(r => [String(r.k).slice(4), parseInt(r.v, 10)]));
  last.set("pump", Math.max(fuelRun.ran_at ?? 0, last.get("pump") ?? 0) || 0);
  for (const r of runs.results ?? []) {
    if (r.source === "osm") last.set("mapper", Math.max(last.get("mapper") ?? 0, r.ran_at));
    if (r.source === "curated") last.set("collector", Math.max(last.get("collector") ?? 0, r.ran_at));
  }
  const machines = MACHINES.map(m => {
    const l = last.get(m.id) || null, age = l ? t - l : null;
    return { id: m.id, name: m.name, job: m.job, dept: m.dept, everyMinutes: m.every, lastRunAt: l, nextRunAt: nextRun(m.minutes, t), state: age === null ? "waiting" : age < m.every * 60 * 0.5 ? "working" : age < m.every * 60 * 1.7 ? "idle" : "late" };
  });
  const priorities = (active.results ?? []).map(r => String(r.v).split("|")).map(([level, ...rest]) => ({ level, text: rest.join("|") })).sort((a, b) => (a.level === "bad" ? 0 : 1) - (b.level === "bad" ? 0 : 1)).slice(0, 4);
  const out: Row = {
    at: t, health, machines, priorities, log: log.results ?? [], admin,
    fuel: { stations: fuel.n ?? 0, withE10: fuel.e10 ?? 0, withB7: fuel.b7 ?? 0, loading: !!fuelState.v, lastRunAt: fuelRun.ran_at ?? null, lastError: fuelRun.error ?? null },
    research: { curatedLive: curated.n ?? 0, curatedExpiringIn3Days: curated.soon ?? 0 },
    runs: runs.results ?? [],
  };
  if (admin) {
    const [pending, reports, hidden, subs, push, hits, outs] = await Promise.all([
      one("SELECT COUNT(*) n FROM submissions WHERE status='pending'"),
      one("SELECT COUNT(*) n FROM reports WHERE created_at>?", t - 7 * 86400),
      one("SELECT COUNT(*) n FROM items WHERE hidden=1"),
      one("SELECT COUNT(*) n FROM subscribers"),
      one("SELECT COUNT(*) n FROM push_subs"),
      env.DB.prepare("SELECT path, SUM(n) n FROM hits WHERE day>=? GROUP BY path ORDER BY n DESC LIMIT 5").bind(d7).all<Row>(),
      env.DB.prepare("SELECT source, SUM(n) n FROM outs WHERE day>=? GROUP BY source ORDER BY n DESC LIMIT 5").bind(d7).all<Row>(),
    ]);
    out.community = { pendingSubmissions: pending.n ?? 0, reportsLast7Days: reports.n ?? 0, hiddenItems: hidden.n ?? 0 };
    out.growth = { subscribers: subs.n ?? 0, pushSubscribers: push.n ?? 0, viewsLast7Days: (hits.results ?? []).reduce((a, r) => a + (r.n as number), 0), topPages: hits.results ?? [] };
    out.revenue = { outboundClicksLast7Days: outs.results ?? [] };
  }
  return out;
}
