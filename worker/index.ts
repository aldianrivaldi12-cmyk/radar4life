interface Env { DB: D1Database; ASSETS: Fetcher; ADMIN_TOKEN?: string }

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL CHECK (type IN ('free','deals','clearance','events')), category TEXT NOT NULL CHECK (category IN ('food','supermarket','tickets','shopping','family','fuel','services')), title TEXT NOT NULL, place_name TEXT NOT NULL, postcode TEXT NOT NULL, lat REAL NOT NULL, lng REAL NOT NULL, start_at INTEGER NOT NULL, end_at INTEGER NOT NULL, value_label TEXT NOT NULL DEFAULT '', saving_pence INTEGER NOT NULL DEFAULT 0, source TEXT NOT NULL DEFAULT 'manual', source_url TEXT, checked_at INTEGER NOT NULL, sponsored INTEGER NOT NULL DEFAULT 0, hidden INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_items_end ON items (end_at)`,
  `CREATE TABLE IF NOT EXISTS reports (item_id INTEGER NOT NULL, device_id TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (item_id, device_id))`,
  `CREATE TABLE IF NOT EXISTS postcode_cache (postcode TEXT PRIMARY KEY, lat REAL NOT NULL, lng REAL NOT NULL)`,
];
let schemaReady: Promise<unknown> | null = null;
const ensureSchema = (env: Env) => (schemaReady ??= env.DB.batch(SCHEMA.map(q => env.DB.prepare(q))).catch(e => { schemaReady = null; throw e; }));

const TYPES = ["free", "deals", "clearance", "events"];
const CATS = ["food", "supermarket", "tickets", "shopping", "family", "fuel", "services"];
const AUTO_HIDE_REPORTS = 3;
const MIN_ITEMS_FOR_SCORE = 10;

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const now = () => Math.floor(Date.now() / 1000);

function miles(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 3958.8, rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
const normPostcode = (p: string) => p.toUpperCase().replace(/\s+/g, "");

async function geocode(env: Env, raw: string) {
  const pc = normPostcode(raw);
  const hit = await env.DB.prepare("SELECT lat,lng FROM postcode_cache WHERE postcode=?").bind(pc).first<{ lat: number; lng: number }>();
  if (hit) return hit;
  const r = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(pc)}`);
  if (!r.ok) throw new Error("Postcode not found");
  const d = (await r.json()) as { result?: { latitude: number; longitude: number } };
  if (!d.result) throw new Error("Postcode not found");
  const out = { lat: d.result.latitude, lng: d.result.longitude };
  await env.DB.prepare("INSERT OR REPLACE INTO postcode_cache (postcode,lat,lng) VALUES (?,?,?)").bind(pc, out.lat, out.lng).run();
  return out;
}

function isAdmin(req: Request, env: Env) {
  const t = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  return !!env.ADMIN_TOKEN && !!t && t === env.ADMIN_TOKEN;
}

type Row = Record<string, any>;

async function liveItems(env: Env) {
  const t = now();
  const rows = (await env.DB.prepare(
    `SELECT i.*, (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id) AS report_count
     FROM items i WHERE i.hidden=0 AND i.end_at>? AND i.start_at<=? ORDER BY i.end_at ASC LIMIT 500`
  ).bind(t, t).all<Row>()).results;
  const live = rows.filter(r => r.report_count < AUTO_HIDE_REPORTS);
  // reliability: share of items per source not reported, only when enough history
  const stats = (await env.DB.prepare(
    `SELECT source, COUNT(*) AS n,
       SUM(CASE WHEN (SELECT COUNT(*) FROM reports r WHERE r.item_id=items.id)>=? THEN 1 ELSE 0 END) AS bad
     FROM items WHERE created_at>? GROUP BY source`
  ).bind(AUTO_HIDE_REPORTS, t - 30 * 86400).all<Row>()).results;
  const score: Record<string, number | null> = {};
  for (const s of stats) score[s.source] = s.n >= MIN_ITEMS_FOR_SCORE ? Math.round(100 * (1 - s.bad / s.n)) : null;
  return { live, score };
}

const dto = (r: Row, lat?: number, lng?: number, score?: Record<string, number | null>) => ({
  id: r.id, type: r.type, category: r.category, title: r.title, placeName: r.place_name, postcode: r.postcode,
  lat: r.lat, lng: r.lng, startAt: r.start_at, endAt: r.end_at, valueLabel: r.value_label, savingPence: r.saving_pence,
  source: r.source, sourceUrl: r.source_url, checkedAt: r.checked_at, sponsored: !!r.sponsored,
  distanceMiles: lat != null && lng != null ? miles(lat, lng, r.lat, r.lng) : null,
  sourceScore: score ? score[r.source] ?? null : null,
});

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const p = url.pathname;
    if (!p.startsWith("/api/")) return env.ASSETS.fetch(req);
    try {
      await ensureSchema(env);
      if (p === "/api/items" && req.method === "GET") {
        const lat = parseFloat(url.searchParams.get("lat") ?? ""), lng = parseFloat(url.searchParams.get("lng") ?? "");
        const radius = parseFloat(url.searchParams.get("radius") ?? "10");
        const ids = (url.searchParams.get("ids") ?? "").split(",").map(Number).filter(Boolean);
        const { live, score } = await liveItems(env);
        const hasLoc = Number.isFinite(lat) && Number.isFinite(lng);
        let out = live.map(r => dto(r, hasLoc ? lat : undefined, hasLoc ? lng : undefined, score));
        if (ids.length) out = out.filter(i => ids.includes(i.id));
        else if (hasLoc) out = out.filter(i => (i.distanceMiles ?? 0) <= radius);
        out.sort((a, b) => (a.distanceMiles ?? 0) - (b.distanceMiles ?? 0) || a.endAt - b.endAt);
        return json({ items: out });
      }
      if (p === "/api/report" && req.method === "POST") {
        const b = (await req.json()) as { itemId?: number; deviceId?: string };
        if (!b.itemId || !b.deviceId || b.deviceId.length > 64) return json({ error: "Bad request" }, 400);
        await env.DB.prepare("INSERT OR IGNORE INTO reports (item_id,device_id,created_at) VALUES (?,?,?)").bind(b.itemId, b.deviceId, now()).run();
        return json({ ok: true });
      }
      if (p === "/api/geocode" && req.method === "GET") {
        const pc = url.searchParams.get("postcode") ?? "";
        if (!pc) return json({ error: "Postcode needed" }, 400);
        return json(await geocode(env, pc));
      }
      if (p.startsWith("/api/admin/")) {
        if (!isAdmin(req, env)) return json({ error: "Not allowed" }, 401);
        if (p === "/api/admin/check") return json({ ok: true });
        if (p === "/api/admin/items" && req.method === "GET") {
          const rows = (await env.DB.prepare(
            `SELECT i.*, (SELECT COUNT(*) FROM reports r WHERE r.item_id=i.id) AS report_count FROM items i ORDER BY i.created_at DESC LIMIT 100`
          ).all<Row>()).results;
          const t = now();
          return json({ items: rows.map(r => ({ ...dto(r), reportCount: r.report_count, live: !r.hidden && r.end_at > t && r.report_count < AUTO_HIDE_REPORTS })) });
        }
        if (p === "/api/admin/item" && req.method === "POST") {
          const b = (await req.json()) as Row;
          if (!TYPES.includes(b.type) || !CATS.includes(b.category)) return json({ error: "Bad type or category" }, 400);
          if (!b.title || !b.placeName || !b.postcode) return json({ error: "Title, place and postcode needed" }, 400);
          const g = await geocode(env, String(b.postcode));
          const t = now();
          const end = Number(b.endAt);
          if (!end || end <= t) return json({ error: "End time must be in the future" }, 400);
          await env.DB.prepare(
            `INSERT INTO items (type,category,title,place_name,postcode,lat,lng,start_at,end_at,value_label,saving_pence,source,source_url,checked_at,sponsored,hidden,created_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0,?)`
          ).bind(b.type, b.category, String(b.title).slice(0, 140), String(b.placeName).slice(0, 100), String(b.postcode).toUpperCase().trim(), g.lat, g.lng,
            Number(b.startAt) || t, end, String(b.valueLabel ?? "").slice(0, 30), Math.round((Number(b.savingPounds) || 0) * 100),
            String(b.source || "manual").slice(0, 40), b.sourceUrl ? String(b.sourceUrl).slice(0, 300) : null, t, b.sponsored ? 1 : 0, t).run();
          return json({ ok: true });
        }
        if (p === "/api/admin/action" && req.method === "POST") {
          const b = (await req.json()) as { id?: number; action?: string };
          if (!b.id) return json({ error: "Bad request" }, 400);
          if (b.action === "recheck") {
            await env.DB.prepare("DELETE FROM reports WHERE item_id=?").bind(b.id).run();
            await env.DB.prepare("UPDATE items SET checked_at=? WHERE id=?").bind(now(), b.id).run();
          } else if (b.action === "delete") {
            await env.DB.prepare("DELETE FROM reports WHERE item_id=?").bind(b.id).run();
            await env.DB.prepare("DELETE FROM items WHERE id=?").bind(b.id).run();
          } else return json({ error: "Bad action" }, 400);
          return json({ ok: true });
        }
      }
      return json({ error: "Not found" }, 404);
    } catch (e) {
      return json({ error: e instanceof Error ? e.message : "Server error" }, 500);
    }
  },
};
