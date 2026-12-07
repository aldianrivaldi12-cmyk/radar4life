import { limited, ipKey, readJson, Safe, timingSafeEqual } from "./auth";
import { now, type Env } from "./index";
import type { Candidate } from "./collector";

/*
  The Muse door. Muse (the research agent) sends rows it has verified on official pages; the curated adapter publishes them.
  - Key: MUSE_KEY (a Worker secret, separate from the admin token). Unset = the door is closed. Delete the secret to switch it off.
  - It can only add or withdraw its own rows. It cannot touch other items, settings, users or push.
  - Every row is checked here before it can go live (see check()). Bad rows are refused with the reason, good rows are kept.
  - Rows expire 14 days after their checked date unless Muse sends them again, so stale data leaves on its own.
*/
export const MUSE_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS muse_rows (ext_id TEXT PRIMARY KEY, row TEXT NOT NULL, checked_at INTEGER NOT NULL, removed INTEGER NOT NULL DEFAULT 0, received_at INTEGER NOT NULL)`,
  // Short plain-text notes from Muse about what it did and what it could not verify. Read by Claude at the daily check.
  `CREATE TABLE IF NOT EXISTS muse_reports (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL, received_at INTEGER NOT NULL)`,
];

const DAY = 86400;
const KINDS: Record<string, Candidate["type"]> = { free: "free", coupon: "coupons", coupons: "coupons", deal: "deals", deals: "deals", clearance: "clearance", event: "events", events: "events" };
const CATS = ["food", "supermarket", "shopping", "fashion", "beauty", "home", "tech", "travel", "entertainment", "tickets", "family", "fuel", "services", "bills", "community", "freebies"];
// Never published, per CLAUDE.md data rules and because they are aggregators or social pages, not the place's own page.
const BLOCKED = ["upshot.", "ents24.", "skiddle.", "culture24.", "hotukdeals.", "vouchercodes.", "myvouchercodes.", "groupon.", "retailmenot.", "quidco.", "topcashback.", "moneysavingexpert.", "mumsnet.", "reddit.", "facebook.", "instagram.", "tiktok.", "x.com", "twitter.", "youtube.", "t.co"];
const TRACKING = /[?&](utm_|awc=|aff|clickid|ref=|cjevent|irclickid|gclid|fbclid)/i;
const UK_POSTCODE = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;
const MAX_ROWS_PER_CALL = 100;
const MAX_ROWS_PER_DAY = 400;

type In = Record<string, unknown>;
type Row = { extId: string; type: Candidate["type"]; category: Candidate["category"]; title: string; placeName: string; postcode?: string; online: boolean; label: string; url: string; website?: string; checked: number; until?: number };

const str = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const ymd = (s: string, endOfDay = false) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); const t = m ? Date.parse(`${s}T00:00:00Z`) : NaN; return Number.isFinite(t) ? Math.floor(t / 1000) + (endOfDay ? DAY - 1 : 0) : 0; };

function guessCategory(kind: Candidate["type"], text: string): Candidate["category"] {
  if (kind === "free") return "freebies";
  if (/meal|pizza|cafe|coffee|burger|bakery|cocktail|menu|dine|eat|food|restaurant|takeaway/i.test(text)) return "food";
  if (/cinema|theatre|ticket|gig|concert/i.test(text)) return "tickets";
  if (/train|rail|coach|bus|flight|travel|hotel/i.test(text)) return "travel";
  return "shopping";
}

function hostOk(u: string) {
  try { const h = new URL(u).hostname.toLowerCase(); return !BLOCKED.some(b => b.endsWith(".") ? h.includes(b) : h === b || h.endsWith("." + b)); } catch { return false; }
}

// Returns the cleaned row, or the reason it is refused.
function check(r: In, t: number): Row | string {
  const kind = KINDS[str(r.kind ?? r.type, 20).toLowerCase()];
  if (!kind) return "kind must be free, coupon, deal, clearance or event";
  const title = str(r.title, 140), place = str(r.place ?? r.placeName ?? r.brand, 100);
  if (title.length < 5) return "title needs 5 to 140 characters";
  if (!place) return "place (or brand) needed";
  if (/\b(guaranteed|100% free forever|click here|act now)\b/i.test(title)) return "title reads like an advert";
  const online = r.online === true || r.online === "true" || r.online === 1;
  const url = str(r.url ?? r.sourceUrl ?? r.official_url, 300);
  if (!/^https:\/\/[^\s]{3,280}$/.test(url)) return "url must be the official https page";
  if (!hostOk(url)) return "url is an aggregator or social page, not the official page";
  if (TRACKING.test(url)) return "url has tracking or affiliate parameters";
  const website = str(r.website, 200);
  if (website && (!/^https:\/\/[^\s]{3,190}$/.test(website) || !hostOk(website))) return "website is not usable";
  let pc = str(r.postcode, 10).toUpperCase();
  if (!online) { if (!UK_POSTCODE.test(pc)) return "local rows need a UK postcode"; } else pc = "";
  const label = str(r.label ?? r.valueLabel ?? r.value, 30) || (kind === "free" ? "Free" : "");
  if (!label) return "label needed (for example Free, £5.59, 20% off)";
  const checked = ymd(str(r.checked_on ?? r.verified_on ?? r.checked, 10));
  if (!checked) return "checked_on must be YYYY-MM-DD";
  if (checked > t + DAY) return "checked_on is in the future";
  if (checked < t - 3 * DAY) return "checked_on is older than 3 days: re-check before sending";
  const untilRaw = str(r.valid_until ?? r.until, 10);
  const until = untilRaw ? ymd(untilRaw, true) : 0;
  if (untilRaw && !until) return "valid_until must be YYYY-MM-DD or empty";
  if (until && until <= t) return "valid_until has already passed";
  const catIn = str(r.category, 20).toLowerCase();
  if (catIn && !CATS.includes(catIn)) return `category must be one of: ${CATS.join(", ")}`;
  const category = (catIn || guessCategory(kind, `${title} ${place}`)) as Candidate["category"];
  const extId = `muse:${(online ? "online" : pc.replace(/\s/g, ""))}:${place}:${title}`.toLowerCase().replace(/[^a-z0-9:£%.]+/g, "-").slice(0, 180);
  return { extId, type: kind, category, title, placeName: place, postcode: online ? undefined : pc, online, label, url, website: website || undefined, checked, until: until || undefined };
}

export async function museDoor(req: Request, env: Env): Promise<Response> {
  const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "content-type": "application/json" } });
  if (!env.MUSE_KEY) return json({ error: "Closed" }, 404);
  const tok = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const bad = `muse-bad:${await ipKey(req)}`;
  const strikes = await env.DB.prepare("SELECT n FROM rate_limits WHERE k=? AND reset_at>?").bind(bad, now()).first<{ n: number }>();
  if ((strikes?.n ?? 0) >= 10) throw new Safe("Too many attempts. Try again later.", 429);
  if (!tok || !timingSafeEqual(tok, env.MUSE_KEY)) {
    await limited(env, bad, 10, 900);
    return json({ error: "Not allowed" }, 401);
  }
  if (req.method !== "POST") return json({ error: "POST JSON: {rows:[...]}, {withdraw:[ext ids]} and/or {report:"text"}" }, 405);
  const b = await readJson<{ rows?: In[]; withdraw?: string[]; report?: string }>(req, 90000);
  const t = now();
  const out = { accepted: 0, refused: [] as { index: number; title: string; reason: string }[], withdrawn: 0, extIds: [] as string[] };

  if (typeof b.report === "string" && b.report.trim()) {
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM muse_reports WHERE received_at>?").bind(t - DAY).first<{ n: number }>();
    if ((n?.n ?? 0) >= 30) return json({ error: "At most 30 reports a day" }, 429);
    await env.DB.prepare("INSERT INTO muse_reports (text,received_at) VALUES (?,?)").bind(b.report.trim().slice(0, 3000), t).run();
    await env.DB.prepare("DELETE FROM muse_reports WHERE received_at<?").bind(t - 60 * DAY).run();
    (out as Record<string, unknown>).reportSaved = true;
  }
  if (Array.isArray(b.withdraw)) {
    for (const id of b.withdraw.slice(0, 200)) {
      const ext = str(id, 200);
      if (!ext.startsWith("muse:")) continue;
      await env.DB.prepare("UPDATE muse_rows SET removed=1 WHERE ext_id=?").bind(ext).run();
      // Takes it off the site now instead of waiting for the next collector run.
      await env.DB.prepare("UPDATE items SET hidden=1 WHERE id IN (SELECT item_id FROM ext_map WHERE source='curated' AND ext_id=?)").bind(ext).run();
      out.withdrawn++;
    }
  }
  if (Array.isArray(b.rows)) {
    if (b.rows.length > MAX_ROWS_PER_CALL) return json({ error: `At most ${MAX_ROWS_PER_CALL} rows per call` }, 400);
    const day = await env.DB.prepare("SELECT COUNT(*) AS n FROM muse_rows WHERE received_at>?").bind(t - DAY).first<{ n: number }>();
    if ((day?.n ?? 0) + b.rows.length > MAX_ROWS_PER_DAY) return json({ error: `Daily limit of ${MAX_ROWS_PER_DAY} rows reached. Try again tomorrow.` }, 429);
    for (let i = 0; i < b.rows.length; i++) {
      const r = check(b.rows[i] ?? {}, t);
      if (typeof r === "string") { out.refused.push({ index: i, title: str(b.rows[i]?.title, 60), reason: r }); continue; }
      await env.DB.prepare("INSERT INTO muse_rows (ext_id,row,checked_at,removed,received_at) VALUES (?,?,?,0,?) ON CONFLICT(ext_id) DO UPDATE SET row=excluded.row, checked_at=excluded.checked_at, removed=0, received_at=excluded.received_at")
        .bind(r.extId, JSON.stringify(r), r.checked, t).run();
      // A re-sent row that was withdrawn comes back on the next collector run.
      out.accepted++; out.extIds.push(r.extId);
    }
  }
  return json({ ok: true, ...out, note: "Accepted rows go live within 30 minutes (next collector run)." });
}

// Read by the curated adapter: Muse rows that are still current and not withdrawn.
export async function museCandidates(env: Env, nowSec: number): Promise<Candidate[]> {
  const rows = (await env.DB.prepare("SELECT row FROM muse_rows WHERE removed=0 AND checked_at>? LIMIT 800").bind(nowSec - 14 * DAY).all<{ row: string }>()).results;
  const out: Candidate[] = [];
  for (const x of rows) {
    let r: Row; try { r = JSON.parse(x.row) as Row; } catch { continue; }
    const end = Math.min(r.checked + 14 * DAY, r.until ?? Infinity);
    if (end <= nowSec) continue;
    out.push({ extId: r.extId, type: r.type, category: r.category, title: r.title, placeName: r.placeName, postcode: r.postcode, startAt: r.checked, endAt: end, valueLabel: r.label, sourceUrl: r.url, website: r.website, online: r.online, checkedAt: r.checked });
  }
  return out;
}
