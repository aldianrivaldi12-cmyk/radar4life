import { type Env, now } from "./index";
import { CHAINS, KIDS_NOT_AT, type Chain, type LiveOffer, BASE, branchItemId, liveOffers, type Marks, readBranchItemId } from "./chains";
import { BOXES, boxOf, openBoxes } from "./ukgrid.ts";
export { BOXES };

/* Where the branches are: OpenStreetMap, one chain at a time, kept in D1 and read again once a month (the public Overpass servers ask for light use). */
export const BRANCH_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS branches (id INTEGER PRIMARY KEY AUTOINCREMENT, osm TEXT NOT NULL UNIQUE, chain TEXT NOT NULL, name TEXT NOT NULL, area TEXT NOT NULL, postcode TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, hours TEXT, seen INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_branches_place ON branches (lat, lng)`,
  `CREATE TABLE IF NOT EXISTS branch_sync (chain TEXT PRIMARY KEY, at INTEGER NOT NULL, tried INTEGER NOT NULL, n INTEGER NOT NULL, error TEXT)`,
  // A chain too big for one question is read box by box over several runs; `round` is when this reading began, `done` the boxes that are in.
  `CREATE TABLE IF NOT EXISTS branch_round (chain TEXT PRIMARY KEY, round INTEGER NOT NULL, done TEXT NOT NULL)`,
];
const UA = "Radar4Life/1.0 (hello@radar4life.com)";
// The Britain and Ireland server first (small and quick), then the main one, which is often full. private.coffee answers with an error page since the autumn of 2026.
const ENDPOINTS = ["https://overpass.atownsend.org.uk/api/interpreter", "https://overpass-api.de/api/interpreter"];
const MONTH = 30 * 86400, RETRY = 25 * 60;
const PER_RUN = 9; // boxes in one run
const clean = (v: unknown, n = 80) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

/** A rough outline is enough: Great Britain, and Northern Ireland without Donegal and the counties south of the border. */
export const inUk = (lat: number, lng: number) => lat > 49.8 && lat < 60.95 && lng < 1.85 && (lng > -5.35 || (lat > 55.3 && lng > -8.7) || (lat < 52.2 && lng > -6.5 && lat < 50.4) || (lat > 54.03 && lng > -8.2 && !(lat > 54.7 && lng < -7.45) && !(lat < 54.12 && lng < -6.4)));
export type BranchRow = { osm: string; name: string; area: string; postcode: string; lat: number; lng: number; hours: string | null };
export function toBranch(el: any, c: Chain): BranchRow | null {
  const t = el?.tags ?? {}, lat = Number(el?.lat ?? el?.center?.lat), lng = Number(el?.lon ?? el?.center?.lon);
  if (!inUk(lat, lng) || (t["addr:country"] && !/^(GB|UK)$/i.test(t["addr:country"]))) return null;
  if (Object.keys(t).some(k => /^(disused|abandoned|was|demolished|closed)(:|$)/.test(k)) || /closed|former/i.test(clean(t.name))) return null;
  const street = clean(t["addr:street"]) || clean(t["addr:place"]) || clean(t.branch), town = clean(t["addr:city"]) || clean(t["addr:town"]) || clean(t["addr:suburb"]);
  // A pub keeps its own name ("The Mill, Hungry Horse"); a shop is known by the chain and the street.
  const own = clean(t.name), named = c.key === "hungryhorse" || c.key === "sizzling" ? (own && own.toLowerCase() !== c.name.toLowerCase() ? `${own} (${c.name})` : c.name) : c.name;
  return { osm: `${el.type}/${el.id}`, name: named, area: [street, town].filter((x, i, a) => x && a.indexOf(x) === i).join(", ").slice(0, 90), postcode: clean(t["addr:postcode"], 10).toUpperCase(), lat, lng, hours: clean(t.opening_hours, 250) || null };
}
/** A shop drawn as a building and again as a point is one branch. */
export function oneEach(rows: BranchRow[]): BranchRow[] {
  const kept: BranchRow[] = [], cells = new Map<string, BranchRow[]>();
  for (const r of rows.sort((a, b) => Number(!!b.hours) - Number(!!a.hours) || Number(!!b.area) - Number(!!a.area))) {
    const la = Math.round(r.lat * 500), ln = Math.round(r.lng * 500); let twin = false;
    for (let i = -1; i <= 1 && !twin; i++) for (let j = -1; j <= 1 && !twin; j++) twin = (cells.get(`${la + i},${ln + j}`) ?? []).some(k => Math.hypot((k.lat - r.lat) * 111_320, (k.lng - r.lng) * 65_000) < 60);
    if (twin) continue;
    kept.push(r); const k = `${la},${ln}`; cells.set(k, [...(cells.get(k) ?? []), r]);
  }
  return kept;
}

async function askMap(env: Env, c: Chain, box: readonly number[] = [49.8, -8.7, 60.95, 1.85], emptyOk = false): Promise<any[]> {
  const q = `[out:json][timeout:${emptyOk ? 25 : 60}][bbox:${box.join(",")}];(${c.osm.map(f => `${f};`).join("")});out center tags;`;
  const why: string[] = [];
  for (const url of env.OVERPASS_URL ? env.OVERPASS_URL.split(",") : ENDPOINTS) {
    const who = url.split("/")[2].replace(/^overpass[.-]/, "").slice(0, 14), no = (x: string) => { why.push(`${who}: ${x}`); };
    try {
      const r = await fetch(url, { method: "POST", headers: { "user-agent": UA, "content-type": "application/x-www-form-urlencoded" }, body: "data=" + encodeURIComponent(q), signal: AbortSignal.timeout(emptyOk ? 32_000 : 75_000) });
      if (!r.ok) { no(`HTTP ${r.status}`); continue; }
      const text = await r.text();
      if (!text.trimStart().startsWith("{")) { no("error page: " + text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(-60)); continue; } // some servers say 200 and send an error page
      const d = JSON.parse(text) as any;
      if (!Array.isArray(d?.elements) || d.remark) { no(String(d?.remark ?? "unreadable").slice(0, 60)); continue; }
      if (d.elements.length || emptyOk) return d.elements;
      no("0 found");
    } catch (e) { no((e instanceof Error ? e.message : String(e)).slice(0, 60)); }
  }
  throw new Error(why.join(" | "));
}

const saveRows = async (env: Env, chain: string, rows: BranchRow[], seen: number) => {
  for (let i = 0; i < rows.length; i += 300) {
    await env.DB.prepare(`INSERT INTO branches (osm,chain,name,area,postcode,lat,lng,hours,seen)
          SELECT json_extract(value,'$.osm'), ?1, json_extract(value,'$.name'), json_extract(value,'$.area'), json_extract(value,'$.postcode'), json_extract(value,'$.lat'), json_extract(value,'$.lng'), json_extract(value,'$.hours'), ?2 FROM json_each(?3) WHERE true
          ON CONFLICT(osm) DO UPDATE SET chain=excluded.chain, name=excluded.name, area=excluded.area, postcode=excluded.postcode, lat=excluded.lat, lng=excluded.lng, hours=excluded.hours, seen=excluded.seen`).bind(chain, seen, JSON.stringify(rows.slice(i, i + 300))).run();
  }
};
/** One run's worth of boxes for a big chain. True when the whole country is in. Two failures in a row end the run: the server is busy. */
async function readBoxes(env: Env, c: Chain, t: number): Promise<{ all: boolean; n: number; error: string | null }> {
  const held = await env.DB.prepare("SELECT round, done FROM branch_round WHERE chain=?").bind(c.key).first<{ round: number; done: string }>();
  const fresh = !held || held.round < t - 5 * 86400, round = fresh ? t : held.round, done = new Set<string>(fresh ? [] : held.done.split(",").filter(Boolean));
  const keep = () => env.DB.prepare("INSERT OR REPLACE INTO branch_round (chain,round,done) VALUES (?,?,?)").bind(c.key, round, [...done].join(",")).run();
  const until = Date.now() + 150_000; // a run also has other work to do
  let bad = 0, error: string | null = null;
  for (const k of openBoxes(done).slice(0, PER_RUN)) {
    if (Date.now() > until) break;
    try {
      await saveRows(env, c.key, oneEach((await askMap(env, c, boxOf(k), true)).map(el => toBranch(el, c)).filter((x): x is BranchRow => !!x)), round);
      done.add(k); bad = 0;
      await keep();
    } catch (e) {
      error = `box ${k}: ${e instanceof Error ? e.message : String(e)}`.slice(0, 260);
      // Too slow is a matter of size: next time in four pieces. A refusal is not: then the server is busy and we come back later.
      if (/timed out|timeout|aborted/i.test(error) && k.split(".").length < 3) { done.add("!" + k); await keep(); }
      if (++bad >= 2) break;
    }
  }
  const n = (await env.DB.prepare("SELECT COUNT(*) AS n FROM branches WHERE chain=? AND seen>=?").bind(c.key, round).first<{ n: number }>())?.n ?? 0, rest = openBoxes(done).length, all = rest === 0;
  if (all) { await env.DB.batch([env.DB.prepare("DELETE FROM branches WHERE chain=? AND seen<?").bind(c.key, round), env.DB.prepare("DELETE FROM branch_round WHERE chain=?").bind(c.key)]); }
  return { all, n, error: all ? null : error ?? `${rest} boxes to go` };
}

/** Reads the branches of the chains that are due, `n` at a time. */
export async function syncBranches(env: Env, n = 2): Promise<{ chain: string; n: number; error?: string }[]> {
  const t = now(), out: { chain: string; n: number; error?: string }[] = [];
  const done = new Map(((await env.DB.prepare("SELECT chain, at, tried, n FROM branch_sync").all<{ chain: string; at: number; tried: number; n: number }>()).results ?? []).map(r => [r.chain, r]));
  const due = CHAINS.filter(c => { const s = done.get(c.key); return !s || (s.at < t - MONTH && s.tried < t - RETRY); }).sort((a, b) => (done.get(a.key)?.tried ?? 0) - (done.get(b.key)?.tried ?? 0)).slice(0, n);
  for (const c of due) {
    const was = done.get(c.key);
    try {
      if (c.big) {
        const r = await readBoxes(env, c, t);
        if (r.all && !r.n) throw new Error("no usable branches");
        // `n` stays 0 until the whole country is in, so a half list never says "none near you" or names a branch that is not the nearest.
        await env.DB.prepare("INSERT OR REPLACE INTO branch_sync (chain,at,tried,n,error) VALUES (?,?,?,?,?)").bind(c.key, r.all ? t : was?.at ?? 0, t, r.all ? r.n : was?.n ?? 0, r.error).run();
        out.push({ chain: c.key, n: r.n, error: r.error ?? undefined });
        continue;
      }
      const rows = oneEach((await askMap(env, c)).map(el => toBranch(el, c)).filter((x): x is BranchRow => !!x));
      if (!rows.length) throw new Error("no usable branches");
      await saveRows(env, c.key, rows, t);
      // Far fewer than last month means a half answer: then nothing is taken away.
      if (rows.length >= (was?.n ?? 0) * 0.7) await env.DB.prepare("DELETE FROM branches WHERE chain=? AND seen<?").bind(c.key, t).run();
      await env.DB.prepare("INSERT OR REPLACE INTO branch_sync (chain,at,tried,n,error) VALUES (?,?,?,?,NULL)").bind(c.key, t, t, rows.length).run();
      out.push({ chain: c.key, n: rows.length });
    } catch (e) {
      const error = (e instanceof Error ? e.message : String(e)).slice(0, 260);
      await env.DB.prepare("INSERT OR REPLACE INTO branch_sync (chain,at,tried,n,error) VALUES (?,?,?,?,?)").bind(c.key, was?.at ?? 0, t, was?.n ?? 0, error).run();
      out.push({ chain: c.key, n: 0, error });
    }
  }
  return out;
}

/** What the checker saw on the chains' own pages (offer_check, branch 0 = the offer itself). Without the table: the dates in the code. */
export async function chainMarks(env: Env): Promise<Marks> {
  const rows = (await env.DB.prepare("SELECT item_id, ok_at, bad FROM offer_check WHERE item_id>?").bind(BASE).all<{ item_id: number; ok_at: number | null; bad: number }>().catch(() => null))?.results ?? [];
  return new Map(rows.flatMap(r => { const x = readBranchItemId(r.item_id); return x ? [[x.no, { okAt: r.ok_at, bad: r.bad }] as const] : []; }));
}

/** Branches the company itself leaves out of the offer (Showcase Derby has its own prices). */
type Point = { lat: number; lng: number };
const within = (spots: [number, number, number][] | undefined, b: Point) => (spots ?? []).some(([la, ln, km]) => Math.hypot((b.lat - la) * 111.3, (b.lng - ln) * 111.3 * Math.cos((la * Math.PI) / 180)) <= km);
const leftOut = (o: LiveOffer, b: Point) => within(o.notNear, b);

type Stored = BranchRow & { id: number; chain: string };
type Box = { minLat: number; maxLat: number; minLng: number; maxLng: number };
const asItem = (b: Stored, o: LiveOffer) => {
  const c = CHAINS.find(x => x.key === b.chain)!;
  return {
    id: branchItemId(o.no, b.id), type: o.kind, category: c.category, title: o.title, place_name: b.area ? `${b.name}, ${b.area}` : b.name, postcode: b.postcode || "-", lat: b.lat, lng: b.lng,
    start_at: o.startAt, end_at: o.endAt, official_end_at: o.officialEndAt, value_label: o.label, saving_pence: 0, source: "curated", source_url: o.url, website: c.site,
    hours: b.hours, checked_at: o.checkedAt, created_at: o.checkedAt, online: 0, sponsored: 0, hidden: 0, report_count: 0, chain: b.chain, img: null as string | null,
  };
};
export type BranchItem = ReturnType<typeof asItem>;

/** The nearest branch of each chain inside the box, with what runs there now. Chains we already list by hand here (`taken` place names) are left out. */
export async function nearBranches(env: Env, box: Box, taken: string[], maxReports: number): Promise<BranchItem[]> {
  const offers = liveOffers(now(), await chainMarks(env));
  if (!offers.length) return [];
  const lat = (box.minLat + box.maxLat) / 2, lng = (box.minLng + box.maxLng) / 2, k = Math.cos((lat * Math.PI) / 180) ** 2;
  const rows = (await env.DB.prepare(`SELECT id, osm, chain, name, area, postcode, lat, lng, hours, MIN((lat-?1)*(lat-?1)+(lng-?2)*(lng-?2)*?3) AS d FROM branches WHERE lat BETWEEN ?4 AND ?5 AND lng BETWEEN ?6 AND ?7 AND chain IN (SELECT chain FROM branch_sync WHERE n>0) GROUP BY chain`)
    .bind(lat, lng, k, box.minLat, box.maxLat, box.minLng, box.maxLng).all<Stored>()).results ?? [];
  const others: BranchItem[] = [];
  const held = taken.map(x => x.toLowerCase());
  // The nearest branch may be one the company leaves out: then the next one that does take part is used.
  for (const o of offers.filter(x => x.notNear)) {
    const near = rows.find(b => b.chain === o.chain);
    if (!near || !leftOut(o, near)) continue;
    const all = (await env.DB.prepare("SELECT id, osm, chain, name, area, postcode, lat, lng, hours FROM branches WHERE chain=?1 AND lat BETWEEN ?2 AND ?3 AND lng BETWEEN ?4 AND ?5 ORDER BY (lat-?6)*(lat-?6)+(lng-?7)*(lng-?7)*?8 LIMIT 60").bind(o.chain, box.minLat, box.maxLat, box.minLng, box.maxLng, lat, lng, k).all<Stored>()).results ?? [];
    const next = all.find(b => !leftOut(o, b));
    if (next) others.push(asItem(next, o));
  }
  const items = rows.filter(b => { const n = CHAINS.find(c => c.key === b.chain)?.name.toLowerCase(); return n && !held.some(h => h.startsWith(n)); })
    .flatMap(b => offers.filter(o => o.chain === b.chain && !leftOut(o, b)).map(o => asItem(b, o)));
  const free = (i: BranchItem) => { const n = CHAINS.find(c => c.key === i.chain)!.name.toLowerCase(); return !held.some(h => h.startsWith(n)); };
  return dropReported(env, [...items, ...others.filter(free)], maxReports);
}

export type Nearest = { area: string; postcode: string; lat: number; lng: number; miles: number };
export const KIDS_MILES = 15;
/** For the kids page: the nearest branch of each chain within 15 miles. `known` are the chains whose branches we hold, so "none near" can be told from "we do not know". */
export async function nearestBranches(env: Env, chains: string[], lat: number, lng: number): Promise<{ known: string[]; near: Record<string, Nearest> }> {
  const inList = JSON.stringify(chains), dLat = KIDS_MILES / 69, dLng = KIDS_MILES / (69 * Math.max(Math.cos((lat * Math.PI) / 180), 0.2));
  const [sync, found] = await Promise.all([
    env.DB.prepare("SELECT chain FROM branch_sync WHERE n>0 AND chain IN (SELECT value FROM json_each(?))").bind(inList).all<{ chain: string }>(),
    env.DB.prepare("SELECT chain, area, postcode, lat, lng FROM branches WHERE lat BETWEEN ?1 AND ?2 AND lng BETWEEN ?3 AND ?4 AND chain IN (SELECT value FROM json_each(?5)) AND chain IN (SELECT chain FROM branch_sync WHERE n>0)").bind(lat - dLat, lat + dLat, lng - dLng, lng + dLng, inList).all<{ chain: string } & Omit<Nearest, "miles">>(),
  ]);
  const near: Record<string, Nearest> = {}, r = Math.PI / 180;
  for (const { chain, ...b } of found.results ?? []) {
    if (within(KIDS_NOT_AT[chain], b)) continue;
    const x = Math.sin(((b.lat - lat) * r) / 2) ** 2 + Math.cos(lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - lng) * r) / 2) ** 2, miles = 2 * 3958.8 * Math.asin(Math.sqrt(x));
    if (miles <= KIDS_MILES && (!near[chain] || miles < near[chain].miles)) near[chain] = { ...b, miles: Math.round(miles * 10) / 10 };
  }
  return { known: (sync.results ?? []).map(s => s.chain), near };
}
/** Saved cards: the same offer at the same branch, while it still runs. */
export async function branchItemsById(env: Env, ids: number[], maxReports: number): Promise<BranchItem[]> {
  const want = ids.map(readBranchItemId).filter((x): x is { no: number; branch: number } => !!x).slice(0, 80);
  if (!want.length) return [];
  const offers = liveOffers(now(), await chainMarks(env)), rows = (await env.DB.prepare(`SELECT id, osm, chain, name, area, postcode, lat, lng, hours FROM branches WHERE id IN (${want.map(() => "?").join(",")})`).bind(...want.map(w => w.branch)).all<Stored>()).results ?? [];
  return dropReported(env, want.flatMap(w => { const b = rows.find(r => r.id === w.branch), o = offers.find(x => x.no === w.no); return b && o && o.chain === b.chain && !leftOut(o, b) ? [asItem(b, o)] : []; }), maxReports);
}
async function dropReported(env: Env, items: BranchItem[], max: number) {
  const bad = new Set<number>();
  for (let i = 0; i < items.length; i += 90) {
    const part = items.slice(i, i + 90);
    for (const r of (await env.DB.prepare(`SELECT item_id, COUNT(*) AS n FROM reports WHERE item_id IN (${part.map(() => "?").join(",")}) GROUP BY item_id`).bind(...part.map(x => x.id)).all<{ item_id: number; n: number }>()).results ?? []) if (r.n >= max) bad.add(r.item_id);
  }
  return items.filter(i => !bad.has(i.id));
}
