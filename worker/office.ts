import { CHAINS, branchItemId, goingQuiet } from "./chains";
import { chainMarks } from "./branches";
import { buildPushPayload, type PushSubscription } from "@block65/webcrypto-web-push";
import { now, sourceHealth, type Env } from "./index";
import { answersOf, askOf, weekKey } from "../src/talk.ts";
import { strength } from "./sniff";
import { DEPTS, reports as deptReports, runDept, type Deps, type Job } from "./departments";

/*
  The Office: the machines that run the radar by themselves, and the "brain" that watches them.
  The brain is a plain rule set, not an AI: every 15 minutes it reads the numbers, writes a log entry only when something
  changes (so quiet periods cost no writes), and keeps a short list of what needs attention.
*/
export const OFFICE_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS office_log (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, dept TEXT NOT NULL, level TEXT NOT NULL, text TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS office_state (k TEXT PRIMARY KEY, v TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS office_push (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, created_at INTEGER NOT NULL)`,
];

// Which machine owns which source in source_runs: the map reader runs OpenStreetMap and the curated list, the pump runs fuel, the collector runs everything else.
export const MACHINE_OF = (source: string) => (source === "osm" || source === "curated" ? "mapper" : source === "fuel" ? "pump" : "collector");
type Machine = { id: string; name: string; job: string; every: number; minutes: number[]; dept: string };
export const MACHINES: Machine[] = [
  { id: "collector", name: "Collector", job: "Pulls offers from OpenActive and the curated lists", every: 30, minutes: [0, 30], dept: "Data Sources" },
  { id: "mapper", name: "Map Reader", job: "Reads free places from OpenStreetMap", every: 30, minutes: [15, 45], dept: "Data Sources" },
  { id: "pump", name: "Fuel Pump", job: "Pulls petrol and diesel prices from Fuel Finder", every: 15, minutes: [7, 22, 37, 52], dept: "Data Sources" },
  { id: "janitor", name: "Janitor", job: "Removes expired and reported offers", every: 30, minutes: [0, 30], dept: "Quality" },
  { id: "alerts", name: "Alert Sender", job: "Sends nearby alerts to people who asked for them", every: 30, minutes: [0, 30], dept: "Growth and SEO" },
  { id: "checker", name: "Checker", job: "Opens the shops' own pages and looks whether our offers still stand", every: 30, minutes: [0, 30], dept: "Research and Verification" },
  { id: "sniffer", name: "Sniffer", job: "Looks for new offers on the pages the checker opens", every: 30, minutes: [0, 30], dept: "Research and Verification" },
  { id: "explorer", name: "Explorer", job: "Visits the front door of new shops and looks for their offers", every: 30, minutes: [15, 45], dept: "Research and Verification" },
  { id: "editor", name: "Editor", job: "Reads every find a second time and decides whether it goes live", every: 30, minutes: [15, 45], dept: "Research and Verification" },
  { id: "speaker", name: "Speaker", job: "Chooses five offers each morning and sends them out", every: 30, minutes: [0, 30], dept: "Growth and SEO" },
  { id: "watch", name: "Watchtower", job: "Warns the team when a source goes quiet", every: 30, minutes: [0, 30], dept: "Security" },
  // The business departments (worker/departments.ts). They share the quiet quarter hours with the brain.
  { id: "engineer", name: "Engineer", job: "Checks that the site answers, how fast, and what keeps failing", every: 60, minutes: [37], dept: "Engineering" },
  { id: "designer", name: "Designer", job: "Measures what makes the cards look untidy", every: 360, minutes: [37], dept: "Design" },
  { id: "guide", name: "Page Guide", job: "Reads our pages like a search engine and reports changes to the engines that listen", every: 30, minutes: [22, 52], dept: "SEO" },
  { id: "analyst", name: "Analyst", job: "Compares this week with last week and writes the Monday report", every: 60, minutes: [7], dept: "Analysis" },
  { id: "planner", name: "Planner", job: "Looks ahead in the calendar and finds what is missing", every: 360, minutes: [7], dept: "Planning" },
  { id: "partner", name: "Partner Desk", job: "Counts clicks to shops and prepares partners", every: 360, minutes: [7], dept: "Partners" },
  { id: "clerk", name: "Secretary", job: "Guards the deadlines", every: 60, minutes: [7], dept: "Administration" },
  { id: "host", name: "Reception", job: "Watches how long visitors wait for an answer", every: 15, minutes: [7, 22, 37, 52], dept: "Visitor Care" },
  { id: "brain", name: "Office Brain", job: "Checks everything, writes the log, picks priorities", every: 15, minutes: [7, 22, 37, 52], dept: "CEO Office" },
];

// Called at the end of each cron job: one row per machine that just ran.
export async function stamp(env: Env, ...ids: string[]) {
  const t = now();
  await env.DB.batch(ids.map(id => env.DB.prepare("INSERT INTO office_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(`run:${id}`, String(t))));
}

const getState = async (env: Env, k: string) => (await env.DB.prepare("SELECT v FROM office_state WHERE k=?").bind(k).first<{ v: string }>())?.v ?? null;

// The owner's own list. It lives here and not in the page, because the page's code can be read by anybody.
export const JOBS: Job[] = ([
  ["wa-first", "Kirim 5 pilihan pertama ke WhatsApp Channel (kartu Kiriman hari ini di atas)"],
  ["haf-mail", "Baca 2 draft email HAF (Brighton dan Leicester) di Gmail, lalu kirim kalau cocok"],
  ["givefood", "Baca draft email Give Food di Gmail, lalu kirim sendiri"],
  ["beehiiv", "Sebelum 3 Januari: putuskan paket beehiiv, masa cobanya habis", "2027-01-02"],
  ["ico", "Putuskan biaya ICO sebelum email mingguan mulai dikirim"],
  ["webgains", "Tunggu balasan Webgains, atau daftar kalau belum"],
  ["impact", "Daftar Impact kalau sudah siap"],
  ["awin", "Setelah sekitar 30 Januari: kirim ulang pendaftaran Awin", "2027-01-30"],
  ["ticketmaster", "Simpan kunci Ticketmaster di Cloudflare sebagai Secret"],
  ["passkey", "Pastikan passkey aktif di Gmail tim"],
] as [string, string, string?][]).map(([id, text, due]) => ({ id, text, due }));
export const JOB_IDS = JOBS.map(j => j.id);
const setState = (env: Env, k: string, v: string) => env.DB.prepare("INSERT INTO office_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, v).run();
export const isPaused = async (env: Env, id: string) => (await getState(env, `pause:${id}`)) === "1";
export async function setPaused(env: Env, id: string, paused: boolean) {
  if (paused) await setState(env, `pause:${id}`, "1"); else await env.DB.prepare("DELETE FROM office_state WHERE k=?").bind(`pause:${id}`).run();
  await logLine(env, "CEO Office", "info", `${MACHINES.find(m => m.id === id)?.name ?? id} ${paused ? "paused" : "resumed"} by the owner`);
}
export async function setJob(env: Env, id: string, done: boolean) {
  if (!JOB_IDS.includes(id)) return;
  if (done) await setState(env, `job:${id}`, "1"); else await env.DB.prepare("DELETE FROM office_state WHERE k=?").bind(`job:${id}`).run();
}
export async function logLine(env: Env, dept: string, level: string, text: string) {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO office_log (ts,dept,level,text) VALUES (?,?,?,?)").bind(now(), dept, level, text.slice(0, 160)),
    env.DB.prepare("DELETE FROM office_log WHERE id < (SELECT MAX(id) FROM office_log) - 200"),
  ]);
}
// Runs one machine's job unless the owner paused it. A crash is written to the log (and sent to Sentry by the caller) instead of stopping the other machines.
export async function guard(env: Env, id: string, f: () => Promise<unknown>, onErr: (e: unknown) => void) {
  if (await isPaused(env, id)) return;
  try { await f(); await stamp(env, id); } catch (e) {
    onErr(e);
    await logLine(env, "Engineering", "bad", `${MACHINES.find(m => m.id === id)?.name ?? id} crashed: ${String((e as Error)?.message ?? e).slice(0, 90)}`).catch(() => {});
  }
}

/** The business departments, each on its own rhythm. `only` runs one of them now. */
export async function deptTick(env: Env, d: Deps, onErr: (e: unknown) => void, only?: string) {
  const last = new Map(((await env.DB.prepare("SELECT k, v FROM office_state WHERE k LIKE 'run:%'").all<{ k: string; v: string }>()).results ?? []).map(r => [r.k.slice(4), Number(r.v)])), t = now();
  for (const id of Object.keys(DEPTS)) {
    const m = MACHINES.find(x => x.id === id)!;
    if (only ? only !== id : t - (last.get(id) ?? 0) < m.every * 60 - 180) continue;
    if (only) { await runDept(env, id, d); await stamp(env, id); } else await guard(env, id, () => runDept(env, id, d), onErr);
  }
}

// Push to the owner's own devices (the ones added on the Office page). Dead devices are removed.
export async function pushAdmin(env: Env, title: string, body: string, url = "/office", tag = "r4l-office") {
  if (!env.VAPID_PUBLIC || !env.VAPID_PRIVATE) return { sent: 0, devices: 0 };
  const rows = (await env.DB.prepare("SELECT endpoint,p256dh,auth FROM office_push").all<{ endpoint: string; p256dh: string; auth: string }>()).results ?? [];
  let sent = 0;
  for (const r of rows) {
    const sub: PushSubscription = { endpoint: r.endpoint, expirationTime: null, keys: { p256dh: r.p256dh, auth: r.auth } };
    try {
      const payload = await buildPushPayload({ data: JSON.stringify({ title, body, url, tag }), options: { ttl: 6 * 3600, urgency: "normal" } }, sub,
        { subject: env.VAPID_SUBJECT || "mailto:hello@radar4life.com", publicKey: env.VAPID_PUBLIC, privateKey: env.VAPID_PRIVATE });
      const res = await fetch(r.endpoint, payload as RequestInit);
      if (res.status === 404 || res.status === 410) await env.DB.prepare("DELETE FROM office_push WHERE endpoint=?").bind(r.endpoint).run();
      else if (res.status >= 200 && res.status < 300) sent++;
    } catch { /* one bad device must not stop the rest */ }
  }
  return { sent, devices: rows.length };
}
export async function addPushDevice(env: Env, endpoint: string, p256dh: string, auth: string) {
  if (!/^https:\/\/[^\s]{10,600}$/.test(endpoint) || !p256dh || !auth) return false;
  const n = (await env.DB.prepare("SELECT COUNT(*) n FROM office_push").first<{ n: number }>())?.n ?? 0;
  if (n >= 5) await env.DB.prepare("DELETE FROM office_push WHERE endpoint IN (SELECT endpoint FROM office_push ORDER BY created_at LIMIT 1)").run();
  await env.DB.prepare("INSERT INTO office_push (endpoint,p256dh,auth,created_at) VALUES (?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh, auth=excluded.auth").bind(endpoint, p256dh.slice(0, 200), auth.slice(0, 100), now()).run();
  return true;
}
export const removePushDevice = (env: Env, endpoint: string) => env.DB.prepare("DELETE FROM office_push WHERE endpoint=?").bind(endpoint).run();

type Ev = { key: string; dept: string; level: "ok" | "warn" | "bad" | "info"; text: string } | { key: string; clear: true; dept: string; okText: string };

// The heavy numbers (scans of the offers table, the run log, the fuel table) are measured once in a while and stored as one small row.
// Everything the Office page asks for between measurements is a handful of tiny reads, so an open page can never use up the database's daily allowance.
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Snap = { at: number; health: Awaited<ReturnType<typeof sourceHealth>>; runs: { source: string; ran_at: number; error: string | null }[]; history: Record<string, Row[]>; curated: { n: number; soon: number }; hidden: number; stations: number; withE10: number; withB7: number; ends?: Row[]; checks?: Row; look?: Row[] };
async function snapshot(env: Env, max = 1500): Promise<Snap> {
  const t = now();
  const cached = await getState(env, "snap");
  if (cached) { const c = JSON.parse(cached) as Snap; if (t - c.at < max) return c; }
  const [health, runs, curated, hist, hidden, fuelMax, counts, ends, checks, look] = await Promise.all([
    sourceHealth(env),
    env.DB.prepare("SELECT source, ran_at, error FROM source_runs WHERE id IN (SELECT MAX(id) FROM source_runs GROUP BY source)").all<{ source: string; ran_at: number; error: string | null }>(),
    env.DB.prepare("SELECT COUNT(*) n, SUM(end_at < ?) soon FROM items WHERE hidden=0 AND end_at>? AND source='curated'").bind(t + 3 * 86400, t).first<{ n: number; soon: number | null }>(),
    env.DB.prepare("SELECT source, ran_at, fetched, saved, error FROM source_runs ORDER BY id DESC LIMIT 60").all<Row>(),
    env.DB.prepare("SELECT COUNT(*) n FROM items WHERE hidden=1").first<{ n: number }>(),
    env.DB.prepare("SELECT MAX(rowid) n FROM fuel_station").first<{ n: number | null }>().catch(() => null),
    env.DB.prepare("SELECT v FROM fuel_state WHERE k='counts'").first<{ v: string }>().catch(() => null),
    env.DB.prepare("SELECT id, title, place_name place, end_at \"end\" FROM items WHERE source='curated' AND hidden=0 AND end_at>? AND end_at<? ORDER BY end_at LIMIT 20").bind(t, t + 3 * 86400).all<Row>(),
    env.DB.prepare("SELECT COUNT(*) n, SUM(verdict='seen') seen, SUM(verdict='unreadable') blind, SUM(verdict IN ('missing','gone')) other, MAX(at) at FROM offer_check c JOIN items i ON i.id=c.item_id WHERE i.hidden IN (0,4) AND i.end_at>?").bind(t).first<Row>().catch(() => null),
    env.DB.prepare("SELECT i.id, i.title, i.place_name place, i.source_url url, i.hidden, c.verdict, c.note FROM offer_check c JOIN items i ON i.id=c.item_id WHERE c.verdict IN ('missing','gone') AND i.hidden IN (0,4) AND i.end_at>? ORDER BY i.hidden DESC, c.bad DESC, c.at DESC LIMIT 15").bind(t).all<Row>().catch(() => ({ results: [] as Row[] })),
  ]);
  // Chain offers that go quiet soon because nobody read the page again (robots are turned away there).
  const quietSoon = goingQuiet(t, await chainMarks(env));
  const history: Record<string, Row[]> = {};
  for (const r of hist.results ?? []) { const id = MACHINE_OF(String(r.source)); const a = (history[id] ??= []); if (a.length < 5) a.push({ source: r.source, ranAt: r.ran_at, fetched: r.fetched, saved: r.saved, error: r.error ? String(r.error).slice(0, 70) : null }); }
  const c = counts ? (JSON.parse(counts.v) as { e10: number; b7: number }) : { e10: 0, b7: 0 };
  const snap: Snap = { at: t, health, runs: runs.results ?? [], history, curated: { n: curated?.n ?? 0, soon: (curated?.soon ?? 0) + quietSoon.length }, hidden: hidden?.n ?? 0, stations: fuelMax?.n ?? 0, withE10: c.e10, withB7: c.b7, ends: [...quietSoon.map(o => ({ id: branchItemId(o.no, 0), title: o.title, place: CHAINS.find(c => c.key === o.chain)?.name ?? o.chain, end: o.endAt })), ...(ends.results ?? [])], checks: checks ?? undefined, look: look.results ?? [] };
  await setState(env, "snap", JSON.stringify(snap));
  return snap;
}

export async function officeTick(env: Env) {
  const t = now();
  const [snap, pending, phase, fullAt, known] = await Promise.all([
    snapshot(env, 1500),
    env.DB.prepare("SELECT COUNT(*) n FROM submissions WHERE status='pending'").first<{ n: number }>(),
    env.DB.prepare("SELECT v FROM fuel_state WHERE k='phase'").first<{ v: string }>().catch(() => null),
    env.DB.prepare("SELECT v FROM fuel_state WHERE k='last_full'").first<{ v: string }>().catch(() => null),
    env.DB.prepare("SELECT k, v FROM office_state WHERE k LIKE 'ev:%' OR k='total'").all<{ k: string; v: string }>(),
  ]);
  const health = snap.health, runs = { results: snap.runs }, curated = { soon: snap.curated.soon }, fuel = { n: snap.stations };
  const have = new Map((known.results ?? []).map(r => [r.k, r.v]));
  const evs: Ev[] = [];
  for (const r of runs.results ?? []) {
    const bad = r.error && !r.error.includes("429") && t - r.ran_at < 6 * 3600;
    evs.push(bad ? { key: `src:${r.source}`, dept: "Data Sources", level: "bad", text: `${r.source} failed: ${r.error!.slice(0, 70)}` } : { key: `src:${r.source}`, clear: true, dept: "Data Sources", okText: `${r.source} is running cleanly again` });
  }
  const quiet = health.filter(h => h.source !== "manual").filter(h => h.lastCleanRunAgoHours === null || h.lastCleanRunAgoHours > 3).map(h => h.source);
  evs.push(quiet.length ? { key: "quality:quiet", dept: "Quality", level: "bad", text: `Quiet sources: ${quiet.join(", ")}` } : { key: "quality:quiet", clear: true, dept: "Quality", okText: "All sources are reporting again" });
  const soon = curated?.soon ?? 0;
  evs.push(soon > 0 ? { key: "research:expiring", dept: "Research and Verification", level: "warn", text: `${soon} curated offers expire within 3 days and need a re-check` } : { key: "research:expiring", clear: true, dept: "Research and Verification", okText: "Curated offers are freshly checked" });
  const p = pending?.n ?? 0;
  evs.push(p > 0 ? { key: "community:pending", dept: "Community", level: "warn", text: `${p} submissions are waiting for review` } : { key: "community:pending", clear: true, dept: "Community", okText: "No submissions waiting" });
  const n = fuel?.n ?? 0, bucket = Math.floor(n / 1000) * 1000;
  if (phase?.v) evs.push({ key: "fuel:state", dept: "Data Sources", level: "warn", text: n ? `Fuel load in progress: over ${bucket.toLocaleString("en-GB")} stations so far` : "Fuel load starting" });
  else if (fullAt?.v && n > 0) evs.push({ key: "fuel:state", dept: "Data Sources", level: "ok", text: `Fuel prices are live for over ${bucket.toLocaleString("en-GB")} stations` });
  const total = health.reduce((a, h) => a + h.live, 0), tb = Math.floor(total / 25) * 25;
  const prev = parseInt(have.get("total") ?? "0", 10);
  if (prev > 100 && total < prev * 0.75) evs.push({ key: "quality:drop", dept: "Quality", level: "warn", text: `Live offers dropped from about ${prev} to ${total}` });
  else evs.push({ key: "quality:drop", clear: true, dept: "Quality", okText: "Live offer count is stable again" });
  if (tb !== prev) await env.DB.prepare("INSERT INTO office_state (k,v) VALUES ('total',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(String(tb)).run();

  const writes: D1PreparedStatement[] = [], alerts: string[] = [];
  for (const e of evs) {
    const cur = have.get(`ev:${e.key}`) ?? null;
    if ("clear" in e) {
      if (cur) { writes.push(env.DB.prepare("DELETE FROM office_state WHERE k=?").bind(`ev:${e.key}`), env.DB.prepare("INSERT INTO office_log (ts,dept,level,text) VALUES (?,?,'ok',?)").bind(t, e.dept, e.okText)); }
    } else {
      const v = `${e.level}|${e.text}`;
      if (cur !== v && e.level === "bad" && !cur?.startsWith("bad|")) alerts.push(e.text);
      if (cur !== v) writes.push(env.DB.prepare("INSERT INTO office_state (k,v) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(`ev:${e.key}`, v), env.DB.prepare("INSERT INTO office_log (ts,dept,level,text) VALUES (?,?,?,?)").bind(t, e.dept, e.level, e.text));
    }
  }
  if (writes.length) {
    writes.push(env.DB.prepare("DELETE FROM office_log WHERE id < (SELECT MAX(id) FROM office_log) - 200"));
    await env.DB.batch(writes);
  }
  // New red problems reach the owner's phone. A problem that stays red does not ring again.
  for (const a of alerts.slice(0, 2)) await pushAdmin(env, "Ada masalah di Radar4Life", a).catch(() => {});
  // One short morning summary a day, after 07:00 London time.
  const ldn = (o: Intl.DateTimeFormatOptions, l = "en-GB") => new Intl.DateTimeFormat(l, { timeZone: "Europe/London", ...o }).format(new Date());
  const today = ldn({}, "en-CA"), hour = Number(ldn({ hour: "2-digit", hour12: false }));
  if (hour >= 7 && hour < 12 && (await getState(env, "summary")) !== today) {
    const bad = evs.filter(e => !("clear" in e) && e.level === "bad").length;
    const r = await pushAdmin(env, "Radar Pagi", `${total} penawaran aktif, ${p + (!(await isPaused(env, "editor")) ? 0 : (await env.DB.prepare("SELECT COUNT(*) n FROM finds WHERE status='new'").first<{ n: number }>().catch(() => null))?.n ?? 0)} menunggu kamu, ${bad} masalah.${(await env.DB.prepare("SELECT 1 x FROM air_day WHERE day=?").bind(today).first().catch(() => null)) ? " 5 pilihan hari ini siap dikirim di Office." : ""}${await deptReports(env).then(r => (r.steps[0] ? ` Mulai dari: ${r.steps[0].title}.` : "")).catch(() => "")}`).catch(() => ({ devices: 0 }));
    if (r.devices > 0) await setState(env, "summary", today);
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

// Everything the Office page shows. Public numbers are the same ones the radar already shows; private counts need the admin token.
export async function officeFeed(env: Env, admin: boolean) {
  const t = now(), d7 = new Date(Date.now() - 7 * 86400e3).toISOString().slice(0, 10);
  const one = async (sql: string, ...a: unknown[]) => (await env.DB.prepare(sql).bind(...a).first<Row>()) ?? {};
  const [snap, fuelRun, fuelState, stamps, log, active] = await Promise.all([
    snapshot(env, 1500),
    one("SELECT ran_at, fetched, saved, skipped, error FROM source_runs WHERE source='fuel' ORDER BY id DESC LIMIT 1"),
    one("SELECT v FROM fuel_state WHERE k='phase'").catch(() => ({} as Row)),
    env.DB.prepare("SELECT k, v FROM office_state WHERE k LIKE 'run:%'").all<Row>(),
    env.DB.prepare("SELECT ts, dept, level, text FROM office_log ORDER BY id DESC LIMIT 30").all<Row>(),
    env.DB.prepare("SELECT k, v FROM office_state WHERE k LIKE 'ev:%' OR k LIKE 'pause:%'").all<Row>(),
  ]);
  const health = snap.health, runs = { results: snap.runs as Row[] };
  const last = new Map((stamps.results ?? []).map(r => [String(r.k).slice(4), parseInt(r.v, 10)]));
  last.set("pump", Math.max(fuelRun.ran_at ?? 0, last.get("pump") ?? 0) || 0);
  for (const r of runs.results ?? []) {
    const id = MACHINE_OF(r.source);
    if (id !== "pump") last.set(id, Math.max(last.get(id) ?? 0, r.ran_at));
  }
  const paused = new Set((active.results ?? []).filter(r => String(r.k).startsWith("pause:")).map(r => String(r.k).slice(6)));
  const machines = MACHINES.map(m => {
    const l = last.get(m.id) || null, age = l ? t - l : null;
    return { id: m.id, name: m.name, job: m.job, dept: m.dept, everyMinutes: m.every, lastRunAt: l, nextRunAt: nextRun(m.minutes, m.every > 60 && l ? Math.max(t, l + m.every * 60 - 300) : t), paused: paused.has(m.id), state: paused.has(m.id) ? "paused" : age === null ? "waiting" : age < Math.min(m.every * 60 * 0.5, 900) ? "working" : age < m.every * 60 * 1.7 ? "idle" : "late" };
  });
  const priorities = (active.results ?? []).filter(r => String(r.k).startsWith("ev:")).map(r => ({ key: String(r.k).slice(3), parts: String(r.v).split("|") })).map(({ key, parts: [level, ...rest] }) => ({ key, level, text: rest.join("|") })).sort((a, b) => (a.level === "bad" ? 0 : 1) - (b.level === "bad" ? 0 : 1)).slice(0, 4);
  const out: Row = {
    history: snap.history,
    at: t, health, machines, priorities, log: log.results ?? [], admin,
    fuel: { stations: snap.stations, withE10: snap.withE10, withB7: snap.withB7, loading: !!fuelState.v, lastRunAt: fuelRun.ran_at ?? null, lastError: fuelRun.error ?? null },
    research: { curatedLive: snap.curated.n, curatedExpiringIn3Days: snap.curated.soon },
    runs: runs.results ?? [],
  };
  if (admin) {
    const [pending, reports, hidden, subs, push, hits, outs] = await Promise.all([
      one("SELECT COUNT(*) n FROM submissions WHERE status='pending'"),
      one("SELECT COUNT(*) n FROM reports WHERE created_at>?", t - 7 * 86400),
      Promise.resolve({ n: snap.hidden } as Row),
      one("SELECT COUNT(*) n FROM subscribers"),
      one("SELECT COUNT(*) n FROM push_subs"),
      env.DB.prepare("SELECT path, SUM(n) n FROM hits WHERE day>=? GROUP BY path ORDER BY n DESC LIMIT 5").bind(d7).all<Row>(),
      env.DB.prepare("SELECT source, SUM(n) n FROM outs WHERE day>=? GROUP BY source ORDER BY n DESC LIMIT 5").bind(d7).all<Row>(),
    ]);
    const [jobs, trend, devices, errs, misses, confirmsN] = await Promise.all([
      env.DB.prepare("SELECT k FROM office_state WHERE k LIKE 'job:%'").all<Row>(),
      env.DB.prepare("SELECT day, SUM(n) n FROM hits WHERE day>=? GROUP BY day ORDER BY day").bind(d7).all<Row>(),
      one("SELECT COUNT(*) n FROM office_push"),
      env.DB.prepare("SELECT ts, text FROM office_log WHERE dept='Engineering' ORDER BY id DESC LIMIT 5").all<Row>(),
      env.DB.prepare("SELECT q, SUM(n) n FROM misses WHERE day>=? GROUP BY q ORDER BY n DESC LIMIT 8").bind(d7).all<Row>(),
      one("SELECT COUNT(*) n FROM confirms WHERE created_at>?", t - 7 * 86400),
    ]);
    // What the building shows inside: two weeks of visits, where people come from, what the Feed heard, and the offers that run out first.
    const d14 = new Date(Date.now() - 13 * 86400e3).toISOString().slice(0, 10), week = weekKey(t);
    const [visits, from, talk, poll, likes, shops] = await Promise.all([
      env.DB.prepare("SELECT day, SUM(n) n FROM hits WHERE day>=? GROUP BY day ORDER BY day").bind(d14).all<Row>(),
      env.DB.prepare("SELECT src, SUM(n) n FROM visits_from WHERE day>=? GROUP BY src ORDER BY n DESC LIMIT 6").bind(d14).all<Row>(),
      one("SELECT SUM(status='pending') wait, SUM(status='approved' AND hidden=0) shown FROM feed_comments"),
      env.DB.prepare("SELECT v, COUNT(*) n FROM feed_votes WHERE post_key=? GROUP BY v").bind(`poll:${week}`).all<Row>(),
      one("SELECT SUM(v=1) up FROM heat"),
      one("SELECT COUNT(*) n FROM business_posts WHERE status='pending'"),
    ]);
    out.finds = ((await env.DB.prepare("SELECT id, shop, url, line, figure FROM finds WHERE status='new' LIMIT 40").all<Row>().catch(() => ({ results: [] as Row[] }))).results ?? [])
      .sort((a, b) => strength(b as never) - strength(a as never));
    out.autoEdit = !(await isPaused(env, "editor")); out.edited = JSON.parse((await getState(env, "editor")) ?? "[]");
    const day = (k: number) => new Date(Date.now() - k * 86400e3).toISOString().slice(0, 10), of = new Map((visits.results ?? []).map(r => [String(r.day), Number(r.n)]));
    out.visits = Array.from({ length: 14 }, (_, k) => ({ day: day(13 - k), n: of.get(day(13 - k)) ?? 0 }));
    out.from = from.results ?? [];
    out.feed = { waiting: Number(talk.wait ?? 0), shown: Number(talk.shown ?? 0), likes: Number(likes.up ?? 0), question: askOf(week), answers: answersOf(week).map((a, k) => ({ a, n: Number((poll.results ?? []).find(r => Number(r.v) === k + 1)?.n ?? 0) })) };
    out.shopsWaiting = Number(shops.n ?? 0);
    out.checks = snap.checks; out.look = snap.look ?? [];
    out.expiring = (snap.ends ?? []).filter(r => r.end > t);
    out.misses = misses.results ?? [];
    out.confirmsLast7Days = confirmsN.n ?? 0;
    const ticked = new Set((jobs.results ?? []).map(r => String(r.k).slice(4)));
    out.jobs = JOBS.map(j => ({ ...j, done: ticked.has(j.id) }));
    Object.assign(out, await deptReports(env).catch(() => ({ depts: {}, steps: [], week: null, off: [] })));
    out.trend = (trend.results ?? []).map(r => ({ day: r.day, n: r.n }));
    out.pushDevices = devices.n ?? 0;
    out.pushReady = !!env.VAPID_PUBLIC && !!env.VAPID_PRIVATE;
    out.errors = errs.results ?? [];
    out.community = { pendingSubmissions: pending.n ?? 0, reportsLast7Days: reports.n ?? 0, hiddenItems: hidden.n ?? 0 };
    out.growth = { subscribers: subs.n ?? 0, pushSubscribers: push.n ?? 0, viewsLast7Days: (hits.results ?? []).reduce((a, r) => a + (r.n as number), 0), topPages: hits.results ?? [] };
    out.revenue = { outboundClicksLast7Days: outs.results ?? [] };
  }
  return out;
}
